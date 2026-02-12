import { describe, expect, it } from 'vitest';

import { resolveBackendLaunchSpec } from './backendLaunch';

describe('resolveBackendLaunchSpec', () => {
  it('should prefer a packaged jar when one exists', () => {
    expect(
      resolveBackendLaunchSpec({
        backendDirectory: 'D:\\backend',
        platform: 'win32',
        listFiles: (directory) => {
          if (directory === 'D:\\backend') {
            return [];
          }

          if (directory === 'D:\\backend\\target') {
            return ['selection-assistant-backend-0.0.1-SNAPSHOT.jar', 'selection-assistant-backend-0.0.1-SNAPSHOT.jar.original'];
          }

          return [];
        }
      })
    ).toEqual({
      command: 'java',
      args: ['-jar', 'D:\\backend\\target\\selection-assistant-backend-0.0.1-SNAPSHOT.jar'],
      mode: 'jar'
    });
  });

  it('should fall back to mvnw on windows when no jar exists', () => {
    expect(
      resolveBackendLaunchSpec({
        backendDirectory: 'D:\\backend',
        platform: 'win32',
        listFiles: () => []
      })
    ).toEqual({
      command: 'cmd.exe',
      args: ['/c', 'mvnw.cmd', 'spring-boot:run'],
      mode: 'maven-wrapper'
    });
  });

  it('should fall back to mvnw on unix when no jar exists', () => {
    expect(
      resolveBackendLaunchSpec({
        backendDirectory: '/workspace/backend',
        platform: 'linux',
        listFiles: () => []
      })
    ).toEqual({
      command: './mvnw',
      args: ['spring-boot:run'],
      mode: 'maven-wrapper'
    });
  });
});
