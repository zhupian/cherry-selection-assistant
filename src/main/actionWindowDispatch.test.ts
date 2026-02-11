import { describe, expect, it } from 'vitest';

import type { ActionExecutionPayload } from '../shared/selection';
import {
  createActionWindowDispatchState,
  markActionWindowReady,
  queueActionPayload,
  resetActionWindowReady
} from './actionWindowDispatch';

const samplePayload: ActionExecutionPayload = {
  id: 'translate',
  selectedText: 'hello',
  targetLanguage: 'zh-CN'
};

describe('queueActionPayload', () => {
  it('should queue the payload when the action window is not ready yet', () => {
    const result = queueActionPayload(createActionWindowDispatchState(), samplePayload);

    expect(result.nextState).toEqual({
      isReady: false,
      pendingPayload: samplePayload
    });
    expect(result.payloadToDispatch).toBeNull();
  });

  it('should dispatch immediately when the action window is already ready', () => {
    const readyState = markActionWindowReady(createActionWindowDispatchState()).nextState;
    const result = queueActionPayload(readyState, samplePayload);

    expect(result.nextState).toEqual({
      isReady: true,
      pendingPayload: null
    });
    expect(result.payloadToDispatch).toEqual(samplePayload);
  });
});

describe('markActionWindowReady', () => {
  it('should flush the pending payload once the renderer reports ready', () => {
    const queuedState = queueActionPayload(createActionWindowDispatchState(), samplePayload).nextState;
    const result = markActionWindowReady(queuedState);

    expect(result.nextState).toEqual({
      isReady: true,
      pendingPayload: null
    });
    expect(result.payloadToDispatch).toEqual(samplePayload);
  });
});

describe('resetActionWindowReady', () => {
  it('should clear the ready flag when the window is recreated', () => {
    expect(
      resetActionWindowReady({
        isReady: true,
        pendingPayload: samplePayload
      })
    ).toEqual({
      isReady: false,
      pendingPayload: samplePayload
    });
  });
});
