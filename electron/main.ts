import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { buildApplicationMenuTemplate, shouldInstallApplicationMenu } from '../src/main/applicationMenu';
import { resolveDesktopRuntimePaths } from '../src/main/appRuntime';
import { BackendProcessManager } from '../src/main/BackendProcessManager';
import { SelectionSettingsStore } from '../src/main/SelectionSettingsStore';
import { SelectionService } from '../src/main/SelectionService';
import { DEFAULT_BACKEND_BASE_URL, resolveBackendBaseUrl } from '../src/shared/backend';
import { IPC_CHANNELS } from '../src/shared/ipc';
import { buildRendererPageUrl, DEFAULT_RENDERER_DEV_BASE_URL, resolveRendererDevBaseUrl } from '../src/shared/renderer';
import { shouldUseRendererDevServer } from '../src/shared/runtime';
import {
  buildManagedBackendEnvironment,
  hasManagedBackendRuntimeChanges,
  normalizeSelectionSettings,
  type SelectionSettings
} from '../src/shared/settings';

const runtimePaths = resolveDesktopRuntimePaths(app.getPath('appData'));
mkdirSync(runtimePaths.userDataDirectory, { recursive: true });
mkdirSync(runtimePaths.sessionDataDirectory, { recursive: true });
app.setName(runtimePaths.displayName);
app.setPath('userData', runtimePaths.userDataDirectory);
app.setPath('sessionData', runtimePaths.sessionDataDirectory);

const isLocalBundle = process.env.SELECTION_ASSISTANT_LOCAL_BUNDLE === '1';
const useRendererDevServer = shouldUseRendererDevServer({
  isPackaged: app.isPackaged,
  isLocalBundle
});
const preloadPath = join(__dirname, 'preload.js');
const rendererDevBaseUrl = resolveRendererDevBaseUrl(
  process.env.SELECTION_ASSISTANT_RENDERER_DEV_BASE_URL ?? DEFAULT_RENDERER_DEV_BASE_URL
);

let settingsWindow: BrowserWindow | null = null;

function attachWindowDebugLogging(window: BrowserWindow, page: 'toolbar' | 'action' | 'settings') {
  window.webContents.on('console-message', (_event, levelOrDetails, message, lineNumber, sourceId) => {
    if (typeof levelOrDetails === 'object' && levelOrDetails !== null) {
      const details = levelOrDetails as {
        level?: unknown;
        message?: string;
        sourceId?: string;
        lineNumber?: unknown;
      };
      console.info(
        `[${page}-window][console:${String(details.level)}] ${details.message ?? ''} source=${details.sourceId ?? ''}:${String(details.lineNumber ?? '')}`
      );
      return;
    }

    console.info(
      `[${page}-window][console:${String(levelOrDetails)}] ${message ?? ''} source=${sourceId ?? ''}:${String(lineNumber ?? '')}`
    );
  });
  window.webContents.on('preload-error', (_event, preloadPath, error) => {
    console.error(`[${page}-window] preload error path=${preloadPath} message=${error.message}`);
  });
  window.webContents.on('render-process-gone', (_event, details) => {
    console.error(`[${page}-window] render process gone reason=${details.reason} exitCode=${details.exitCode}`);
  });
  window.on('unresponsive', () => {
    console.error(`[${page}-window] window is unresponsive`);
  });
  window.on('focus', () => {
    console.info(`[${page}-window] host focus`);
  });
  window.on('blur', () => {
    console.info(`[${page}-window] host blur`);
  });
  window.on('close', () => {
    console.info(`[${page}-window] host close requested`);
  });
  window.on('closed', () => {
    console.info(`[${page}-window] host closed`);
  });
}

async function loadRendererWindow(window: BrowserWindow, page: 'toolbar' | 'action' | 'settings') {
  window.webContents.once('did-finish-load', () => {
    console.info(`[window] ${page} loaded`);
  });
  window.webContents.once('did-fail-load', (_event, errorCode, errorDescription, validatedUrl) => {
    console.error(`[window] ${page} failed: code=${errorCode} error=${errorDescription} url=${validatedUrl}`);
  });

  if (useRendererDevServer) {
    console.info(`[window] loading ${page} from dev server`);
    await window.loadURL(buildRendererPageUrl(page, rendererDevBaseUrl));
    return;
  }

  console.info(`[window] loading ${page} from local dist`);
  await window.loadFile(join(__dirname, '../../dist', `${page}.html`));
}

async function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    title: 'Cherry Selection Assistant',
    width: 920,
    height: 680,
    minWidth: 760,
    minHeight: 560,
    autoHideMenuBar: true,
    backgroundColor: '#f3ede1',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  attachWindowDebugLogging(settingsWindow, 'settings');

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });

  await loadRendererWindow(settingsWindow, 'settings');
}

function installApplicationMenu() {
  if (!shouldInstallApplicationMenu(process.platform)) {
    Menu.setApplicationMenu(null);
    return;
  }

  const menu = Menu.buildFromTemplate(
    buildApplicationMenuTemplate({
      appName: app.name,
      platform: process.platform,
      openSettings: () => {
        void createSettingsWindow();
      },
      quit: () => {
        app.quit();
      }
    })
  );

  Menu.setApplicationMenu(menu);
}

function resolveBackendDirectory(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'backend');
  }

  // 当前开发态默认 backend 与 desktop 同级。
  return join(__dirname, '../../../backend');
}

function resolveSettingsFilePath(): string {
  const settingsDirectory = join(app.getPath('userData'), 'selection-assistant');
  mkdirSync(settingsDirectory, { recursive: true });
  return join(settingsDirectory, 'settings.json');
}

const selectionService = new SelectionService(preloadPath, async (window, page) => {
  attachWindowDebugLogging(window, page);
  await loadRendererWindow(window, page);
});
let currentSettings: SelectionSettings;
let backendProcessManager: BackendProcessManager;

function shouldManageBackend(settings: SelectionSettings): boolean {
  return settings.backendBaseUrl === DEFAULT_BACKEND_BASE_URL;
}

function createBackendProcessManager(settings: SelectionSettings): BackendProcessManager {
  return new BackendProcessManager({
    backendDirectory: resolveBackendDirectory(),
    baseUrl: settings.backendBaseUrl,
    manageProcess: shouldManageBackend(settings),
    env: buildManagedBackendEnvironment(settings)
  });
}

function broadcastSettingsChanged(settings: SelectionSettings): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (window.isDestroyed()) {
      continue;
    }

    window.webContents.send(IPC_CHANNELS.selectionSettingsChanged, settings);
  }
}

app
  .whenReady()
  .then(async () => {
    console.info(
      `[app] ready name=${app.name} packaged=${String(app.isPackaged)} localBundle=${String(isLocalBundle)} userData=${app.getPath('userData')}`
    );
    const settingsStore = new SelectionSettingsStore(resolveSettingsFilePath());
    currentSettings = await settingsStore.load();

    const envBackendBaseUrl = process.env.SELECTION_ASSISTANT_BACKEND_BASE_URL;
    if (envBackendBaseUrl?.trim()) {
      currentSettings = {
        ...currentSettings,
        backendBaseUrl: resolveBackendBaseUrl(envBackendBaseUrl)
      };
    }

    backendProcessManager = createBackendProcessManager(currentSettings);
    installApplicationMenu();

    ipcMain.handle(IPC_CHANNELS.selectionGetBackendBaseUrl, () => currentSettings.backendBaseUrl);
    ipcMain.handle(IPC_CHANNELS.selectionGetSettings, () => currentSettings);
    ipcMain.handle(IPC_CHANNELS.selectionSaveSettings, async (_event, nextSettings) => {
      const normalizedSettings = normalizeSelectionSettings(nextSettings);

      if (hasManagedBackendRuntimeChanges(currentSettings, normalizedSettings)) {
        await backendProcessManager.stop();
        backendProcessManager = createBackendProcessManager(normalizedSettings);
        if (shouldManageBackend(normalizedSettings)) {
          await backendProcessManager.ensureStarted();
        }
      }

      currentSettings = await settingsStore.save(normalizedSettings);
      broadcastSettingsChanged(currentSettings);
      return currentSettings;
    });

    selectionService.registerIpcHandlers();
    await createSettingsWindow();
    if (shouldManageBackend(currentSettings)) {
      await backendProcessManager.ensureStarted();
    }
    await selectionService.start();

    app.on('activate', async () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        await createSettingsWindow();
      }
    });
  })
  .catch((error) => {
    console.error('Electron 主进程启动失败:', error);
    app.quit();
  });

app.on('before-quit', () => {
  console.info('[app] before-quit');
  selectionService.stop();
  void backendProcessManager.stop();
});

app.on('will-quit', () => {
  console.info('[app] will-quit');
});

app.on('window-all-closed', () => {
  console.info('[app] window-all-closed');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

process.on('SIGINT', () => {
  console.error('[process] SIGINT received');
});

process.on('SIGTERM', () => {
  console.error('[process] SIGTERM received');
});

process.on('SIGBREAK', () => {
  console.error('[process] SIGBREAK received');
});

process.on('exit', (code) => {
  console.info(`[process] exit code=${code}`);
});
