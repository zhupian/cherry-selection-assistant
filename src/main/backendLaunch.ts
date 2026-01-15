import { join } from 'node:path';
import { readdirSync } from 'node:fs';

export interface BackendLaunchSpec {
  command: string;
  args: string[];
  mode: 'jar' | 'maven-wrapper';
}

export interface ResolveBackendLaunchSpecOptions {
  backendDirectory: string;
  platform?: NodeJS.Platform;
  listFiles?: (directory: string) => string[];
}

function defaultListFiles(directory: string): string[] {
  try {
    return readdirSync(directory);
  } catch {
    return [];
  }
}

function findBackendJar(
  backendDirectory: string,
  listFiles: (directory: string) => string[]
): string | null {
  const candidateDirectories = [backendDirectory, join(backendDirectory, 'target')];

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

export function resolveBackendLaunchSpec({
  backendDirectory,
  platform = process.platform,
  listFiles = defaultListFiles
}: ResolveBackendLaunchSpecOptions): BackendLaunchSpec {
  const backendJar = findBackendJar(backendDirectory, listFiles);
  if (backendJar) {
    return {
      command: 'java',
      args: ['-jar', backendJar],
      mode: 'jar'
    };
  }

  if (platform === 'win32') {
    return {
      command: 'cmd.exe',
      args: ['/c', 'mvnw.cmd', 'spring-boot:run'],
      mode: 'maven-wrapper'
    };
  }

  return {
    command: './mvnw',
    args: ['spring-boot:run'],
    mode: 'maven-wrapper'
  };
}
