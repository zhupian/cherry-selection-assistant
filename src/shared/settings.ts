import { DEFAULT_BACKEND_BASE_URL, resolveBackendBaseUrl } from './backend';
import { DEFAULT_ACTION_IDS, type SelectionActionId } from './selection';

export type PromptTemplateActionId = 'translate' | 'explain' | 'summary';

export interface SelectionPromptTemplates {
  translate: string;
  explain: string;
  summary: string;
}

export interface SelectionSettings {
  backendBaseUrl: string;
  targetLanguage: string;
  enabledActionIds: SelectionActionId[];
  deepseekApiKey: string;
  deepseekModelName: string;
  deepseekTemperature: number;
  promptTemplates: SelectionPromptTemplates;
}

export type SelectionSettingsInput = Partial<SelectionSettings> | null | undefined;

export const DEFAULT_TARGET_LANGUAGE = 'zh-CN';
export const DEFAULT_DEEPSEEK_MODEL_NAME = 'deepseek-v4-flash';
export const DEFAULT_DEEPSEEK_TEMPERATURE = 0.3;
export const DEFAULT_PROMPT_TEMPLATES: SelectionPromptTemplates = {
  translate:
    '请将下面的文本翻译为 {{language}}，保持原意准确、表达自然。\n\n原文：\n{{text}}',
  explain:
    '请解释下面文本的含义、上下文和关键概念，输出简洁清晰。\n\n原文：\n{{text}}',
  summary:
    '请总结下面文本的核心内容，提炼重点，输出简洁摘要。\n\n原文：\n{{text}}'
};
export const AVAILABLE_SELECTION_ACTION_IDS: SelectionActionId[] = [
  'translate',
  'explain',
  'summary',
  'custom',
  'search',
  'copy'
];
export const DEFAULT_SELECTION_SETTINGS: SelectionSettings = {
  backendBaseUrl: DEFAULT_BACKEND_BASE_URL,
  targetLanguage: DEFAULT_TARGET_LANGUAGE,
  enabledActionIds: [...DEFAULT_ACTION_IDS],
  deepseekApiKey: '',
  deepseekModelName: DEFAULT_DEEPSEEK_MODEL_NAME,
  deepseekTemperature: DEFAULT_DEEPSEEK_TEMPERATURE,
  promptTemplates: { ...DEFAULT_PROMPT_TEMPLATES }
};

const AVAILABLE_ACTION_ID_SET = new Set<SelectionActionId>(AVAILABLE_SELECTION_ACTION_IDS);

export function normalizeSelectionSettings(input?: SelectionSettingsInput): SelectionSettings {
  const backendBaseUrl = resolveBackendBaseUrl(input?.backendBaseUrl);
  const targetLanguage = input?.targetLanguage?.trim() || DEFAULT_TARGET_LANGUAGE;
  const enabledActionIds = deduplicateActionIds(input?.enabledActionIds);
  const deepseekApiKey = input?.deepseekApiKey?.trim() ?? '';
  const deepseekModelName = input?.deepseekModelName?.trim() || DEFAULT_DEEPSEEK_MODEL_NAME;
  const deepseekTemperature = normalizeDeepseekTemperature(input?.deepseekTemperature);
  const promptTemplates = normalizePromptTemplates(input?.promptTemplates);

  return {
    backendBaseUrl,
    targetLanguage,
    enabledActionIds: enabledActionIds.length > 0 ? enabledActionIds : [...DEFAULT_ACTION_IDS],
    deepseekApiKey,
    deepseekModelName,
    deepseekTemperature,
    promptTemplates
  };
}

export function serializeSelectionSettingsInput(input?: SelectionSettingsInput): SelectionSettingsInput {
  if (!input) {
    return input;
  }

  return {
    backendBaseUrl: input.backendBaseUrl,
    targetLanguage: input.targetLanguage,
    enabledActionIds: input.enabledActionIds ? [...input.enabledActionIds] : undefined,
    deepseekApiKey: input.deepseekApiKey,
    deepseekModelName: input.deepseekModelName,
    deepseekTemperature: input.deepseekTemperature,
    promptTemplates: input.promptTemplates
      ? {
          translate: input.promptTemplates.translate,
          explain: input.promptTemplates.explain,
          summary: input.promptTemplates.summary
        }
      : undefined
  };
}

export function buildManagedBackendEnvironment(
  settings: SelectionSettings,
  baseEnvironment: NodeJS.ProcessEnv = process.env
): NodeJS.ProcessEnv {
  return {
    ...baseEnvironment,
    DEEPSEEK_API_KEY: settings.deepseekApiKey,
    DEEPSEEK_MODEL_NAME: settings.deepseekModelName,
    DEEPSEEK_TEMPERATURE: String(settings.deepseekTemperature)
  };
}

export function hasManagedBackendRuntimeChanges(
  previousSettings: SelectionSettings,
  nextSettings: SelectionSettings
): boolean {
  return (
    previousSettings.backendBaseUrl !== nextSettings.backendBaseUrl ||
    previousSettings.deepseekApiKey !== nextSettings.deepseekApiKey ||
    previousSettings.deepseekModelName !== nextSettings.deepseekModelName ||
    previousSettings.deepseekTemperature !== nextSettings.deepseekTemperature
  );
}

function normalizeDeepseekTemperature(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_DEEPSEEK_TEMPERATURE;
  }

  if (value < 0 || value > 2) {
    return DEFAULT_DEEPSEEK_TEMPERATURE;
  }

  return Number(value.toFixed(2));
}

function normalizePromptTemplates(value: Partial<SelectionPromptTemplates> | undefined): SelectionPromptTemplates {
  return {
    translate: normalizePromptTemplateValue(value?.translate, DEFAULT_PROMPT_TEMPLATES.translate),
    explain: normalizePromptTemplateValue(value?.explain, DEFAULT_PROMPT_TEMPLATES.explain),
    summary: normalizePromptTemplateValue(value?.summary, DEFAULT_PROMPT_TEMPLATES.summary)
  };
}

function normalizePromptTemplateValue(value: string | undefined, fallback: string): string {
  const normalized = value?.trim();
  return normalized ? normalized : fallback;
}

function deduplicateActionIds(actionIds: SelectionActionId[] | undefined): SelectionActionId[] {
  if (!actionIds || actionIds.length === 0) {
    return [...DEFAULT_ACTION_IDS];
  }

  const result: SelectionActionId[] = [];
  const seen = new Set<SelectionActionId>();

  for (const actionId of actionIds) {
    if (!AVAILABLE_ACTION_ID_SET.has(actionId) || seen.has(actionId)) {
      continue;
    }

    seen.add(actionId);
    result.push(actionId);
  }

  return result;
}
