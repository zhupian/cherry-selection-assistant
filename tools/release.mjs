import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { resolveNpmScriptCommand } from './dev-runner.mjs';
import {
  buildLauncherScriptContent,
  buildNodeModulesCopyFilter,
  resolveReleasePaths
} from './release-support.mjs';

function defaultListFiles(directory) {
  try {
    return readdirSync(directory);
  } catch {
    return [];
  }
}

export function findPackagedBackendJar(backendDirectory, listFiles = defaultListFiles) {
  const candidateDirectories = [join(backendDirectory, 'target'), backendDirectory];

  for (const directory of candidateDirectories) {
    const candidates = listFiles(directory)
      .filter((fileName) => fileName.endsWith('.jar') && !fileName.endsWith('.jar.original'))
      .sort((left, right) => left.localeCompare(right, 'en'));

    if (candidates.length > 0) {
      return join(directory, candidates[0]);
    }
  }

  return null;
}

export function buildReleaseReadmeContent(paths) {
  return [
    '# Selection Assistant Local Bundle',
    '',
    '## 说明',
    '',
    '这是一个本地运行包，不是安装器。目录里的 `desktop` 和 `backend` 会保持分离，方便直接替换和排查问题。',
    '',
    '## 前置条件',
    '',
    '- `Java 17` 或更高版本，并且 `java` 已加入 `PATH`。',
    '- `Node.js 22` 或更高版本，并且 `node` 已加入 `PATH`。',
    '',
    '## 启动方式',
    '',
    '- Windows：双击或执行 `start-selection-assistant.cmd`。',
    '- macOS / Linux：执行 `sh start-selection-assistant.sh`。',
    '',
    '## 目录',
    '',
    `- backend：${paths.releaseBackendDirectory}`,
    `- desktop：${paths.releaseDesktopDirectory}`,
    '',
    '## 说明补充',
    '',
    '- 桌面端会优先启动同一运行包里的 `backend`。',
    '- 如果你改了 `backend` 代码，需要重新执行 `npm run bundle:local` 刷新运行包。'
  ].join('\n');
}

function runCommand(command, args, workingDirectory) {
  return new Promise((resolve, reject) => {
    const childProcess = spawn(command, args, {
      cwd: workingDirectory,
      stdio: 'inherit',
      shell: true,
      windowsHide: false
    });

    childProcess.on('error', reject);
    childProcess.on('exit', (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`命令执行失败: ${command} ${args.join(' ')} (code=${code ?? 'null'})`));
    });
  });
}

async function buildBackend(backendDirectory, platform) {
  if (platform === 'win32') {
    const mvnwPath = join(backendDirectory, 'mvnw.cmd');
    await runCommand(mvnwPath, ['-q', '-DskipTests', 'package'], backendDirectory);
    return;
  }

  await runCommand('./mvnw', ['-q', '-DskipTests', 'package'], backendDirectory);
}

async function buildDesktop(desktopDirectory, platform) {
  const npmBuildCommand = resolveNpmScriptCommand(platform, 'build');
  await runCommand(npmBuildCommand.command, npmBuildCommand.args, desktopDirectory);
}

function ensureDirectory(directory) {
  mkdirSync(directory, { recursive: true });
}

function ensureFileExists(targetPath, description) {
  if (!existsSync(targetPath)) {
    throw new Error(`${description} 不存在: ${targetPath}`);
  }
}

function copyDesktopArtifacts(paths) {
  const nodeModulesFilter = buildNodeModulesCopyFilter();
  const directoryArtifacts = ['dist', 'dist-electron', 'node_modules'];

  for (const artifactName of directoryArtifacts) {
    const sourcePath = join(paths.desktopDirectory, artifactName);
    const destinationPath = join(paths.releaseDesktopDirectory, artifactName);

    ensureFileExists(sourcePath, `桌面端产物 ${artifactName}`);

    if (artifactName === 'node_modules') {
      cpSync(sourcePath, destinationPath, {
        recursive: true,
        force: true,
        filter: nodeModulesFilter
      });
      continue;
    }

    cpSync(sourcePath, destinationPath, {
      recursive: true,
      force: true
    });
  }

  const packageJsonPath = join(paths.desktopDirectory, 'package.json');
  ensureFileExists(packageJsonPath, '桌面端 package.json');
  copyFileSync(packageJsonPath, join(paths.releaseDesktopDirectory, 'package.json'));
}

function writeLauncherFiles(releaseDirectory) {
  const windowsLauncherPath = join(releaseDirectory, 'start-selection-assistant.cmd');
  const unixLauncherPath = join(releaseDirectory, 'start-selection-assistant.sh');

  writeFileSync(windowsLauncherPath, buildLauncherScriptContent('win32'));
  writeFileSync(unixLauncherPath, buildLauncherScriptContent('linux'));
  chmodSync(unixLauncherPath, 0o755);
}

function copyBackendArtifact(paths, backendJarPath) {
  ensureFileExists(backendJarPath, '后端 jar');
  copyFileSync(backendJarPath, join(paths.releaseBackendDirectory, basename(backendJarPath)));
}

export async function bundleLocalRelease({
  platform = process.platform,
  desktopDirectory = fileURLToPath(new URL('..', import.meta.url))
} = {}) {
  const paths = resolveReleasePaths(desktopDirectory);

  ensureDirectory(paths.releaseDirectory);
  ensureDirectory(paths.releaseBackendDirectory);
  ensureDirectory(paths.releaseDesktopDirectory);

  console.log('[release] 构建 backend jar...');
  await buildBackend(paths.backendDirectory, platform);

  const backendJarPath = findPackagedBackendJar(paths.backendDirectory);
  if (!backendJarPath) {
    throw new Error(`未找到已打包的 backend jar: ${paths.backendDirectory}`);
  }

  console.log('[release] 构建 desktop...');
  await buildDesktop(paths.desktopDirectory, platform);

  console.log('[release] 复制 backend jar...');
  copyBackendArtifact(paths, backendJarPath);

  console.log('[release] 复制 desktop 运行时产物...');
  copyDesktopArtifacts(paths);

  console.log('[release] 写入启动脚本和说明...');
  writeLauncherFiles(paths.releaseDirectory);
  writeFileSync(join(paths.releaseDirectory, 'README.md'), buildReleaseReadmeContent(paths));

  console.log(`[release] 本地运行包已生成: ${paths.releaseDirectory}`);
  return paths.releaseDirectory;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  bundleLocalRelease().catch((error) => {
    console.error('[release] 打包失败:', error);
    process.exit(1);
  });
}
