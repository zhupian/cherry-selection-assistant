<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';

import { getToolbarAction, type SelectionActionId } from '../../shared/selection';
import {
  AVAILABLE_SELECTION_ACTION_IDS,
  DEFAULT_PROMPT_TEMPLATES,
  DEFAULT_SELECTION_SETTINGS,
  serializeSelectionSettingsInput,
  type PromptTemplateActionId,
  type SelectionPromptTemplates,
  type SelectionSettings
} from '../../shared/settings';

type SettingsSectionId = 'api' | 'selection' | 'actions';

interface SettingsSectionMeta {
  id: SettingsSectionId;
  label: string;
  description: string;
}

interface ActionConfigItem {
  id: SelectionActionId;
  label: string;
  description: string;
  supportsPromptTemplate: boolean;
}

const PROMPT_TEMPLATE_ACTION_IDS: PromptTemplateActionId[] = ['translate', 'explain', 'summary'];

const sectionOptions: SettingsSectionMeta[] = [
  { id: 'api', label: 'API', description: 'backend 与 DeepSeek' },
  { id: 'selection', label: '划词', description: '默认语言' },
  { id: 'actions', label: '动作', description: '开关与提示词' }
];

const actionDescriptions: Record<SelectionActionId, string> = {
  translate: '把选中文本翻译到默认目标语言。',
  explain: '解释含义、上下文和关键概念。',
  summary: '提炼核心内容并压缩信息。',
  custom: '手动输入提示词后再发送给模型。',
  search: '用默认浏览器搜索当前选中文本。',
  copy: '直接把当前选中文本复制到剪贴板。'
};

const activeSection = ref<SettingsSectionId>('api');
const backendBaseUrl = ref(DEFAULT_SELECTION_SETTINGS.backendBaseUrl);
const targetLanguage = ref(DEFAULT_SELECTION_SETTINGS.targetLanguage);
const enabledActionIds = ref<SelectionActionId[]>([...DEFAULT_SELECTION_SETTINGS.enabledActionIds]);
const deepseekApiKey = ref(DEFAULT_SELECTION_SETTINGS.deepseekApiKey);
const deepseekModelName = ref(DEFAULT_SELECTION_SETTINGS.deepseekModelName);
const deepseekTemperature = ref<number>(DEFAULT_SELECTION_SETTINGS.deepseekTemperature);
const promptTemplates = ref<SelectionPromptTemplates>({ ...DEFAULT_SELECTION_SETTINGS.promptTemplates });
const expandedPromptActionId = ref<PromptTemplateActionId | null>(null);
const saveState = ref<'idle' | 'saving' | 'success' | 'error'>('idle');
const saveMessage = ref('');

const actionConfigItems = computed<ActionConfigItem[]>(() =>
  AVAILABLE_SELECTION_ACTION_IDS.map((actionId) => ({
    id: actionId,
    label: getToolbarAction(actionId).label,
    description: actionDescriptions[actionId],
    supportsPromptTemplate: isPromptTemplateAction(actionId)
  }))
);

const enabledActionIdSet = computed(() => new Set(enabledActionIds.value));
const saveButtonLabel = computed(() => (saveState.value === 'saving' ? '保存中…' : '保存设置'));

function isPromptTemplateAction(actionId: SelectionActionId): actionId is PromptTemplateActionId {
  return PROMPT_TEMPLATE_ACTION_IDS.includes(actionId as PromptTemplateActionId);
}

function isActionEnabled(actionId: SelectionActionId): boolean {
  return enabledActionIdSet.value.has(actionId);
}

function applySettings(settings: SelectionSettings) {
  backendBaseUrl.value = settings.backendBaseUrl;
  targetLanguage.value = settings.targetLanguage;
  enabledActionIds.value = [...settings.enabledActionIds];
  deepseekApiKey.value = settings.deepseekApiKey;
  deepseekModelName.value = settings.deepseekModelName;
  deepseekTemperature.value = settings.deepseekTemperature;
  promptTemplates.value = { ...settings.promptTemplates };
}

function updatePromptTemplate(actionId: PromptTemplateActionId, value: string) {
  promptTemplates.value = {
    ...promptTemplates.value,
    [actionId]: value
  };
}

function restoreDefaultPrompt(actionId: PromptTemplateActionId) {
  updatePromptTemplate(actionId, DEFAULT_PROMPT_TEMPLATES[actionId]);
}

function togglePromptEditor(actionId: PromptTemplateActionId) {
  expandedPromptActionId.value = expandedPromptActionId.value === actionId ? null : actionId;
}

function handleTogglePromptEditor(actionId: SelectionActionId) {
  if (!isPromptTemplateAction(actionId)) {
    return;
  }

  togglePromptEditor(actionId);
}

function toggleAction(actionId: SelectionActionId) {
  const enabledIds = new Set(enabledActionIds.value);
  if (enabledIds.has(actionId)) {
    enabledIds.delete(actionId);
  } else {
    enabledIds.add(actionId);
  }

  enabledActionIds.value = AVAILABLE_SELECTION_ACTION_IDS.filter((id) => enabledIds.has(id));
}

function updateTemperature(value: string) {
  deepseekTemperature.value = value.trim() ? Number(value) : Number.NaN;
}

function handleTemperatureInput(event: Event) {
  const target = event.target as HTMLInputElement | null;
  updateTemperature(target?.value ?? '');
}

function getPromptTemplateValue(actionId: SelectionActionId): string {
  if (!isPromptTemplateAction(actionId)) {
    return '';
  }

  return promptTemplates.value[actionId];
}

function handlePromptTemplateInput(actionId: SelectionActionId, value: string) {
  if (!isPromptTemplateAction(actionId)) {
    return;
  }

  updatePromptTemplate(actionId, value);
}

function handlePromptTemplateInputEvent(actionId: SelectionActionId, event: Event) {
  const target = event.target as HTMLTextAreaElement | null;
  handlePromptTemplateInput(actionId, target?.value ?? '');
}

function handleRestoreDefaultPrompt(actionId: SelectionActionId) {
  if (!isPromptTemplateAction(actionId)) {
    return;
  }

  restoreDefaultPrompt(actionId);
}

async function loadSettings() {
  const settings = await window.selectionAssistant.selection.getSettings();
  applySettings(settings);
}

async function saveSettings() {
  saveState.value = 'saving';
  saveMessage.value = '';

  try {
    const settings = await window.selectionAssistant.selection.saveSettings(
      serializeSelectionSettingsInput({
      backendBaseUrl: backendBaseUrl.value,
      targetLanguage: targetLanguage.value,
      enabledActionIds: [...enabledActionIds.value],
      deepseekApiKey: deepseekApiKey.value,
      deepseekModelName: deepseekModelName.value,
      deepseekTemperature: deepseekTemperature.value,
      promptTemplates: { ...promptTemplates.value }
      })
    );

    applySettings(settings);
    saveState.value = 'success';
    saveMessage.value =
      settings.backendBaseUrl === DEFAULT_SELECTION_SETTINGS.backendBaseUrl
        ? '设置已保存，本地默认 backend 会自动重载新模型配置。'
        : '设置已保存，当前使用自定义 backend 地址。';
  } catch (error) {
    saveState.value = 'error';
    saveMessage.value = error instanceof Error ? error.message : '保存失败';
  }
}

let unsubscribeSettingsChanged: (() => void) | null = null;

onMounted(() => {
  void loadSettings();
  unsubscribeSettingsChanged = window.selectionAssistant.selection.onSettingsChanged((settings) => {
    applySettings(settings);
  });
});

onUnmounted(() => {
  unsubscribeSettingsChanged?.();
  unsubscribeSettingsChanged = null;
});
</script>

<template>
  <main class="settings-page">
    <div class="settings-shell">
      <header class="settings-header">
        <div class="settings-header-copy">
          <p class="settings-kicker">Cherry Selection Assistant</p>
          <h1>设置</h1>
          <p class="settings-summary">
            这里只保留当前真正会生效的配置：backend、DeepSeek、默认目标语言、动作开关和内置提示词模板。
          </p>
        </div>

        <div class="settings-header-actions">
          <p
            v-if="saveMessage"
            class="save-status"
            :class="{ 'is-success': saveState === 'success', 'is-error': saveState === 'error' }"
            aria-live="polite"
          >
            {{ saveMessage }}
          </p>
          <button class="primary-button" type="button" :disabled="saveState === 'saving'" @click="saveSettings">
            {{ saveButtonLabel }}
          </button>
        </div>
      </header>

      <div class="settings-layout">
        <aside class="settings-sidebar" aria-label="设置分区">
          <button
            v-for="section in sectionOptions"
            :key="section.id"
            class="settings-nav-button"
            :class="{ active: activeSection === section.id }"
            type="button"
            @click="activeSection = section.id"
          >
            <span class="settings-nav-label">{{ section.label }}</span>
            <span class="settings-nav-desc">{{ section.description }}</span>
          </button>
        </aside>

        <section class="settings-content">
          <div v-if="activeSection === 'api'" class="settings-stack">
            <section class="setting-section">
              <h2>连接设置</h2>
              <div class="setting-section-body form-grid">
                <label class="field">
                  <span>Backend 地址</span>
                  <input
                    v-model="backendBaseUrl"
                    name="backendBaseUrl"
                    autocomplete="off"
                    type="text"
                    placeholder="例如：http://127.0.0.1:8080…"
                  />
                </label>
              </div>
            </section>

            <section class="setting-section">
              <h2>DeepSeek</h2>
              <div class="setting-section-body form-grid">
                <label class="field">
                  <span>API Key</span>
                  <input
                    v-model="deepseekApiKey"
                    name="deepseekApiKey"
                    autocomplete="off"
                    type="password"
                    placeholder="例如：sk-xxxx…"
                  />
                </label>

                <label class="field">
                  <span>模型名称</span>
                  <input
                    v-model="deepseekModelName"
                    name="deepseekModelName"
                    autocomplete="off"
                    spellcheck="false"
                    type="text"
                    placeholder="例如：deepseek-v4-flash / deepseek-v4-pro…"
                  />
                </label>

                <label class="field">
                  <span>Temperature</span>
                  <input
                    name="deepseekTemperature"
                    autocomplete="off"
                    :value="Number.isFinite(deepseekTemperature) ? deepseekTemperature : ''"
                    type="number"
                    min="0"
                    max="2"
                    step="0.1"
                    @input="handleTemperatureInput"
                  />
                </label>
              </div>
            </section>
          </div>

          <div v-else-if="activeSection === 'selection'" class="settings-stack">
            <section class="setting-section">
              <h2>默认行为</h2>
              <div class="setting-section-body">
                <div class="setting-row">
                  <div class="setting-info">
                    <span class="setting-title">默认目标语言</span>
                    <span class="setting-desc">翻译动作默认会把内容转到这里。</span>
                  </div>
                  <div class="setting-control">
                    <input
                      v-model="targetLanguage"
                      name="targetLanguage"
                      autocomplete="off"
                      spellcheck="false"
                      type="text"
                      placeholder="例如：zh-CN / en / ja…"
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div v-else class="settings-stack">
            <section class="setting-section">
              <h2>动作配置</h2>
              <div class="setting-section-body action-list">
                <article v-for="action in actionConfigItems" :key="action.id" class="action-config-item">
                  <div class="action-config-row">
                    <div class="action-name">
                      <strong>{{ action.label }}</strong>
                      <span>{{ action.description }}</span>
                    </div>

                    <button
                      v-if="action.supportsPromptTemplate"
                      class="prompt-edit-button"
                      type="button"
                      @click="handleTogglePromptEditor(action.id)"
                    >
                      {{ expandedPromptActionId === action.id ? '收起提示词' : '编辑提示词' }}
                    </button>
                    <span v-else class="action-row-spacer" />

                    <button
                      class="toggle"
                      :class="{ checked: isActionEnabled(action.id) }"
                      :aria-checked="isActionEnabled(action.id)"
                      :aria-label="`${action.label} 开关`"
                      role="switch"
                      type="button"
                      @click="toggleAction(action.id)"
                    >
                      <span />
                    </button>
                  </div>

                  <div
                    v-if="action.supportsPromptTemplate && expandedPromptActionId === action.id"
                    class="prompt-template-editor"
                  >
                    <p class="prompt-template-hint">
                      可用变量：<code>&#123;&#123;text&#125;&#125;</code>、
                      <code>&#123;&#123;language&#125;&#125;</code>。
                    </p>
                    <textarea
                      :value="getPromptTemplateValue(action.id)"
                      placeholder="请输入提示词模板"
                      @input="handlePromptTemplateInputEvent(action.id, $event)"
                    />
                    <div class="prompt-template-actions">
                      <button type="button" @click="handleRestoreDefaultPrompt(action.id)">恢复默认</button>
                    </div>
                  </div>
                </article>
              </div>
            </section>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>

<style scoped>
.settings-page {
  min-height: 100vh;
  padding: 20px;
  color: #1f1f1d;
  background:
    radial-gradient(circle at top left, rgba(17, 17, 15, 0.04), transparent 26%),
    linear-gradient(180deg, #f3f3f2, #efefed);
  font-family:
    "Segoe UI",
    "PingFang SC",
    "Microsoft YaHei",
    sans-serif;
}

.settings-shell {
  display: grid;
  gap: 18px;
  max-width: 1040px;
  margin: 0 auto;
}

.settings-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  padding: 22px 24px;
  border: 1px solid rgba(24, 24, 22, 0.06);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 12px 32px rgba(17, 17, 15, 0.08);
}

.settings-header-copy h1 {
  margin: 6px 0 0;
  font-size: 32px;
  line-height: 1.1;
}

.settings-kicker {
  margin: 0;
  color: #6e6e69;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.settings-summary {
  max-width: 620px;
  margin: 12px 0 0;
  color: #666661;
  font-size: 14px;
  line-height: 1.6;
}

.settings-header-actions {
  display: grid;
  justify-items: end;
  gap: 10px;
  min-width: 240px;
}

.save-status {
  margin: 0;
  color: #6e6e69;
  font-size: 12px;
  line-height: 1.4;
  text-align: right;
}

.save-status.is-success {
  color: #0f8f70;
}

.save-status.is-error {
  color: #c2352b;
}

.primary-button {
  min-width: 132px;
  min-height: 40px;
  border: 0;
  border-radius: 12px;
  background: #1f1f1d;
  color: #ffffff;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
}

.primary-button:disabled {
  opacity: 0.56;
  cursor: wait;
}

.settings-layout {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.settings-sidebar {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px solid rgba(24, 24, 22, 0.06);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.82);
  box-shadow: 0 12px 32px rgba(17, 17, 15, 0.06);
}

.settings-nav-button {
  display: grid;
  gap: 4px;
  width: 100%;
  padding: 14px 16px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.settings-nav-button:hover {
  background: rgba(24, 24, 22, 0.045);
}

.settings-nav-button.active {
  background: #1f1f1d;
  color: #ffffff;
}

.settings-nav-label {
  font-size: 14px;
  font-weight: 700;
}

.settings-nav-desc {
  color: inherit;
  opacity: 0.72;
  font-size: 12px;
  line-height: 1.4;
}

.settings-content {
  min-width: 0;
}

.settings-stack {
  display: grid;
  gap: 16px;
}

.setting-section {
  display: grid;
  gap: 8px;
}

.setting-section h2 {
  margin: 0;
  color: #6e6e69;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.setting-section-body {
  overflow: hidden;
  border: 1px solid rgba(24, 24, 22, 0.06);
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.88);
  box-shadow: 0 12px 32px rgba(17, 17, 15, 0.08);
}

.form-grid {
  display: grid;
  gap: 14px;
  padding: 18px;
}

.field {
  display: grid;
  gap: 8px;
}

.field span {
  color: #555552;
  font-size: 13px;
  font-weight: 600;
}

.field input,
.setting-control input,
.prompt-template-editor textarea {
  width: 100%;
  border: 1px solid rgba(24, 24, 22, 0.08);
  border-radius: 12px;
  background: #f7f7f6;
  color: #1f1f1d;
}

.field input,
.setting-control input {
  min-height: 40px;
  padding: 0 12px;
}

.field input:focus-visible,
.setting-control input:focus-visible,
.prompt-template-editor textarea:focus-visible,
.settings-nav-button:focus-visible,
.primary-button:focus-visible,
.prompt-edit-button:focus-visible,
.toggle:focus-visible,
.prompt-template-actions button:focus-visible {
  outline: 3px solid rgba(16, 163, 127, 0.26);
  outline-offset: 1px;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 72px;
  padding: 16px 18px;
}

.setting-info {
  min-width: 0;
  flex: 1;
}

.setting-title {
  display: block;
  color: #1f1f1d;
  font-size: 14px;
  font-weight: 700;
}

.setting-desc {
  display: block;
  margin-top: 6px;
  color: #6e6e69;
  font-size: 12px;
  line-height: 1.5;
}

.setting-control {
  width: min(260px, 42%);
}

.action-list {
  display: grid;
}

.action-config-item + .action-config-item {
  border-top: 1px solid rgba(24, 24, 22, 0.06);
}

.action-config-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) max-content 44px;
  align-items: center;
  gap: 12px;
  min-height: 78px;
  padding: 16px 18px;
}

.action-name {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.action-name strong {
  color: #1f1f1d;
  font-size: 14px;
  font-weight: 700;
}

.action-name span {
  color: #6e6e69;
  font-size: 12px;
  line-height: 1.5;
}

.prompt-edit-button,
.prompt-template-actions button {
  min-height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 10px;
  background: rgba(24, 24, 22, 0.05);
  color: #4f4f4a;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.prompt-edit-button:hover,
.prompt-template-actions button:hover {
  background: rgba(24, 24, 22, 0.08);
}

.action-row-spacer {
  width: 84px;
}

.toggle {
  width: 40px;
  min-width: 40px;
  height: 24px;
  min-height: 24px;
  padding: 2px;
  border: 1px solid rgba(24, 24, 22, 0.1);
  border-radius: 999px;
  background: rgba(24, 24, 22, 0.06);
  cursor: pointer;
}

.toggle span {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #6e6e69;
  transition:
    transform 140ms ease,
    background 140ms ease;
}

.toggle.checked {
  border-color: rgba(15, 143, 112, 0.3);
  background: rgba(15, 143, 112, 0.16);
}

.toggle.checked span {
  transform: translateX(16px);
  background: #0f8f70;
}

.prompt-template-editor {
  display: grid;
  gap: 10px;
  padding: 0 18px 18px;
}

.prompt-template-hint {
  margin: 0;
  color: #6e6e69;
  font-size: 12px;
  line-height: 1.5;
}

.prompt-template-editor textarea {
  min-height: 156px;
  padding: 12px;
  resize: vertical;
  font-size: 13px;
  line-height: 1.55;
  font-family:
    "Cascadia Mono",
    "SF Mono",
    Consolas,
    monospace;
}

.prompt-template-actions {
  display: flex;
  justify-content: flex-end;
}

@media (max-width: 920px) {
  .settings-page {
    padding: 14px;
  }

  .settings-header {
    grid-template-columns: 1fr;
    display: grid;
  }

  .settings-header-actions {
    justify-items: start;
    min-width: 0;
  }

  .save-status {
    text-align: left;
  }

  .settings-layout {
    grid-template-columns: 1fr;
  }

  .settings-sidebar {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .settings-sidebar {
    grid-template-columns: 1fr;
  }

  .setting-row {
    flex-direction: column;
    align-items: stretch;
  }

  .setting-control {
    width: 100%;
  }

  .action-config-row {
    grid-template-columns: 1fr;
    justify-items: start;
  }

  .action-row-spacer {
    display: none;
  }

  .toggle {
    justify-self: end;
  }

  .prompt-template-editor {
    padding-top: 6px;
  }
}
</style>
