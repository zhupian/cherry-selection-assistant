import { join } from 'node:path';

export const APP_DISPLAY_NAME = 'Cherry Selection Assistant';
export const APP_INTERNAL_NAME = 'cherry-selection-assistant';

export interface DesktopRuntimePaths {
  displayName: string;
  internalName: string;
  userDataDirectory: string;
  sessionDataDirectory: string;
}

export function resolveDesktopRuntimePaths(appDataDirectory: string): DesktopRuntimePaths {
  const userDataDirectory = join(appDataDirectory, APP_INTERNAL_NAME);

  return {
    displayName: APP_DISPLAY_NAME,
    internalName: APP_INTERNAL_NAME,
    userDataDirectory,
    sessionDataDirectory: join(userDataDirectory, 'session-data')
  };
}
