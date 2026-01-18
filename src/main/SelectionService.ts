import { BrowserWindow, clipboard, ipcMain, screen, shell } from 'electron';
import { join } from 'node:path';
import type { SelectionHookConstructor, SelectionHookInstance, TextSelectionData } from 'selection-hook';

import { IPC_CHANNELS } from '../shared/ipc';
import {
  clampToolbarPosition,
  measureToolbarWindowSize,
  type ActionExecutionPayload,
  type Point,
  type SelectionSnapshot
} from '../shared/selection';
import {
  createActionWindowDispatchState,
  markActionWindowReady,
  queueActionPayload,
  resetActionWindowReady,
  type ActionWindowDispatchState
} from './actionWindowDispatch';

type RendererPage = 'toolbar' | 'action';
type RendererLoader = (window: BrowserWindow, page: RendererPage) => Promise<void>;

let SelectionHook: SelectionHookConstructor | null = null;
try {
  SelectionHook = require('selection-hook');
} catch (error) {
  console.error('Failed to load selection-hook:', error);
}

export class SelectionService {
  private readonly rendererLoader: RendererLoader;
  private readonly preloadPath: string;

  private selectionHook: SelectionHookInstance | null = null;
  private toolbarWindow: BrowserWindow | null = null;
  private actionWindow: BrowserWindow | null = null;
  private currentSelection: SelectionSnapshot | null = null;
  private toolbarSize = measureToolbarWindowSize(420, 48);
  private actionWindowDispatchState: ActionWindowDispatchState = createActionWindowDispatchState();

  constructor(preloadPath: string, rendererLoader: RendererLoader) {
    this.preloadPath = preloadPath;
    this.rendererLoader = rendererLoader;

    if (SelectionHook) {
      this.selectionHook = new SelectionHook();
    }
  }

  public async start(): Promise<boolean> {
    if (!this.selectionHook) {
      return false;
    }

    await this.ensureToolbarWindow();
    await this.ensureActionWindow();

    this.selectionHook.on('text-selection', this.handleTextSelection);
    this.selectionHook.on('error', this.handleSelectionHookError);

    return this.selectionHook.start({ debug: true });
  }

  public stop(): boolean {
    if (!this.selectionHook || !this.selectionHook.isRunning()) {
      return false;
    }

    this.selectionHook.off('text-selection', this.handleTextSelection);
    this.selectionHook.off('error', this.handleSelectionHookError);
    return this.selectionHook.stop();
  }

  public registerIpcHandlers(): void {
    ipcMain.handle(IPC_CHANNELS.selectionToolbarHide, () => {
      this.hideToolbar();
    });

    ipcMain.handle(IPC_CHANNELS.selectionToolbarDetermineSize, (_event, width: number, height: number) => {
      this.toolbarSize = measureToolbarWindowSize(width, height);
      if (this.currentSelection && this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
        this.showToolbar(this.currentSelection);
      }
    });

    ipcMain.handle(IPC_CHANNELS.selectionWriteToClipboard, (_event, text: string) => {
      clipboard.writeText(text);
      return true;
    });

    ipcMain.handle(IPC_CHANNELS.selectionProcessAction, async (_event, payload: ActionExecutionPayload) => {
      console.info(`[selection-service] process action id=${payload.id}`);
      await this.processAction(payload);
    });
    ipcMain.handle(IPC_CHANNELS.selectionActionWindowReady, () => {
      const result = markActionWindowReady(this.actionWindowDispatchState);
      this.actionWindowDispatchState = result.nextState;
      console.info('[selection-service] action window renderer reported ready');
      if (result.payloadToDispatch && this.actionWindow && !this.actionWindow.isDestroyed()) {
        console.info(`[selection-service] dispatch queued action id=${result.payloadToDispatch.id}`);
        this.actionWindow.webContents.send(IPC_CHANNELS.selectionUpdateActionData, result.payloadToDispatch);
      }
    });
    ipcMain.handle(IPC_CHANNELS.selectionActionPayloadReceived, (_event, actionId: ActionExecutionPayload['id']) => {
      console.info(`[selection-service] action window acknowledged payload id=${actionId}`);
    });

    ipcMain.handle(IPC_CHANNELS.selectionActionWindowClose, () => {
      this.closeActionWindow();
    });

    ipcMain.handle(IPC_CHANNELS.selectionActionWindowPin, (_event, isPinned: boolean) => {
      if (this.actionWindow && !this.actionWindow.isDestroyed()) {
        this.actionWindow.setAlwaysOnTop(isPinned, 'floating');
      }
    });
  }

  private async ensureToolbarWindow(): Promise<void> {
    if (this.toolbarWindow && !this.toolbarWindow.isDestroyed()) {
      return;
    }

    this.toolbarWindow = new BrowserWindow({
      width: this.toolbarSize.width,
      height: this.toolbarSize.height,
      show: false,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      hasShadow: true,
      // 设置背景色，避免首次 showInactive 时因 CSS 未完成合成而出现全透明闪烁
      backgroundColor: '#f5ecdd',
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    });

    this.toolbarWindow.on('blur', () => {
      this.hideToolbar();
    });
    this.toolbarWindow.on('closed', () => {
      this.toolbarWindow = null;
    });

    await this.rendererLoader(this.toolbarWindow, 'toolbar');
  }

  private async ensureActionWindow(): Promise<void> {
    if (this.actionWindow && !this.actionWindow.isDestroyed()) {
      return;
    }

    this.actionWindow = new BrowserWindow({
      width: 560,
      height: 420,
      show: false,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: false,
      resizable: true,
      backgroundColor: '#f7f1e8',
      webPreferences: {
        preload: this.preloadPath,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    });
    this.actionWindowDispatchState = resetActionWindowReady(this.actionWindowDispatchState);
    this.actionWindow.on('show', () => {
      console.info('[action-window-host] show');
    });
    this.actionWindow.on('hide', () => {
      console.info('[action-window-host] hide');
    });
    this.actionWindow.on('focus', () => {
      console.info('[action-window-host] focus');
    });
    this.actionWindow.on('blur', () => {
      console.info('[action-window-host] blur');
    });
    this.actionWindow.on('close', () => {
      console.info('[action-window-host] close requested');
    });
    this.actionWindow.on('closed', () => {
      console.info('[action-window-host] closed');
      this.actionWindow = null;
      this.actionWindowDispatchState = createActionWindowDispatchState();
    });

    await this.rendererLoader(this.actionWindow, 'action');
  }

  private handleTextSelection = async (selectionData: TextSelectionData) => {
    const text = selectionData.text?.trim();
    if (!text) {
      return;
    }

    console.info(
      `[selection-service] text selected program=${selectionData.programName ?? 'unknown'} method=${String(selectionData.method)}(${this.describeSelectionMethod(selectionData.method)}) textLength=${text.length}`
    );

    await this.ensureToolbarWindow();

    const anchor = this.resolveAnchorPoint(selectionData);
    this.currentSelection = {
      text,
      anchor,
      sourceApp: selectionData.programName,
      isFullscreen: selectionData.isFullscreen
    };

    this.showToolbar(this.currentSelection);
  };

  private handleSelectionHookError = (error: Error) => {
    console.error('[selection-service] selection-hook error', error);
  };

  private resolveAnchorPoint(selectionData: TextSelectionData): Point {
    const candidates = [
      selectionData.endBottom,
      selectionData.mousePosEnd,
      selectionData.startBottom,
      selectionData.startTop
    ];

    const validPoint = candidates.find((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y) && (point.x !== 0 || point.y !== 0));
    const fallback = screen.getCursorScreenPoint();

    return validPoint
      ? { x: Math.round(validPoint.x), y: Math.round(validPoint.y + 8) }
      : { x: fallback.x, y: fallback.y + 8 };
  }

  private showToolbar(selection: SelectionSnapshot): void {
    if (!this.toolbarWindow) {
      return;
    }

    const display = screen.getDisplayNearestPoint(selection.anchor);
    const localAnchor = {
      x: selection.anchor.x - display.workArea.x,
      y: selection.anchor.y - display.workArea.y
    };

    const clamped = clampToolbarPosition(localAnchor, this.toolbarSize, {
      width: display.workArea.width,
      height: display.workArea.height
    });

    this.toolbarWindow.setBounds({
      x: clamped.x + display.workArea.x,
      y: clamped.y + display.workArea.y,
      width: this.toolbarSize.width,
      height: this.toolbarSize.height
    });

    this.toolbarWindow.webContents.send(IPC_CHANNELS.selectionTextSelected, selection);
    this.toolbarWindow.webContents.send(IPC_CHANNELS.selectionToolbarVisibilityChange, true);
    this.toolbarWindow.showInactive();
  }

  private hideToolbar(): void {
    if (!this.toolbarWindow || this.toolbarWindow.isDestroyed()) {
      return;
    }

    this.toolbarWindow.hide();
    this.toolbarWindow.webContents.send(IPC_CHANNELS.selectionToolbarVisibilityChange, false);
  }

  private closeActionWindow(): void {
    if (!this.actionWindow || this.actionWindow.isDestroyed()) {
      return;
    }

    console.info('[selection-service] close action window requested');
    this.actionWindow.close();
  }

  private centerActionWindow(): void {
    if (!this.actionWindow || this.actionWindow.isDestroyed()) {
      return;
    }

    const cursorPoint = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(cursorPoint);
    const bounds = this.actionWindow.getBounds();
    this.actionWindow.setPosition(
      Math.round(display.workArea.x + (display.workArea.width - bounds.width) / 2),
      Math.round(display.workArea.y + (display.workArea.height - bounds.height) / 2)
    );
  }

  private async processAction(payload: ActionExecutionPayload): Promise<void> {
    switch (payload.id) {
      case 'copy':
        clipboard.writeText(payload.selectedText);
        this.hideToolbar();
        return;
      case 'search':
        await shell.openExternal(`https://www.google.com/search?q=${encodeURIComponent(payload.selectedText)}`);
        this.hideToolbar();
        return;
      default:
        // 先隐藏工具栏，避免 show → focus → hideToolbar 顺序导致焦点弹回上一个应用
        this.hideToolbar();

        await this.ensureActionWindow();
        if (!this.actionWindow) {
          return;
        }

        console.info(`[selection-service] showing action window id=${payload.id}`);
        const dispatchResult = queueActionPayload(this.actionWindowDispatchState, payload);
        this.actionWindowDispatchState = dispatchResult.nextState;
        if (dispatchResult.payloadToDispatch) {
          console.info(`[selection-service] dispatch action immediately id=${payload.id}`);
          this.actionWindow.webContents.send(IPC_CHANNELS.selectionUpdateActionData, dispatchResult.payloadToDispatch);
        } else {
          console.info(`[selection-service] action window not ready, queue payload id=${payload.id}`);
        }
        this.centerActionWindow();
        this.actionWindow.show();
        this.actionWindow.focus();
    }
  }

  private describeSelectionMethod(method: number): string {
    switch (method) {
      case 1:
        return 'UIA';
      case 3:
        return 'ACCESSIBLE';
      case 99:
        return 'CLIPBOARD';
      default:
        return 'UNKNOWN';
    }
  }
}



