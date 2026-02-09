import { dirname, join } from 'node:path';

function normalizePathSegments(targetPath) {
  return targetPath.split(/[\\/]+/).filter(Boolean);
}

export function resolveReleasePaths(desktopDirectory) {
  const workspaceDirectory = dirname(desktopDirectory);
  const backendDirectory = join(workspaceDirectory, 'backend');
  const releaseDirectory = join(workspaceDirectory, 'release', 'selection-assistant-local');

  return {
    desktopDirectory,
    workspaceDirectory,
    backendDirectory,
    releaseDirectory,
    releaseBackendDirectory: join(releaseDirectory, 'backend'),
    releaseDesktopDirectory: join(releaseDirectory, 'desktop')
  };
}

export function buildLauncherScriptContent(platform) {
  if (platform === 'win32') {
    return [
      '@echo off',
      'setlocal',
      'chcp 65001 >nul',
      'set "SELECTION_ASSISTANT_LOCAL_BUNDLE=1"',
      'cd /d "%~dp0desktop"',
      'node node_modules\\electron\\cli.js --user-data-dir="%APPDATA%\\cherry-selection-assistant\\session-data" dist-electron\\electron\\main.js'
    ].join('\r\n');
  }

  return [
    '#!/usr/bin/env sh',
    'set -eu',
    'SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"',
    'cd "$SCRIPT_DIR/desktop"',
    'SELECTION_ASSISTANT_LOCAL_BUNDLE=1 node node_modules/electron/cli.js --user-data-dir="$HOME/.config/cherry-selection-assistant/session-data" dist-electron/electron/main.js'
  ].join('\n');
}

export function buildNodeModulesCopyFilter() {
  return (sourcePath) => {
    const pathSegments = normalizePathSegments(sourcePath);
    return !pathSegments.includes('.cache');
  };
}
