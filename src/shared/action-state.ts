import type { ActionExecutionPayload, ActionStreamMessage } from './selection';

export type ActionDisplayStatus = 'idle' | 'starting' | 'streaming' | 'finished' | 'error';

export interface ActionStreamState {
  status: ActionDisplayStatus;
  content: string;
  errorMessage: string;
}

export function createActionStreamState(): ActionStreamState {
  return {
    status: 'idle',
    content: '',
    errorMessage: ''
  };
}

export function createPendingActionState(): ActionStreamState {
  return {
    status: 'starting',
    content: '',
    errorMessage: ''
  };
}

export function reduceActionStreamState(
  state: ActionStreamState,
  event: ActionStreamMessage
): ActionStreamState {
  switch (event.event) {
    case 'start':
      return {
        ...state,
        status: 'streaming',
        errorMessage: ''
      };
    case 'delta':
      return {
        status: 'streaming',
        content: state.content + event.content,
        errorMessage: ''
      };
    case 'complete':
      return {
        ...state,
        status: 'finished',
        errorMessage: ''
      };
    case 'error':
      return {
        ...state,
        status: 'error',
        errorMessage: event.content
      };
    default:
      return state;
  }
}

export function getActionStatusText(status: ActionDisplayStatus): string {
  switch (status) {
    case 'idle':
      return '等待触发';
    case 'starting':
      return '连接中';
    case 'streaming':
      return '处理中';
    case 'finished':
      return '已完成';
    case 'error':
      return '处理失败';
    default:
      return '未知状态';
  }
}

export function canRetryAction(
  action: ActionExecutionPayload | null,
  status: ActionDisplayStatus
): boolean {
  return action !== null && status !== 'streaming';
}

export function canCopyActionContent(content: string): boolean {
  return content.trim().length > 0;
}

export function shouldShowPrimaryError(state: ActionStreamState): boolean {
  return state.status === 'error' && state.content.trim().length === 0 && state.errorMessage.trim().length > 0;
}

export function getActionExcerpt(text: string, maxLength: number = 96): string {
  const normalized = text.trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength)}…`;
}
