export const IPC_CHANNELS = {
  selectionTextSelected: 'selection:text-selected',
  selectionToolbarHide: 'selection:toolbar-hide',
  selectionToolbarVisibilityChange: 'selection:toolbar-visibility-change',
  selectionToolbarDetermineSize: 'selection:toolbar-determine-size',
  selectionGetBackendBaseUrl: 'selection:get-backend-base-url',
  selectionGetSettings: 'selection:get-settings',
  selectionSaveSettings: 'selection:save-settings',
  selectionSettingsChanged: 'selection:settings-changed',
  selectionWriteToClipboard: 'selection:write-to-clipboard',
  selectionProcessAction: 'selection:process-action',
  selectionUpdateActionData: 'selection:update-action-data',
  selectionActionWindowReady: 'selection:action-window-ready',
  selectionActionPayloadReceived: 'selection:action-payload-received',
  selectionActionWindowClose: 'selection:action-window-close',
  selectionActionWindowPin: 'selection:action-window-pin'
} as const;
