import { EventEmitter } from 'node:events';
import type { ChildProcess, SpawnOptionsWithoutStdio } from 'node:child_process';

import { describe, expect, it, vi } from 'vitest';

import { BackendProcessManager } from './BackendProcessManager';

class FakeChildProcess extends EventEmitter {
  public exitCode: number | null = null;
  public killed = false;
  public readonly stdout = null;
  public readonly stderr = null;

  public kill = vi.fn((_: NodeJS.Signals | number | undefined = 'SIGTERM') => {
    this.killed = true;
    this.exitCode = 0;
    this.emit('exit', 0, null);
    return true;
  });
}

describe('BackendProcessManager', () => {
  it('should not spawn a managed process when backend is already healthy', async () => {
    const healthCheck = vi.fn().mockResolvedValue(true);
    const spawnProcess = vi.fn();

    const manager = new BackendProcessManager({
      backendDirectory: 'D:\\practise\\cherry-selection-assistant\\backend',
      healthCheck,
      spawnProcess,
      platform: 'win32'
    });

    await expect(manager.ensureStarted()).resolves.toBe('http://127.0.0.1:8080');
    expect(healthCheck).toHaveBeenCalledWith('http://127.0.0.1:8080/api/v1/health');
    expect(spawnProcess).not.toHaveBeenCalled();
  });

  it('should spawn mvnw through cmd when backend is not healthy on windows', async () => {
    const childProcess = new FakeChildProcess();
    const healthCheck = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const spawnProcess = vi.fn(
      (_command: string, _args: readonly string[], _options: SpawnOptionsWithoutStdio) =>
        childProcess as unknown as ChildProcess
    );

    const manager = new BackendProcessManager({
      backendDirectory: 'D:\\practise\\cherry-selection-assistant\\backend',
      env: { DEEPSEEK_API_KEY: 'test-key' },
      healthCheck,
      spawnProcess,
      listFiles: () => [],
      platform: 'win32',
      startupTimeoutMs: 1000,
      pollIntervalMs: 0
    });

    await expect(manager.ensureStarted()).resolves.toBe('http://127.0.0.1:8080');
    expect(spawnProcess).toHaveBeenCalledWith(
      'cmd.exe',
      ['/c', 'mvnw.cmd', 'spring-boot:run'],
      expect.objectContaining({
        cwd: 'D:\\practise\\cherry-selection-assistant\\backend',
        env: { DEEPSEEK_API_KEY: 'test-key' },
        windowsHide: true
      })
    );
  });

  it('should prefer java -jar when a packaged backend jar exists', async () => {
    const childProcess = new FakeChildProcess();
    const healthCheck = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const spawnProcess = vi.fn(
      (_command: string, _args: readonly string[], _options: SpawnOptionsWithoutStdio) =>
        childProcess as unknown as ChildProcess
    );

    const manager = new BackendProcessManager({
      backendDirectory: 'D:\\practise\\cherry-selection-assistant\\backend',
      healthCheck,
      spawnProcess,
      platform: 'win32',
      startupTimeoutMs: 1000,
      pollIntervalMs: 0,
      listFiles: (directory) => {
        if (directory.endsWith('\\target')) {
          return ['selection-assistant-backend-0.0.1-SNAPSHOT.jar'];
        }

        return [];
      }
    });

    await expect(manager.ensureStarted()).resolves.toBe('http://127.0.0.1:8080');
    expect(spawnProcess).toHaveBeenCalledWith(
      'java',
      ['-jar', 'D:\\practise\\cherry-selection-assistant\\backend\\target\\selection-assistant-backend-0.0.1-SNAPSHOT.jar'],
      expect.objectContaining({
        cwd: 'D:\\practise\\cherry-selection-assistant\\backend',
        windowsHide: true
      })
    );
  });

  it('should not manage a non-default backend address', async () => {
    const healthCheck = vi.fn().mockResolvedValue(false);
    const spawnProcess = vi.fn();

    const manager = new BackendProcessManager({
      backendDirectory: 'D:\\practise\\cherry-selection-assistant\\backend',
      baseUrl: 'http://127.0.0.1:18080',
      healthCheck,
      spawnProcess,
      manageProcess: false,
      platform: 'win32'
    });

    await expect(manager.ensureStarted()).resolves.toBe('http://127.0.0.1:18080');
    expect(spawnProcess).not.toHaveBeenCalled();
  });

  it('should stop the managed backend process when stop is called', async () => {
    const childProcess = new FakeChildProcess();
    const healthCheck = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const spawnProcess = vi.fn(
      (_command: string, _args: readonly string[], _options: SpawnOptionsWithoutStdio) =>
        childProcess as unknown as ChildProcess
    );
    const terminateProcess = vi.fn(async (managedProcess: ChildProcess) => {
      managedProcess.kill('SIGTERM');
    });

    const manager = new BackendProcessManager({
      backendDirectory: 'D:\\practise\\cherry-selection-assistant\\backend',
      healthCheck,
      spawnProcess,
      terminateProcess,
      listFiles: () => [],
      platform: 'win32',
      startupTimeoutMs: 1000,
      pollIntervalMs: 0
    });

    await manager.ensureStarted();
    await manager.stop();

    expect(terminateProcess).toHaveBeenCalledWith(childProcess, 'win32', expect.any(Object));
  });
});
