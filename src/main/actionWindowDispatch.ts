import type { ActionExecutionPayload } from '../shared/selection';

export interface ActionWindowDispatchState {
  isReady: boolean;
  pendingPayload: ActionExecutionPayload | null;
}

export interface ActionWindowDispatchResult {
  nextState: ActionWindowDispatchState;
  payloadToDispatch: ActionExecutionPayload | null;
}

export function createActionWindowDispatchState(): ActionWindowDispatchState {
  return {
    isReady: false,
    pendingPayload: null
  };
}

export function queueActionPayload(
  state: ActionWindowDispatchState,
  payload: ActionExecutionPayload
): ActionWindowDispatchResult {
  if (state.isReady) {
    return {
      nextState: {
        isReady: true,
        pendingPayload: null
      },
      payloadToDispatch: payload
    };
  }

  return {
    nextState: {
      isReady: false,
      pendingPayload: payload
    },
    payloadToDispatch: null
  };
}

export function markActionWindowReady(state: ActionWindowDispatchState): ActionWindowDispatchResult {
  return {
    nextState: {
      isReady: true,
      pendingPayload: null
    },
    payloadToDispatch: state.pendingPayload
  };
}

export function resetActionWindowReady(state: ActionWindowDispatchState): ActionWindowDispatchState {
  return {
    isReady: false,
    pendingPayload: state.pendingPayload
  };
}



