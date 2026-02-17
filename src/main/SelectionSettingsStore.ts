import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import {
  DEFAULT_SELECTION_SETTINGS,
  normalizeSelectionSettings,
  type SelectionSettings,
  type SelectionSettingsInput
} from '../shared/settings';

export class SelectionSettingsStore {
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  public async load(): Promise<SelectionSettings> {
    try {
      const content = await readFile(this.filePath, 'utf8');
      // 去除 UTF-8 BOM，避免 Windows 下某些编辑器引入的 BOM 导致 JSON.parse 失败
      const stripped = content.charCodeAt(0) === 0xfeff ? content.slice(1) : content;
      return normalizeSelectionSettings(JSON.parse(stripped) as SelectionSettingsInput);
    } catch (error) {
      if (isFileNotFoundError(error)) {
        return { ...DEFAULT_SELECTION_SETTINGS, enabledActionIds: [...DEFAULT_SELECTION_SETTINGS.enabledActionIds] };
      }

      throw error;
    }
  }

  public async save(input: SelectionSettingsInput): Promise<SelectionSettings> {
    const settings = normalizeSelectionSettings(input);
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, `${JSON.stringify(settings, null, 2)}\n`, 'utf8');
    return settings;
  }
}

function isFileNotFoundError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
}



