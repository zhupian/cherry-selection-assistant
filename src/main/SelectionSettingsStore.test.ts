import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { afterEach, describe, expect, it } from 'vitest';

import { SelectionSettingsStore } from './SelectionSettingsStore';

const tempDirectories: string[] = [];

async function createTempDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'selection-settings-store-'));
  tempDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(
    tempDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true }))
  );
});

describe('SelectionSettingsStore', () => {
  it('should return default settings when the settings file does not exist', async () => {
    const directory = await createTempDirectory();
    const store = new SelectionSettingsStore(join(directory, 'selection-settings.json'));

    await expect(store.load()).resolves.toEqual({
      backendBaseUrl: 'http://127.0.0.1:8080',
      targetLanguage: 'zh-CN',
      enabledActionIds: ['translate', 'explain', 'summary', 'custom', 'search', 'copy'],
      deepseekApiKey: '',
      deepseekModelName: 'deepseek-v4-flash',
      deepseekTemperature: 0.3,
      promptTemplates: {
        translate: expect.any(String),
        explain: expect.any(String),
        summary: expect.any(String)
      }
    });
  });

  it('should persist normalized settings to disk', async () => {
    const directory = await createTempDirectory();
    const filePath = join(directory, 'selection-settings.json');
    const store = new SelectionSettingsStore(filePath);

    await expect(
      store.save({
        backendBaseUrl: ' http://127.0.0.1:18080/ ',
        targetLanguage: ' en ',
        enabledActionIds: ['copy', 'summary', 'copy'],
        deepseekApiKey: ' sk-test ',
        deepseekModelName: ' deepseek-reasoner ',
        deepseekTemperature: 0.6,
        promptTemplates: {
          translate: 'translate {{text}}',
          explain: 'explain {{text}}',
          summary: 'summary {{text}}'
        }
      })
    ).resolves.toEqual({
      backendBaseUrl: 'http://127.0.0.1:18080',
      targetLanguage: 'en',
      enabledActionIds: ['copy', 'summary'],
      deepseekApiKey: 'sk-test',
      deepseekModelName: 'deepseek-reasoner',
      deepseekTemperature: 0.6,
      promptTemplates: {
        translate: 'translate {{text}}',
        explain: 'explain {{text}}',
        summary: 'summary {{text}}'
      }
    });

    await expect(store.load()).resolves.toEqual({
      backendBaseUrl: 'http://127.0.0.1:18080',
      targetLanguage: 'en',
      enabledActionIds: ['copy', 'summary'],
      deepseekApiKey: 'sk-test',
      deepseekModelName: 'deepseek-reasoner',
      deepseekTemperature: 0.6,
      promptTemplates: {
        translate: 'translate {{text}}',
        explain: 'explain {{text}}',
        summary: 'summary {{text}}'
      }
    });

    await expect(readFile(filePath, 'utf8')).resolves.toContain('"targetLanguage": "en"');
    await expect(readFile(filePath, 'utf8')).resolves.toContain('"deepseekModelName": "deepseek-reasoner"');
    await expect(readFile(filePath, 'utf8')).resolves.toContain('"promptTemplates"');
  });
});
