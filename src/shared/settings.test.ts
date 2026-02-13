import { reactive } from 'vue';
import { describe, expect, it } from 'vitest';

import { DEFAULT_BACKEND_BASE_URL } from './backend';
import { DEFAULT_ACTION_IDS } from './selection';
import {
  AVAILABLE_SELECTION_ACTION_IDS,
  buildManagedBackendEnvironment,
  DEFAULT_SELECTION_SETTINGS,
  hasManagedBackendRuntimeChanges,
  normalizeSelectionSettings,
  serializeSelectionSettingsInput
} from './settings';

describe('normalizeSelectionSettings', () => {
  it('should return defaults when the payload is empty', () => {
    expect(normalizeSelectionSettings()).toEqual(DEFAULT_SELECTION_SETTINGS);
  });

  it('should default to the latest DeepSeek flash model name', () => {
    expect(DEFAULT_SELECTION_SETTINGS.deepseekModelName).toBe('deepseek-v4-flash');
  });

  it('should trim backend address and keep only supported action ids', () => {
    expect(
      normalizeSelectionSettings({
        backendBaseUrl: ' http://127.0.0.1:18080/ ',
        targetLanguage: ' en ',
        enabledActionIds: ['summary', 'invalid-action' as never, 'copy', 'summary']
      })
    ).toEqual({
      backendBaseUrl: 'http://127.0.0.1:18080',
      targetLanguage: 'en',
      enabledActionIds: ['summary', 'copy'],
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

  it('should fall back to defaults when the action list becomes empty after filtering', () => {
    expect(
      normalizeSelectionSettings({
        backendBaseUrl: '',
        targetLanguage: '   ',
        enabledActionIds: ['invalid-action' as never]
      })
    ).toEqual({
      backendBaseUrl: DEFAULT_BACKEND_BASE_URL,
      targetLanguage: 'zh-CN',
      enabledActionIds: DEFAULT_ACTION_IDS,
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

  it('should expose custom as an available action id', () => {
    expect(AVAILABLE_SELECTION_ACTION_IDS).toContain('custom');
  });

  it('should normalize deepseek settings', () => {
    expect(
      normalizeSelectionSettings({
        deepseekApiKey: ' sk-test ',
        deepseekModelName: ' deepseek-reasoner ',
        deepseekTemperature: 0.8
      })
    ).toMatchObject({
      deepseekApiKey: 'sk-test',
      deepseekModelName: 'deepseek-reasoner',
      deepseekTemperature: 0.8
    });
  });

  it('should fall back when deepseek temperature is invalid', () => {
    expect(
      normalizeSelectionSettings({
        deepseekTemperature: Number.NaN
      })
    ).toMatchObject({
      deepseekTemperature: 0.3
    });
  });

  it('should keep prompt templates in settings', () => {
    expect(
      normalizeSelectionSettings({
        promptTemplates: {
          translate: 'translate {{text}} to {{language}}',
          explain: 'explain {{text}}',
          summary: 'summary {{text}}'
        }
      })
    ).toMatchObject({
      promptTemplates: {
        translate: 'translate {{text}} to {{language}}',
        explain: 'explain {{text}}',
        summary: 'summary {{text}}'
      }
    });
  });

  it('should convert reactive settings input into an IPC-safe plain object', () => {
    const reactiveInput = reactive({
      backendBaseUrl: 'http://127.0.0.1:8080',
      targetLanguage: 'en',
      enabledActionIds: ['translate', 'custom'] as const,
      deepseekApiKey: 'sk-test',
      deepseekModelName: 'deepseek-v4-pro',
      deepseekTemperature: 0.6,
      promptTemplates: {
        translate: 'translate {{text}}',
        explain: 'explain {{text}}',
        summary: 'summary {{text}}'
      }
    });

    const serialized = serializeSelectionSettingsInput(reactiveInput);

    expect(serialized).toEqual({
      backendBaseUrl: 'http://127.0.0.1:8080',
      targetLanguage: 'en',
      enabledActionIds: ['translate', 'custom'],
      deepseekApiKey: 'sk-test',
      deepseekModelName: 'deepseek-v4-pro',
      deepseekTemperature: 0.6,
      promptTemplates: {
        translate: 'translate {{text}}',
        explain: 'explain {{text}}',
        summary: 'summary {{text}}'
      }
    });
    expect(() => structuredClone(serialized)).not.toThrow();
  });
});

describe('buildManagedBackendEnvironment', () => {
  it('should map deepseek settings to backend process environment variables', () => {
    expect(
      buildManagedBackendEnvironment(
        {
          ...DEFAULT_SELECTION_SETTINGS,
          deepseekApiKey: 'sk-test',
          deepseekModelName: 'deepseek-reasoner',
          deepseekTemperature: 0.9
        },
        { BASE: '1' }
      )
    ).toMatchObject({
      BASE: '1',
      DEEPSEEK_API_KEY: 'sk-test',
      DEEPSEEK_MODEL_NAME: 'deepseek-reasoner',
      DEEPSEEK_TEMPERATURE: '0.9'
    });
  });
});

describe('hasManagedBackendRuntimeChanges', () => {
  it('should detect backend runtime related changes', () => {
    expect(
      hasManagedBackendRuntimeChanges(DEFAULT_SELECTION_SETTINGS, {
        ...DEFAULT_SELECTION_SETTINGS,
        deepseekModelName: 'deepseek-reasoner'
      })
    ).toBe(true);
  });

  it('should ignore pure toolbar setting changes', () => {
    expect(
      hasManagedBackendRuntimeChanges(DEFAULT_SELECTION_SETTINGS, {
        ...DEFAULT_SELECTION_SETTINGS,
        targetLanguage: 'en'
      })
    ).toBe(false);
  });
});
