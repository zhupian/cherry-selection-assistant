export type SelectionActionId = 'translate' | 'explain' | 'summary' | 'search' | 'copy' | 'custom';

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface SelectionSnapshot {
  text: string;
  anchor: Point;
  sourceApp?: string;
  isFullscreen?: boolean;
}

export interface ToolbarAction {
  id: SelectionActionId;
  label: string;
  icon: string;
  usesBackend: boolean;
}

export interface ActionExecutionPayload {
  id: SelectionActionId;
  selectedText: string;
  targetLanguage?: string;
  customPrompt?: string;
  promptTemplate?: string;
}

export interface ActionStreamMessage {
  event: 'start' | 'delta' | 'complete' | 'error';
  content: string;
}

const ACTION_DEFINITIONS: Record<SelectionActionId, ToolbarAction> = {
  translate: { id: 'translate', label: '翻译', icon: 'languages', usesBackend: true },
  explain: { id: 'explain', label: '解释', icon: 'book-open', usesBackend: true },
  summary: { id: 'summary', label: '总结', icon: 'align-left', usesBackend: true },
  search: { id: 'search', label: '搜索', icon: 'search', usesBackend: false },
  copy: { id: 'copy', label: '复制', icon: 'copy', usesBackend: false },
  custom: { id: 'custom', label: '自定义', icon: 'sparkles', usesBackend: true }
};

const ALL_ACTION_IDS: SelectionActionId[] = ['translate', 'explain', 'summary', 'custom', 'search', 'copy'];

export const DEFAULT_ACTION_IDS: SelectionActionId[] = ['translate', 'explain', 'summary', 'custom', 'search', 'copy'];

export function measureToolbarWindowSize(contentWidth: number, contentHeight: number): Size {
  return {
    width: Math.max(220, Math.ceil(contentWidth)),
    height: Math.max(48, Math.ceil(contentHeight))
  };
}

export function resolveToolbarActions(enabledIds: SelectionActionId[] = DEFAULT_ACTION_IDS): ToolbarAction[] {
  const enabledSet = new Set(enabledIds);
  return ALL_ACTION_IDS.filter((id) => enabledSet.has(id)).map((id) => ACTION_DEFINITIONS[id]);
}

export function getToolbarAction(actionId: SelectionActionId): ToolbarAction {
  return ACTION_DEFINITIONS[actionId];
}

export function isBackendAction(actionId: SelectionActionId): boolean {
  return ACTION_DEFINITIONS[actionId].usesBackend;
}

export function buildCustomActionPayload(
  selectedText: string,
  targetLanguage: string | undefined,
  customPrompt: string
): ActionExecutionPayload | null {
  const normalizedPrompt = customPrompt.trim();
  if (!normalizedPrompt) {
    return null;
  }

  return {
    id: 'custom',
    selectedText,
    targetLanguage,
    customPrompt: normalizedPrompt
  };
}

export function buildFollowUpActionPayload(
  sourceAction: Pick<ActionExecutionPayload, 'selectedText' | 'targetLanguage'>,
  followUpPrompt: string
): ActionExecutionPayload | null {
  return buildCustomActionPayload(
    sourceAction.selectedText,
    sourceAction.targetLanguage,
    followUpPrompt
  );
}

export function buildActionExecutionPayload(
  actionId: SelectionActionId,
  selectedText: string,
  settings: Pick<import('./settings').SelectionSettings, 'targetLanguage' | 'promptTemplates'>
): ActionExecutionPayload {
  const payload: ActionExecutionPayload = {
    id: actionId,
    selectedText,
    targetLanguage: settings.targetLanguage
  };

  if (actionId === 'translate' || actionId === 'explain' || actionId === 'summary') {
    payload.promptTemplate = settings.promptTemplates[actionId];
  }

  return payload;
}

export function clampToolbarPosition(
  anchor: Point,
  toolbarSize: Size,
  viewportSize: Size,
  padding: number = 8
): Point {
  const maxX = Math.max(padding, viewportSize.width - toolbarSize.width - padding);
  const maxY = Math.max(padding, viewportSize.height - toolbarSize.height - padding);

  return {
    x: Math.min(Math.max(anchor.x, padding), maxX),
    y: Math.min(Math.max(anchor.y, padding), maxY)
  };
}



