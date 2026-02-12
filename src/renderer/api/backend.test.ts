import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ActionExecutionPayload, ActionStreamMessage } from '../../shared/selection';
import { streamSelectionAction } from './backend';

const TEST_ACTION_PAYLOAD: ActionExecutionPayload = {
  id: 'translate',
  selectedText: 'Hello world',
  targetLanguage: 'zh-CN'
};

describe('streamSelectionAction', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('should keep the SSE error event when the stream later ends with a network error', async () => {
    const events: ActionStreamMessage[] = [];
    const networkError = new TypeError('network error');
    const encoder = new TextEncoder();
    let readCount = 0;

    const response = new Response(
      new ReadableStream<Uint8Array>({
        pull(controller) {
          if (readCount === 0) {
            controller.enqueue(encoder.encode('data: {"event":"error","content":"模型鉴权失败"}\n\n'));
            readCount += 1;
            return;
          }

          throw networkError;
        }
      }),
      {
        status: 200
      }
    );

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(response) as typeof fetch
    );

    await expect(
      streamSelectionAction(TEST_ACTION_PAYLOAD, 'http://127.0.0.1:8080', (event) => {
        events.push(event);
      })
    ).resolves.toBeUndefined();

    expect(events).toEqual([
      {
        event: 'error',
        content: '模型鉴权失败'
      }
    ]);
  });
});
