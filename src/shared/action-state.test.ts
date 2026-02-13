import { describe, expect, it } from 'vitest';

import type { ActionStreamState } from './action-state';
import {
  shouldShowPrimaryError,
  canRetryAction,
  createPendingActionState,
  createActionStreamState,
  getActionExcerpt,
  getActionStatusText,
  reduceActionStreamState
} from './action-state';

describe('createActionStreamState', () => {
  it('should create an empty idle state by default', () => {
    expect(createActionStreamState()).toEqual({
      status: 'idle',
      content: '',
      errorMessage: ''
    });
  });
});

describe('createPendingActionState', () => {
  it('should expose a pending state before the SSE response starts', () => {
    expect(createPendingActionState()).toEqual({
      status: 'starting',
      content: '',
      errorMessage: ''
    });
  });
});

describe('reduceActionStreamState', () => {
  it('should append delta content while keeping streaming status', () => {
    const nextState = reduceActionStreamState(createActionStreamState(), {
      event: 'delta',
      content: '你好'
    });

    expect(nextState).toEqual({
      status: 'streaming',
      content: '你好',
      errorMessage: ''
    });
  });

  it('should mark the state as finished on complete event', () => {
    const currentState: ActionStreamState = {
      status: 'streaming',
      content: '你好，世界',
      errorMessage: ''
    };

    expect(
      reduceActionStreamState(currentState, {
        event: 'complete',
        content: ''
      })
    ).toEqual({
      status: 'finished',
      content: '你好，世界',
      errorMessage: ''
    });
  });

  it('should keep the current content and expose error message on error event', () => {
    const currentState: ActionStreamState = {
      status: 'streaming',
      content: '部分结果',
      errorMessage: ''
    };

    expect(
      reduceActionStreamState(currentState, {
        event: 'error',
        content: '后端超时'
      })
    ).toEqual({
      status: 'error',
      content: '部分结果',
      errorMessage: '后端超时'
    });
  });
});

describe('getActionStatusText', () => {
  it('should expose localized status labels', () => {
    expect(getActionStatusText('idle')).toBe('等待触发');
    expect(getActionStatusText('starting')).toBe('连接中');
    expect(getActionStatusText('streaming')).toBe('处理中');
    expect(getActionStatusText('finished')).toBe('已完成');
    expect(getActionStatusText('error')).toBe('处理失败');
  });
});

describe('canRetryAction', () => {
  it('should allow retry when an action exists and the stream is not running', () => {
    expect(canRetryAction({ id: 'translate', selectedText: 'hello' }, 'finished')).toBe(true);
  });

  it('should block retry while the stream is still running', () => {
    expect(canRetryAction({ id: 'translate', selectedText: 'hello' }, 'streaming')).toBe(false);
  });
});

describe('getActionExcerpt', () => {
  it('should keep the original text when it is short enough', () => {
    expect(getActionExcerpt('short text', 20)).toBe('short text');
  });

  it('should clamp long text and append ellipsis', () => {
    expect(getActionExcerpt('abcdefghijklmnopqrstuvwxyz', 10)).toBe('abcdefghij…');
  });
});

describe('shouldShowPrimaryError', () => {
  it('should surface the error in the main panel when no content was produced', () => {
    expect(
      shouldShowPrimaryError({
        status: 'error',
        content: '',
        errorMessage: '模型鉴权失败'
      })
    ).toBe(true);
  });

  it('should keep the error as a secondary message when partial content already exists', () => {
    expect(
      shouldShowPrimaryError({
        status: 'error',
        content: '部分结果',
        errorMessage: '输出被中断'
      })
    ).toBe(false);
  });
});
