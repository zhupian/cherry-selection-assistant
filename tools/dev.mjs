import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { resolveNpmScriptCommand } from './dev-runner.mjs';

const isWindows = process.platform === 'win32';
const projectDirectory = fileURLToPath(new URL('..', import.meta.url));
const rendererUrl = 'http://localhost:5173/toolbar.html';
const startupTimeoutMs = 20_000;
const pollIntervalMs = 500;

const childProcesses = new Set();
let shuttingDown = false;

function sleep(durationMs) {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

function spawnManagedProcess(name, args) {
  const childProcess = spawn(args.command, args.args, {
    cwd: projectDirectory,
    stdio: 'inherit',
    shell: false,
    windowsHide: false
  });

  childProcesses.add(childProcess);
  childProcess.on('exit', (code, signal) => {
    childProcesses.delete(childProcess);
    if (!shuttingDown) {
      console.error(`[dev] ${name} 已退出: code=${code ?? 'null'} signal=${signal ?? 'null'}`);
      void shutdown(code ?? 1);
    }
  });

  childProcess.on('error', (error) => {
    console.error(`[dev] ${name} 启动失败:`, error);
    void shutdown(1);
  });

  return childProcess;
}

async function waitForRendererReady() {
  const startedAt = Date.now();

  while (Date.now() - startedAt <= startupTimeoutMs) {
    try {
      const response = await fetch(rendererUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(1_500)
      });

      if (response.ok) {
        return;
      }
    } catch {
      // renderer 还没起来，继续轮询
    }

    await sleep(pollIntervalMs);
  }

  throw new Error(`Vite renderer 启动超时: ${rendererUrl}`);
}

async function terminateChildProcess(childProcess) {
  if (!childProcess || childProcess.exitCode !== null) {
    return;
  }

  if (isWindows && childProcess.pid) {
    await new Promise((resolve) => {
      const killer = spawn('taskkill', ['/pid', String(childProcess.pid), '/t', '/f'], {
        stdio: 'ignore',
        windowsHide: true
      });

      killer.on('exit', () => resolve());
      killer.on('error', () => resolve());
    });
    return;
  }

  childProcess.kill('SIGTERM');
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  await Promise.all([...childProcesses].map((childProcess) => terminateChildProcess(childProcess)));
  process.exit(exitCode);
}

async function main() {
  console.log('[dev] 启动 Vite renderer...');
  spawnManagedProcess('renderer', resolveNpmScriptCommand(process.platform, 'dev:renderer'));

  await waitForRendererReady();

  console.log('[dev] renderer 已就绪，启动 Electron...');
  spawnManagedProcess('electron', resolveNpmScriptCommand(process.platform, 'dev:electron'));
}

process.on('SIGINT', () => {
  void shutdown(0);
});

process.on('SIGTERM', () => {
  void shutdown(0);
});

void main().catch((error) => {
  console.error('[dev] 启动失败:', error);
  void shutdown(1);
});
