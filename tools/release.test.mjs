import { describe, expect, it } from 'vitest';

import { buildReleaseReadmeContent, findPackagedBackendJar } from './release.mjs';

describe('findPackagedBackendJar', () => {
  it('should prefer the packaged jar in backend target directory', () => {
    expect(
      findPackagedBackendJar('D:\\practise\\cherry-selection-assistant\\backend', (directory) => {
        if (directory.endsWith('\\target')) {
          return [
            'selection-assistant-0.1.0.jar.original',
            'selection-assistant-0.1.0.jar',
            'selection-assistant-0.1.1.jar'
          ];
        }

        return [];
      })
    ).toBe('D:\\practise\\cherry-selection-assistant\\backend\\target\\selection-assistant-0.1.0.jar');
  });

  it('should return null when no packaged jar exists', () => {
    expect(findPackagedBackendJar('D:\\practise\\cherry-selection-assistant\\backend', () => [])).toBeNull();
  });
});

describe('buildReleaseReadmeContent', () => {
  it('should describe how to start the local bundle and its prerequisites', () => {
    const readme = buildReleaseReadmeContent({
      releaseDirectory: 'D:\\practise\\cherry-selection-assistant\\release\\selection-assistant-local',
      releaseBackendDirectory: 'D:\\practise\\cherry-selection-assistant\\release\\selection-assistant-local\\backend',
      releaseDesktopDirectory: 'D:\\practise\\cherry-selection-assistant\\release\\selection-assistant-local\\desktop'
    });

    expect(readme).toContain('start-selection-assistant.cmd');
    expect(readme).toContain('Java 17');
    expect(readme).toContain('backend');
    expect(readme).toContain('desktop');
  });
});
