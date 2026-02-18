import type { MenuItemConstructorOptions } from 'electron';

export interface ApplicationMenuOptions {
  appName: string;
  platform?: NodeJS.Platform;
  openSettings: () => void;
  quit: () => void;
}

export function shouldInstallApplicationMenu(platform: NodeJS.Platform = process.platform): boolean {
  return platform === 'darwin';
}

export function buildApplicationMenuTemplate({
  appName,
  platform = process.platform,
  openSettings,
  quit
}: ApplicationMenuOptions): MenuItemConstructorOptions[] {
  const applicationSubmenu: MenuItemConstructorOptions[] = [
    {
      label: '打开设置',
      accelerator: 'CommandOrControl+,',
      click: () => openSettings()
    }
  ];

  if (platform === 'darwin') {
    applicationSubmenu.push(
      { type: 'separator' },
      { role: 'hide', label: '隐藏窗口' },
      { role: 'hideOthers', label: '隐藏其它窗口' },
      { role: 'unhide', label: '显示全部窗口' },
      { type: 'separator' },
      { role: 'quit', label: '退出' }
    );
  } else {
    applicationSubmenu.push(
      { type: 'separator' },
      {
        label: '退出',
        accelerator: 'Alt+F4',
        click: () => quit()
      }
    );
  }

  return [
    {
      label: appName,
      submenu: applicationSubmenu
    },
    {
      label: '窗口',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'close', label: '关闭窗口' }
      ]
    }
  ];
}



