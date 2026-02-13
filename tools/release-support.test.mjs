import { describe, expect, it } from 'vitest';

import {
  buildLauncherScriptContent,
  buildNodeModulesCopyFilter,
  resolveReleasePaths
} from './release-support.mjs';

describe('resolveReleasePaths', () => {
  it('should derive release directories from the desktop project directory', () => {
    expect(resolveReleasePaths('D:\\practise\\cherry-selection-assistant\\desktop')).toEqual({
      desktopDirectory: 'D:\\practise\\cherry-selection-assistant\\desktop',
      workspaceDirectory: 'D:\\practise\\cherry-selection-assistant',
      backendDirectory: 'D:\\practise\\cherry-selection-assistant\\backend',
      releaseDirectory: 'D:\\practise\\cherry-selection-assistant\\release\\selection-assistant-local',
      releaseBackendDirectory: 'D:\\practise\\cherry-selection-assistant\\release\\selection-assistant-local\\backend',
      releaseDesktopDirectory: 'D:\\practise\\cherry-selection-assistant\\release\\selection-assistant-local\\desktop'
    });
  });
});

describe('buildLauncherScriptContent', () => {
  it('should generate a windows launcher that starts Electron from the bundled node_modules', () => {
    const launcher = buildLauncherScriptContent('win32');

    expect(launcher).toContain('node_modules\\electron\\cli.js');
    expect(launcher).toContain('SELECTION_ASSISTANT_LOCAL_BUNDLE');
    expect(launcher).toContain('chcp 65001 >nul');
    expect(launcher).toContain('--user-data-dir="%APPDATA%\\cherry-selection-assistant\\session-data"');
  });

  it('should generate a unix launcher that starts Electron from the bundled node_modules', () => {
    const launcher = buildLauncherScriptContent('linux');

    expect(launcher).toContain('node_modules/electron/cli.js');
    expect(launcher).toContain('SELECTION_ASSISTANT_LOCAL_BUNDLE');
    expect(launcher).toContain('--user-data-dir="$HOME/.config/cherry-selection-assistant/session-data"');
  });
});

describe('buildNodeModulesCopyFilter', () => {
  it('should skip cache folders when copying node_modules', () => {
    const filter = buildNodeModulesCopyFilter();

    expect(filter('D:\\desktop\\node_modules\\.bin', 'D:\\desktop\\node_modules\\.bin')).toBe(true);
    expect(filter('D:\\desktop\\node_modules\\.cache', 'D:\\desktop\\node_modules\\.cache')).toBe(false);
    expect(filter('D:\\desktop\\node_modules\\electron', 'D:\\desktop\\node_modules\\electron')).toBe(true);
  });
});
