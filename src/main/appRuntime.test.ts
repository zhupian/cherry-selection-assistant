import { describe, expect, it } from 'vitest';

import { APP_DISPLAY_NAME, APP_INTERNAL_NAME, resolveDesktopRuntimePaths } from './appRuntime';

describe('resolveDesktopRuntimePaths', () => {
  it('should place userData and sessionData under the app-specific appData directory', () => {
    expect(resolveDesktopRuntimePaths('C:\\Users\\tester\\AppData\\Roaming')).toEqual({
      displayName: APP_DISPLAY_NAME,
      internalName: APP_INTERNAL_NAME,
      userDataDirectory: 'C:\\Users\\tester\\AppData\\Roaming\\cherry-selection-assistant',
      sessionDataDirectory: 'C:\\Users\\tester\\AppData\\Roaming\\cherry-selection-assistant\\session-data'
    });
  });
});
