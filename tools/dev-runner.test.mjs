import { describe, expect, it } from 'vitest';

import { resolveNpmScriptCommand } from './dev-runner.mjs';

describe('resolveNpmScriptCommand', () => {
  it('should wrap npm with cmd.exe on windows', () => {
    expect(resolveNpmScriptCommand('win32', 'dev:renderer')).toEqual({
      command: 'cmd.exe',
      args: ['/c', 'npm', 'run', 'dev:renderer']
    });
  });

  it('should call npm directly on non-windows platforms', () => {
    expect(resolveNpmScriptCommand('linux', 'dev:electron')).toEqual({
      command: 'npm',
      args: ['run', 'dev:electron']
    });
  });
});
