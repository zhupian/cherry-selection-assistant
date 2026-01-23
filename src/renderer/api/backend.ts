import type { ActionExecutionPayload, ActionStreamMessage } from '../../shared/selection';
import { buildBackendActionStreamUrl } from '../../shared/backend';

const ACTION_STREAM_TIMEOUT_MS = 30_000;

function parseEventBlock(block: string): ActionStreamMessage | null {
  const lines = block
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  const dataLine = lines.find((line) => line.startsWith('data:'));
  if (!dataLine) {
    return null;
  }

  return JSON.parse(dataLine.slice(5).trim()) as ActionStreamMessage;
}

export async function streamSelectionAction(
  payload: ActionExecutionPayload,
  backendBaseUrl: string,
  onEvent: (event: ActionStreamMessage) => void
): Promise<void> {
  const requestUrl = buildBackendActionStreamUrl(backendBaseUrl);
  console.info(`[action-stream] request start id=${payload.id} url=${requestUrl}`);
  let hasTerminalEvent = false;

  const response = await fetch(requestUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream'
    },
    signal: AbortSignal.timeout(ACTION_STREAM_TIMEOUT_MS),
    body: JSON.stringify({
      actionType: payload.id,
      selectedText: payload.selectedText,
      targetLanguage: payload.targetLanguage,
      customPrompt: payload.customPrompt ?? null,
      promptTemplate: payload.promptTemplate ?? null
    })
  });

  if (!response.ok || !response.body) {
    console.error(
      `[action-stream] request failed id=${payload.id} status=${response.status} body=${String(response.body !== null)}`
    );
    throw new Error(`后端请求失败: ${response.status}`);
  }

  console.info(`[action-stream] response open id=${payload.id} status=${response.status}`);

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true }).replace(/\r/g, '');

      let boundaryIndex = buffer.indexOf('\n\n');
      while (boundaryIndex >= 0) {
        const block = buffer.slice(0, boundaryIndex);
        buffer = buffer.slice(boundaryIndex + 2);
        const event = parseEventBlock(block);
        if (event) {
          console.info(`[action-stream] event id=${payload.id} type=${event.event} length=${event.content.length}`);
          if (event.event === 'error') {
            console.error(`[action-stream] error payload id=${payload.id} content=${event.content}`);
          }
          if (event.event === 'error' || event.event === 'complete') {
            // 业务层已经明确给出终态后，后续 reader 的传输异常不应覆盖真实结果。
            hasTerminalEvent = true;
          }
          onEvent(event);
        }
        boundaryIndex = buffer.indexOf('\n\n');
      }
    }
  } catch (error) {
    if (hasTerminalEvent) {
      console.warn(`[action-stream] ignored transport error after terminal event id=${payload.id}`, error);
      return;
    }

    if (error instanceof DOMException && error.name === 'TimeoutError') {
      console.error(`[action-stream] request timeout id=${payload.id} timeoutMs=${ACTION_STREAM_TIMEOUT_MS}`);
      throw new Error('后端响应超时，请检查模型配置或网络状态');
    }

    console.error(`[action-stream] stream error id=${payload.id}`, error);
    throw error;
  }

  console.info(`[action-stream] request complete id=${payload.id}`);
}



