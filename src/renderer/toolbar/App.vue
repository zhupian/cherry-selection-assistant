<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';

import {
  buildActionExecutionPayload,
  buildCustomActionPayload,
  measureToolbarWindowSize,
  resolveToolbarActions,
  type SelectionActionId,
  type SelectionSnapshot
} from '../../shared/selection';
import { DEFAULT_SELECTION_SETTINGS, type SelectionSettings } from '../../shared/settings';

const selectedText = ref('');
const rootRef = ref<HTMLElement | null>(null);
const customPromptRef = ref<HTMLTextAreaElement | null>(null);
const customPrompt = ref('');
const isCustomEditorVisible = ref(false);
const settings = ref<SelectionSettings>(DEFAULT_SELECTION_SETTINGS);
const actions = computed(() => resolveToolbarActions(settings.value.enabledActionIds));
const normalActions = computed(() => actions.value.filter((action) => action.id !== 'custom'));
const hasCustomAction = computed(() => actions.value.some((action) => action.id === 'custom'));
const canSubmitCustomAction = computed(() => Boolean(buildCustomActionPayload(selectedText.value, settings.value.targetLanguage, customPrompt.value)));
let unsubscribeText: (() => void) | null = null;
let unsubscribeVisibility: (() => void) | null = null;
let unsubscribeSettings: (() => void) | null = null;

async function syncToolbarSize() {
  await nextTick();
  if (!rootRef.value) {
    return;
  }

  const measuredSize = measureToolbarWindowSize(rootRef.value.scrollWidth, rootRef.value.scrollHeight);
  await window.selectionAssistant.selection.determineToolbarSize(
    measuredSize.width,
    measuredSize.height
  );
}

function applySettings(nextSettings: SelectionSettings) {
  settings.value = nextSettings;
  if (!nextSettings.enabledActionIds.includes('custom')) {
    closeCustomEditor();
  }
}

async function handleAction(actionId: SelectionActionId) {
  if (!selectedText.value) {
    return;
  }

  if (actionId === 'custom') {
    await openCustomEditor();
    return;
  }

  await window.selectionAssistant.selection.processAction(
    buildActionExecutionPayload(actionId, selectedText.value, settings.value)
  );
}

async function openCustomEditor() {
  isCustomEditorVisible.value = true;
  await syncToolbarSize();
  await nextTick();
  customPromptRef.value?.focus();
}

function closeCustomEditor() {
  customPrompt.value = '';
  isCustomEditorVisible.value = false;
  void syncToolbarSize();
}

async function submitCustomAction() {
  const payload = buildCustomActionPayload(selectedText.value, settings.value.targetLanguage, customPrompt.value);
  if (!payload) {
    return;
  }

  await window.selectionAssistant.selection.processAction(payload);
  closeCustomEditor();
}

onMounted(() => {
  void window.selectionAssistant.selection.getSettings().then((nextSettings) => {
    applySettings(nextSettings);
    void syncToolbarSize();
  });

  unsubscribeText = window.selectionAssistant.selection.onTextSelected((payload: SelectionSnapshot) => {
    selectedText.value = payload.text;
    void syncToolbarSize();
  });

  unsubscribeVisibility = window.selectionAssistant.selection.onToolbarVisibilityChange((isVisible) => {
    if (!isVisible) {
      closeCustomEditor();
    }
    void syncToolbarSize();
  });
  unsubscribeSettings = window.selectionAssistant.selection.onSettingsChanged((nextSettings) => {
    applySettings(nextSettings);
    void syncToolbarSize();
  });

  void syncToolbarSize();
});

onUnmounted(() => {
  unsubscribeText?.();
  unsubscribeVisibility?.();
  unsubscribeSettings?.();
  unsubscribeText = null;
  unsubscribeVisibility = null;
  unsubscribeSettings = null;
});
</script>

<template>
  <div ref="rootRef" class="toolbar-shell">
    <div class="toolbar-main-row">
      <div class="toolbar-logo">CS</div>
      <button
        v-for="action in normalActions"
        :key="action.id"
        class="toolbar-action"
        type="button"
        @click="handleAction(action.id)"
      >
        {{ action.label }}
      </button>
      <button
        v-if="hasCustomAction"
        class="toolbar-action toolbar-action-custom"
        type="button"
        @click="handleAction('custom')"
      >
        自定义
      </button>
    </div>

    <div v-if="isCustomEditorVisible" class="custom-editor">
      <label class="custom-editor-label" for="custom-prompt-input">自定义提示词</label>
      <textarea
        id="custom-prompt-input"
        ref="customPromptRef"
        v-model="customPrompt"
        class="custom-editor-input"
        rows="3"
        placeholder="例如：提炼这段话的重点，并给出 3 条执行建议…"
        @keydown.esc.prevent="closeCustomEditor"
      />
      <div class="custom-editor-actions">
        <button class="toolbar-action toolbar-action-ghost" type="button" @click="closeCustomEditor">取消</button>
        <button class="toolbar-action toolbar-action-submit" type="button" :disabled="!canSubmitCustomAction" @click="submitCustomAction">
          发送
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
:global(html),
:global(body),
:global(#app) {
  margin: 0;
  overflow: hidden;
  background: transparent;
}

.toolbar-shell {
  display: inline-flex;
  flex-direction: column;
  align-items: stretch;
  width: max-content;
  max-width: none;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid rgba(61, 47, 34, 0.16);
  border-radius: 18px;
  background:
    linear-gradient(135deg, rgba(255, 250, 240, 0.98), rgba(245, 236, 221, 0.99));
  box-shadow: 0 14px 34px rgba(84, 55, 18, 0.18);
  overflow: hidden;
}

.toolbar-main-row {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 8px;
}

.toolbar-logo {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: #2f6b54;
  color: #fff8ef;
  font-size: 12px;
  font-weight: 700;
}

.toolbar-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  min-height: 40px;
  min-width: 56px;
  border: 0;
  border-radius: 12px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.72);
  color: #312519;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  touch-action: manipulation;
}

.toolbar-action:hover {
  background: #ffffff;
}

.toolbar-action:focus-visible,
.custom-editor-input:focus-visible {
  outline: 3px solid rgba(47, 107, 84, 0.28);
  outline-offset: 2px;
}

.toolbar-action-custom {
  background: rgba(47, 107, 84, 0.12);
  color: #244f3f;
}

.toolbar-action-submit:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.toolbar-action-ghost {
  background: rgba(116, 92, 63, 0.12);
}

.custom-editor {
  display: grid;
  gap: 8px;
  min-width: 360px;
}

.custom-editor-label {
  color: #5f4a34;
  font-size: 12px;
  font-weight: 700;
}

.custom-editor-input {
  width: 100%;
  resize: vertical;
  min-height: 76px;
  padding: 10px 12px;
  border: 1px solid rgba(61, 47, 34, 0.16);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.84);
  color: #312519;
  font-size: 13px;
  font-family: "Segoe UI", "PingFang SC", sans-serif;
}

.custom-editor-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
