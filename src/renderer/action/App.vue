<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import { streamSelectionAction } from '../api/backend';
import { DEFAULT_BACKEND_BASE_URL } from '../../shared/backend';
import {
  buildFollowUpActionPayload,
  getToolbarAction,
  isBackendAction,
  type ActionExecutionPayload
} from '../../shared/selection';
import { type SelectionSettings } from '../../shared/settings';
import {
  canCopyActionContent,
  canRetryAction,
  createPendingActionState,
  createActionStreamState,
  getActionExcerpt,
  getActionStatusText,
  reduceActionStreamState,
  shouldShowPrimaryError
} from '../../shared/action-state';

const action = ref<ActionExecutionPayload | null>(null);
const streamState = ref(createActionStreamState());
const isPinned = ref(false);
const backendBaseUrl = ref(DEFAULT_BACKEND_BASE_URL);
const deepseekApiKey = ref('');
const followUpPrompt = ref('');
const isFollowUpVisible = ref(false);
let activeRunId = 0;

const content = computed(() => streamState.value.content);
const errorMessage = computed(() => streamState.value.errorMessage);
const isStreaming = computed(() => streamState.value.status === 'streaming');
const showPrimaryError = computed(() => shouldShowPrimaryError(streamState.value));
const secondaryErrorMessage = computed(() => (showPrimaryError.value ? '' : errorMessage.value));
const statusText = computed(() => getActionStatusText(streamState.value.status));
const selectedTextExcerpt = computed(() =>
  action.value ? getActionExcerpt(action.value.selectedText) : '等待新的划词动作'
);
const canRetryCurrentAction = computed(() => canRetryAction(action.value, streamState.value.status));
const canCopyCurrentResult = computed(() => canCopyActionContent(streamState.value.content));
const canSubmitFollowUp = computed(
  () => Boolean(action.value) && Boolean(buildFollowUpActionPayload(action.value, followUpPrompt.value)) && !isStreaming.value
);
const emptyStateText = computed(() =>
  isStreaming.value ? '模型正在返回内容…' : action.value ? '当前动作还没有结果。' : '等待动作触发...'
);

function applySettings(settings: SelectionSettings) {
  backendBaseUrl.value = settings.backendBaseUrl;
  deepseekApiKey.value = settings.deepseekApiKey;
}

const title = computed(() => {
  if (!action.value) {
    return '结果窗口';
  }
  return getToolbarAction(action.value.id).label;
});

async function closeWindow() {
  isFollowUpVisible.value = false;
  await window.selectionAssistant.selection.closeActionWindow();
}

async function runAction(payload: ActionExecutionPayload) {
  const runId = ++activeRunId;
  console.info(`[action-window] run start id=${payload.id} runId=${runId}`);
  action.value = payload;
  followUpPrompt.value = '';
  isFollowUpVisible.value = false;
  streamState.value = isBackendAction(payload.id) ? createPendingActionState() : createActionStreamState();
  await nextTick();

  if (!isBackendAction(payload.id)) {
    streamState.value = {
      status: 'finished',
      content: '当前动作无需调用后端。',
      errorMessage: ''
    };
    return;
  }

  // 检查是否配置了 AI API 密钥
  if (!deepseekApiKey.value) {
    streamState.value = {
      status: 'error',
      content: '',
      errorMessage: '请先在设置中配置 DeepSeek API 密钥。打开主窗口 → 设置 → 填入 API Key。'
    };
    return;
  }

  try {
    await streamSelectionAction(payload, backendBaseUrl.value, (event) => {
      if (runId !== activeRunId) {
        console.warn(`[action-window] ignored stale event runId=${runId} activeRunId=${activeRunId}`);
        return;
      }

      console.info(`[action-window] event runId=${runId} type=${event.event} length=${event.content.length}`);
      streamState.value = reduceActionStreamState(streamState.value, event);
    });

    if (runId === activeRunId && streamState.value.status === 'streaming') {
      streamState.value = {
        ...streamState.value,
        status: 'finished'
      };
    }

    // 诊断：流完成后检查 DOM 和状态
    await nextTick();
    const resultPanel = document.querySelector('.result-panel');
    const resultEmpty = document.querySelector('.result-empty');
    console.info(
      `[action-window] stream finished: status=${streamState.value.status} contentLen=${streamState.value.content.length} resultPanel=${String(!!resultPanel)} resultEmpty=${String(!!resultEmpty)} panelText=${resultPanel?.textContent?.substring(0, 50) ?? 'null'}`
    );
  } catch (error) {
    console.error(`[action-window] run failed id=${payload.id} runId=${runId}`, error);
    if (runId !== activeRunId) {
      return;
    }

    streamState.value = {
      ...streamState.value,
      status: 'error',
      errorMessage: error instanceof Error ? error.message : '未知错误'
    };
  }
}

async function togglePin() {
  isPinned.value = !isPinned.value;
  await window.selectionAssistant.selection.pinActionWindow(isPinned.value);
}

async function retryCurrentAction() {
  if (!action.value || !canRetryCurrentAction.value) {
    return;
  }

  await runAction({ ...action.value });
}

async function copyCurrentResult() {
  if (!canCopyCurrentResult.value) {
    return;
  }

  await window.selectionAssistant.selection.writeToClipboard(streamState.value.content);
}

async function submitFollowUp() {
  if (!action.value) {
    return;
  }

  const payload = buildFollowUpActionPayload(action.value, followUpPrompt.value);
  if (!payload) {
    return;
  }

  await runAction(payload);
}

let unsubscribeSettings: (() => void) | null = null;
let unsubscribeActionData: (() => void) | null = null;

onMounted(() => {
  console.info('[action-window] mounted');
  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);

  // 诊断日志：监控 streamState 的每次变更
  watch(
    () => ({ status: streamState.value.status, contentLen: streamState.value.content.length }),
    (next) => {
      console.info(`[action-window] streamState changed: status=${next.status} contentLen=${next.contentLen}`);
    }
  );

  void window.selectionAssistant.selection.getSettings().then((settings) => {
    applySettings(settings);
  });

  unsubscribeSettings = window.selectionAssistant.selection.onSettingsChanged((settings) => {
    applySettings(settings);
  });
  unsubscribeActionData = window.selectionAssistant.selection.onActionData((payload) => {
    console.info(`[action-window] received action payload id=${payload.id}`);
    void window.selectionAssistant.selection.notifyActionPayloadReceived(payload.id);
    void runAction(payload);
  });
  void window.selectionAssistant.selection.notifyActionWindowReady().then(() => {
    console.info('[action-window] ready notification sent');
  });
});

onUnmounted(() => {
  window.removeEventListener('error', handleWindowError);
  window.removeEventListener('unhandledrejection', handleUnhandledRejection);
  unsubscribeSettings?.();
  unsubscribeActionData?.();
  unsubscribeSettings = null;
  unsubscribeActionData = null;
});

function handleWindowError(event: ErrorEvent) {
  console.error('[action-window] window error', event.error ?? event.message);
}

function handleUnhandledRejection(event: PromiseRejectionEvent) {
  console.error('[action-window] unhandled rejection', event.reason);
}
</script>

<template>
  <div class="action-window">
    <header class="titlebar">
      <div class="title-copy">
        <span class="title-badge">{{ title }}</span>
        <strong>{{ selectedTextExcerpt }}</strong>
      </div>
      <div class="title-actions">
        <button class="icon-button" type="button" @click="togglePin">{{ isPinned ? '取消置顶' : '置顶' }}</button>
        <button class="icon-button" type="button" @click="closeWindow">
          关闭
        </button>
      </div>
    </header>

    <main class="content">
      <section class="source-card">
        <p class="card-label">原文</p>
        <p class="source-text">{{ action?.selectedText ?? '等待新的划词内容' }}</p>
      </section>

      <section class="result-card">
        <div class="result-meta">
          <span class="card-label">结果</span>
          <span class="status-chip" :class="`is-${streamState.status}`">{{ statusText }}</span>
        </div>

        <div v-if="content" class="result-panel" aria-live="polite">{{ content }}</div>
        <div v-else-if="showPrimaryError" class="result-panel is-error" aria-live="polite">{{ errorMessage }}</div>
        <div v-else class="result-empty" :class="{ 'is-streaming': isStreaming }" aria-live="polite">
          {{ emptyStateText }}
        </div>

        <p v-if="secondaryErrorMessage" class="error-text">{{ secondaryErrorMessage }}</p>
      </section>
    </main>

    <div v-if="isFollowUpVisible" class="follow-up-panel">
      <label class="follow-up-label" for="follow-up-prompt-input">继续追问</label>
      <textarea
        id="follow-up-prompt-input"
        v-model="followUpPrompt"
        class="follow-up-input"
        rows="3"
        placeholder="例如：结合原文，再给我 3 个更简洁的版本…"
        @keydown.esc.prevent="isFollowUpVisible = false"
      />
      <div class="follow-up-actions">
        <button type="button" @click="isFollowUpVisible = false">取消</button>
        <button type="button" :disabled="!canSubmitFollowUp" @click="submitFollowUp">发送</button>
      </div>
    </div>

    <footer class="footer">
      <button type="button" @click="closeWindow">关闭</button>
      <button type="button" :disabled="!canRetryCurrentAction" @click="retryCurrentAction">重试</button>
      <button type="button" :disabled="!action || isStreaming" @click="isFollowUpVisible = !isFollowUpVisible">追问</button>
      <button type="button" :disabled="!canCopyCurrentResult" @click="copyCurrentResult">复制结果</button>
    </footer>
  </div>
</template>

<style scoped>
:global(html),
:global(body),
:global(#app) {
  margin: 0;
  height: 100%;
  overflow: hidden;
  background: #f3f3f2;
}

.action-window {
  min-height: 100vh;
  display: grid;
  grid-template-rows: 56px minmax(0, 1fr) 54px;
  background: #f3f3f2;
  color: #1f1f1d;
  font-family:
    "Segoe UI",
    "PingFang SC",
    "Microsoft YaHei",
    sans-serif;
}

.titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 16px;
  border-bottom: 1px solid rgba(24, 24, 22, 0.06);
  background: rgba(255, 255, 255, 0.84);
}

.title-copy {
  min-width: 0;
  display: grid;
  gap: 4px;
}

.title-copy strong {
  overflow: hidden;
  color: #1f1f1d;
  font-size: 13px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.title-badge {
  color: #6e6e69;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.title-actions {
  display: flex;
  gap: 8px;
}

.icon-button,
.footer button {
  min-height: 32px;
  padding: 0 12px;
  border: 0;
  border-radius: 10px;
  background: rgba(24, 24, 22, 0.06);
  color: #4f4f4a;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
}

.icon-button:hover,
.footer button:hover {
  background: rgba(24, 24, 22, 0.1);
}

.icon-button:focus-visible,
.footer button:focus-visible,
.follow-up-input:focus-visible,
.follow-up-actions button:focus-visible {
  outline: 3px solid rgba(15, 143, 112, 0.26);
  outline-offset: 2px;
}

.icon-button:disabled,
.footer button:disabled {
  opacity: 0.46;
  cursor: default;
}

.content {
  min-height: 0;
  overflow: auto;
  display: grid;
  align-content: start;
  gap: 14px;
  padding: 16px;
}

.source-card,
.result-card {
  border: 1px solid rgba(24, 24, 22, 0.06);
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 12px 32px rgba(17, 17, 15, 0.06);
}

.source-card {
  padding: 14px 16px;
}

.card-label {
  margin: 0;
  color: #6e6e69;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.source-text {
  margin: 10px 0 0;
  color: #2b2b28;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}

.result-card {
  padding: 16px;
}

.result-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  min-height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(24, 24, 22, 0.06);
  color: #6e6e69;
  font-size: 12px;
  font-weight: 600;
}

.status-chip.is-streaming {
  background: rgba(15, 143, 112, 0.14);
  color: #0f8f70;
}

.status-chip.is-finished {
  background: rgba(24, 24, 22, 0.08);
  color: #1f1f1d;
}

.status-chip.is-error {
  background: rgba(194, 53, 43, 0.14);
  color: #c2352b;
}

.result-panel {
  min-height: 260px;
  padding: 14px 16px;
  white-space: pre-wrap;
  word-break: break-word;
  border-radius: 14px;
  background: #f7f7f6;
  color: #1f1f1d;
  font-size: 13.5px;
  line-height: 1.7;
}

.result-panel.is-error {
  display: grid;
  align-content: center;
  background: #fff4f2;
  color: #c2352b;
}

.result-empty {
  display: grid;
  place-items: center;
  min-height: 260px;
  border-radius: 14px;
  background: #f7f7f6;
  color: #8d8d86;
  font-size: 13px;
  text-align: center;
}

.result-empty.is-streaming {
  color: transparent;
  background-image: linear-gradient(90deg, #8d8d86 0%, #1f1f1d 50%, #8d8d86 100%);
  background-size: 220% 100%;
  background-position: 100% 50%;
  -webkit-background-clip: text;
  background-clip: text;
  animation: thinking-shimmer 1.8s linear infinite;
}

.error-text {
  margin-top: 12px;
  color: #c2352b;
  font-size: 12px;
  line-height: 1.5;
}

.footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 16px;
  border-top: 1px solid rgba(24, 24, 22, 0.06);
  background: rgba(255, 255, 255, 0.84);
}

.follow-up-panel {
  display: grid;
  gap: 10px;
  padding: 14px 16px;
  border-top: 1px solid rgba(24, 24, 22, 0.06);
  background: rgba(255, 255, 255, 0.92);
}

.follow-up-label {
  color: #6e6e69;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.follow-up-input {
  width: 100%;
  min-height: 88px;
  padding: 12px;
  border: 1px solid rgba(24, 24, 22, 0.08);
  border-radius: 12px;
  resize: vertical;
  background: #f7f7f6;
  color: #1f1f1d;
  font-size: 13px;
  line-height: 1.6;
  font-family:
    "Segoe UI",
    "PingFang SC",
    "Microsoft YaHei",
    sans-serif;
}

.follow-up-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@keyframes thinking-shimmer {
  0% {
    background-position: 100% 50%;
  }

  100% {
    background-position: -100% 50%;
  }
}
</style>
