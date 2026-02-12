import { describe, expect, it, vi } from 'vitest';

import { buildApplicationMenuTemplate, shouldInstallApplicationMenu } from './applicationMenu';

describe('shouldInstallApplicationMenu', () => {
  it('should only keep the top menu bar on macOS', () => {
    expect(shouldInstallApplicationMenu('darwin')).toBe(true);
    expect(shouldInstallApplicationMenu('win32')).toBe(false);
    expect(shouldInstallApplicationMenu('linux')).toBe(false);
  });
});

describe('buildApplicationMenuTemplate', () => {
  it('should expose an entry for reopening settings', () => {
    const openSettings = vi.fn();
    const quit = vi.fn();

    const template = buildApplicationMenuTemplate({
      appName: 'Selection Assistant',
      platform: 'win32',
      openSettings,
      quit
    });

    const applicationMenu = template[0];
    expect(applicationMenu.label).toBe('Selection Assistant');
    expect(applicationMenu.submenu).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: '打开设置',
          accelerator: 'CommandOrControl+,'
        })
      ])
    );

    const settingsItem = applicationMenu.submenu?.find(
      (item) => typeof item === 'object' && item !== null && 'label' in item && item.label === '打开设置'
    );
    expect(settingsItem).toBeDefined();
    if (settingsItem && typeof settingsItem === 'object' && 'click' in settingsItem) {
      settingsItem.click?.();
    }
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('should expose a quit entry on non-mac platforms', () => {
    const template = buildApplicationMenuTemplate({
      appName: 'Selection Assistant',
      platform: 'win32',
      openSettings: vi.fn(),
      quit: vi.fn()
    });

    const applicationMenu = template[0];
    expect(applicationMenu.submenu).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          label: '退出'
        })
      ])
    );
  });
});
