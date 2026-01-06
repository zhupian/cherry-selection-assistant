import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

import { IPC_CHANNELS } from '../src/shared/ipc';
import type { ActionExecutionPayload, SelectionSnapshot } from '../src/shared/selection';
import type { SelectionSettings, SelectionSettingsInput } from '../src/shared/settings';

function subscribe<T>(channel: string, callback: (payload: T) => void) {
  const listener = (_event: IpcRendererEvent, payload: T) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.off(channel, listener);
}

contextBridge.exposeInMainWorld('selectionAssistant', {
  selection: {
    hideToolbar: () => ipcRenderer.invoke(IPC_CHANNELS.selectionToolbarHide),
    determineToolbarSize: (width: number, height: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.selectionToolbarDetermineSize, width, height),
    getBackendBaseUrl: () => ipcRenderer.invoke(IPC_CHANNELS.selectionGetBackendBaseUrl),
    getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.selectionGetSettings),
    saveSettings: (settings: SelectionSettingsInput) => ipcRenderer.invoke(IPC_CHANNELS.selectionSaveSettings, settings),
    writeToClipboard: (text: string) => ipcRenderer.invoke(IPC_CHANNELS.selectionWriteToClipboard, text),
    processAction: (payload: ActionExecutionPayload) => ipcRenderer.invoke(IPC_CHANNELS.selectionProcessAction, payload),
    notifyActionWindowReady: () => ipcRenderer.invoke(IPC_CHANNELS.selectionActionWindowReady),
    notifyActionPayloadReceived: (actionId: ActionExecutionPayload['id']) =>
      ipcRenderer.invoke(IPC_CHANNELS.selectionActionPayloadReceived, actionId),
    closeActionWindow: () => ipcRenderer.invoke(IPC_CHANNELS.selectionActionWindowClose),
    pinActionWindow: (isPinned: boolean) => ipcRenderer.invoke(IPC_CHANNELS.selectionActionWindowPin, isPinned),
    onTextSelected: (callback: (payload: SelectionSnapshot) => void) =>
      subscribe(IPC_CHANNELS.selectionTextSelected, callback),
    onToolbarVisibilityChange: (callback: (isVisible: boolean) => void) =>
      subscribe(IPC_CHANNELS.selectionToolbarVisibilityChange, callback),
    onSettingsChanged: (callback: (payload: SelectionSettings) => void) =>
      subscribe(IPC_CHANNELS.selectionSettingsChanged, callback),
    onActionData: (callback: (payload: ActionExecutionPayload) => void) =>
      subscribe(IPC_CHANNELS.selectionUpdateActionData, callback)
  }
});
