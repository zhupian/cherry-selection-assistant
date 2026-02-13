import { describe, expect, it } from 'vitest';

import {
  DEFAULT_ACTION_IDS,
  buildActionExecutionPayload,
  buildCustomActionPayload,
  buildFollowUpActionPayload,
  clampToolbarPosition,
  measureToolbarWindowSize,
  resolveToolbarActions
} from './selection';
import { DEFAULT_SELECTION_SETTINGS } from './settings';

describe('resolveToolbarActions', () => {
  it('should keep default action order when no filter is provided', () => {
    const actions = resolveToolbarActions();

    expect(actions.map((action) => action.id)).toEqual(DEFAULT_ACTION_IDS);
  });

  it('should filter actions by enabled ids without changing default order', () => {
    const actions = resolveToolbarActions(['summary', 'translate', 'copy']);

    expect(actions.map((action) => action.id)).toEqual(['translate', 'summary', 'copy']);
  });

  it('should include custom action in the default toolbar action list', () => {
    expect(DEFAULT_ACTION_IDS).toContain('custom');
  });
});

describe('clampToolbarPosition', () => {
  it('should keep toolbar inside viewport when anchor is near the bottom right corner', () => {
    const position = clampToolbarPosition(
      { x: 980, y: 780 },
      { width: 260, height: 48 },
      { width: 1024, height: 800 }
    );

    expect(position).toEqual({ x: 756, y: 744 });
  });

  it('should keep toolbar inside viewport when anchor is near the top left corner', () => {
    const position = clampToolbarPosition(
      { x: 2, y: 6 },
      { width: 260, height: 48 },
      { width: 1024, height: 800 }
    );

    expect(position).toEqual({ x: 8, y: 8 });
  });
});

describe('measureToolbarWindowSize', () => {
  it('should preserve natural content width instead of collapsing to the old minimum width', () => {
    expect(measureToolbarWindowSize(468.2, 44.1)).toEqual({ width: 469, height: 48 });
  });

  it('should keep a safe minimum size for very small content', () => {
    expect(measureToolbarWindowSize(120, 20)).toEqual({ width: 220, height: 48 });
  });
});

describe('buildCustomActionPayload', () => {
  it('should create a custom action payload with trimmed prompt', () => {
    expect(buildCustomActionPayload('hello', 'zh-CN', '  请提炼重点  ')).toEqual({
      id: 'custom',
      selectedText: 'hello',
      targetLanguage: 'zh-CN',
      customPrompt: '请提炼重点'
    });
  });

  it('should return null when the custom prompt is blank', () => {
    expect(buildCustomActionPayload('hello', 'zh-CN', '   ')).toBeNull();
  });
});

describe('buildActionExecutionPayload', () => {
  it('should include the configured prompt template for built-in prompt actions', () => {
    expect(buildActionExecutionPayload('translate', 'hello', DEFAULT_SELECTION_SETTINGS)).toEqual({
      id: 'translate',
      selectedText: 'hello',
      targetLanguage: 'zh-CN',
      promptTemplate: DEFAULT_SELECTION_SETTINGS.promptTemplates.translate
    });
  });

  it('should not include prompt template for search action', () => {
    expect(buildActionExecutionPayload('search', 'hello', DEFAULT_SELECTION_SETTINGS)).toEqual({
      id: 'search',
      selectedText: 'hello',
      targetLanguage: 'zh-CN'
    });
  });
});

describe('buildFollowUpActionPayload', () => {
  it('should reuse the selected text and convert follow-up input to a custom action', () => {
    expect(
      buildFollowUpActionPayload(
        {
          id: 'translate',
          selectedText: 'hello',
          targetLanguage: 'zh-CN'
        },
        '  请给我 3 个更自然的译法  '
      )
    ).toEqual({
      id: 'custom',
      selectedText: 'hello',
      targetLanguage: 'zh-CN',
      customPrompt: '请给我 3 个更自然的译法'
    });
  });

  it('should return null when follow-up input is blank', () => {
    expect(
      buildFollowUpActionPayload(
        {
          id: 'summary',
          selectedText: 'hello',
          targetLanguage: 'zh-CN'
        },
        '   '
      )
    ).toBeNull();
  });
});
