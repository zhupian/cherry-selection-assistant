import { spawn, type ChildProcess, type SpawnOptionsWithoutStdio } from 'node:child_process';

import { resolveBackendLaunchSpec } from './backendLaunch';
import { buildBackendHealthUrl, resolveBackendBaseUrl } from '../shared/backend';

type SpawnProcess = (
  command: string,
  args: readonly string[],
  options: SpawnOptionsWithoutStdio
) => ChildProcess;

type HealthCheck = (url: string) => Promise<boolean>;
type TerminateProcess = (
  childProcess: ChildProcess,
  platform: NodeJS.Platform,
  logger: LoggerLike
) => Promise<void>;

interface LoggerLike {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export interface BackendProcessManagerOptions {
  backendDirectory: string;
  baseUrl?: string;
  manageProcess?: boolean;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  healthCheck?: HealthCheck;
  spawnProcess?: SpawnProcess;
  terminateProcess?: TerminateProcess;
  listFiles?: (directory: string) => string[];
  startupTimeoutMs?: number;
  pollIntervalMs?: number;
  logger?: LoggerLike;
}

const DEFAULT_STARTUP_TIMEOUT_MS = 20_000;
const DEFAULT_POLL_INTERVAL_MS = 500;

function sleep(durationMs: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, durationMs);
  });
}

async function defaultHealthCheck(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(2_000)
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function defaultTerminateProcess(
  childProcess: ChildProcess,
  platform: NodeJS.Platform,
  logger: LoggerLike
): Promise<void> {
  if (platform === 'win32' && childProcess.pid) {
    await new Promise<void>((resolve, reject) => {
      const killer = spawn('taskkill', ['/pid', String(childProcess.pid), '/t', '/f'], {
        windowsHide: true
      });

      killer.on('error', reject);
      killer.on('exit', (code) => {
        if (code === 0) {
          resolve();
          return;
        }

        reject(new Error(`taskkill 执行失败，退出码: ${code}`));
      });
    });
    return;
  }

  if (!childProcess.kill('SIGTERM')) {
    logger.warn('backend process did not respond to SIGTERM and may already be stopped');
  }
}

export class BackendProcessManager {
  private readonly backendDirectory: string;
  private readonly baseUrl: string;
  private readonly healthUrl: string;
  private readonly manageProcess: boolean;
  private readonly env: NodeJS.ProcessEnv;
  private readonly platform: NodeJS.Platform;
  private readonly healthCheck: HealthCheck;
  private readonly spawnProcess: SpawnProcess;
  private readonly terminateProcess: TerminateProcess;
  private readonly listFiles?: (directory: string) => string[];
  private readonly startupTimeoutMs: number;
  private readonly pollIntervalMs: number;
  private readonly logger: LoggerLike;

  private backendProcess: ChildProcess | null = null;
  private startPromise: Promise<string> | null = null;

  constructor(options: BackendProcessManagerOptions) {
    this.backendDirectory = options.backendDirectory;
    this.baseUrl = resolveBackendBaseUrl(options.baseUrl);
    this.healthUrl = buildBackendHealthUrl(this.baseUrl);
    this.manageProcess = options.manageProcess ?? true;
    this.env = options.env ?? process.env;
    this.platform = options.platform ?? process.platform;
    this.healthCheck = options.healthCheck ?? defaultHealthCheck;
    this.spawnProcess = options.spawnProcess ?? spawn;
    this.terminateProcess = options.terminateProcess ?? defaultTerminateProcess;
    this.listFiles = options.listFiles;
    this.startupTimeoutMs = options.startupTimeoutMs ?? DEFAULT_STARTUP_TIMEOUT_MS;
    this.pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
    this.logger = options.logger ?? console;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public async ensureStarted(): Promise<string> {
    if (this.startPromise) {
      return this.startPromise;
    }

    this.startPromise = this.startInternal();
    try {
      return await this.startPromise;
    } finally {
      this.startPromise = null;
    }
  }

  public async stop(): Promise<void> {
    if (this.backendProcess && this.backendProcess.exitCode === null) {
      this.logger.info('stopping managed backend process');
      await this.terminateProcess(this.backendProcess, this.platform, this.logger);
      this.backendProcess = null;
      return;
    }

    // 尝试终止外部运行的后端进程（通过端口查找）
    if (this.manageProcess && this.platform === 'win32') {
      await this.stopExternalBackendOnWindows();
    }
  }

  private async stopExternalBackendOnWindows(): Promise<void> {
    try {
      const port = new URL(this.baseUrl).port || '8080';
      this.logger.info(`attempting to stop external backend on port ${port}`);

      // 使用 netstat 查找占用端口的进程 PID
      const findPid = spawn('cmd.exe', ['/c', `netstat -ano | findstr :${port}`], {
        windowsHide: true
      });

      let output = '';
      findPid.stdout?.on('data', (chunk) => {
        output += String(chunk);
      });

      await new Promise<void>((resolve, reject) => {
        findPid.on('error', reject);
        findPid.on('exit', (code) => {
          if (code === 0) {
            resolve();
          } else {
            reject(new Error(`netstat failed with code ${code}`));
          }
        });
      });

      // 解析 PID（netstat 输出最后一列）
      const lines = output.split('\n').filter((line) => line.includes('LISTENING'));
      if (lines.length === 0) {
        this.logger.info('no process found listening on port ' + port);
        return;
      }

      const pidMatch = lines[0].trim().match(/\s+(\d+)\s*$/);
      if (!pidMatch) {
        this.logger.warn('failed to parse PID from netstat output');
        return;
      }

      const pid = pidMatch[1];
      this.logger.info(`found backend process PID: ${pid}, terminating...`);

      // 使用 taskkill 终止进程
      await new Promise<void>((resolve, reject) => {
        const killer = spawn('taskkill', ['/pid', pid, '/t', '/f'], {
          windowsHide: true
        });

        killer.on('error', reject);
        killer.on('exit', (code) => {
          if (code === 0) {
            this.logger.info('external backend process terminated');
            resolve();
          } else {
            reject(new Error(`taskkill failed with code ${code}`));
          }
        });
      });
    } catch (error) {
      this.logger.warn(
        `failed to stop external backend: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private async startInternal(): Promise<string> {
    if (await this.healthCheck(this.healthUrl)) {
      this.logger.info(`backend already running: ${this.healthUrl}`);
      return this.baseUrl;
    }

    if (!this.manageProcess) {
      this.logger.warn(`backend address is not managed by desktop: ${this.healthUrl}`);
      return this.baseUrl;
    }

    if (!this.backendProcess || this.backendProcess.exitCode !== null) {
      this.logger.info(`backend not ready, starting managed process: ${this.backendDirectory}`);
      this.backendProcess = this.spawnBackendProcess();
    }

    await this.waitUntilHealthy();
    this.logger.info(`backend ready: ${this.healthUrl}`);
    return this.baseUrl;
  }

  private spawnBackendProcess(): ChildProcess {
    const launchSpec = resolveBackendLaunchSpec({
      backendDirectory: this.backendDirectory,
      platform: this.platform,
      listFiles: this.listFiles
    });
    this.logger.info(`backend launch mode: ${launchSpec.mode}`);

    const command = launchSpec.command;
    const args = launchSpec.args;
    const childProcess = this.spawnProcess(command, args, {
      cwd: this.backendDirectory,
      env: this.env,
      windowsHide: true
    });

    childProcess.stdout?.on('data', (chunk) => {
      this.logger.info(`[backend] ${String(chunk).trimEnd()}`);
    });
    childProcess.stderr?.on('data', (chunk) => {
      this.logger.warn(`[backend] ${String(chunk).trimEnd()}`);
    });
    childProcess.on('error', (error) => {
      this.logger.error(`backend process failed to start: ${error instanceof Error ? error.message : String(error)}`);
    });

    return childProcess;
  }

  private async waitUntilHealthy(): Promise<void> {
    const startAt = Date.now();

    while (Date.now() - startAt <= this.startupTimeoutMs) {
      if (await this.healthCheck(this.healthUrl)) {
        return;
      }

      if (this.backendProcess && this.backendProcess.exitCode !== null) {
        throw new Error(`backend process exited early: code=${this.backendProcess.exitCode}`);
      }

      await sleep(this.pollIntervalMs);
    }

    throw new Error(`backend startup timed out: ${this.healthUrl}`);
  }
}



