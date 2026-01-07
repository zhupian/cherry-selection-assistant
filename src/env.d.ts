declare module '*.vue' {
  import type { DefineComponent } from 'vue';

  const component: DefineComponent<Record<string, never>, Record<string, never>, any>;
  export default component;
}

import type { ActionExecutionPayload, SelectionSnapshot } from './shared/selection';
import type { SelectionSettings, SelectionSettingsInput } from './shared/settings';

declare global {
  interface Window {
    selectionAssistant: {
      selection: {
        hideToolbar: () => Promise<void>;
        determineToolbarSize: (width: number, height: number) => Promise<void>;
        getBackendBaseUrl: () => Promise<string>;
        getSettings: () => Promise<SelectionSettings>;
        saveSettings: (settings: SelectionSettingsInput) => Promise<SelectionSettings>;
        writeToClipboard: (text: string) => Promise<boolean>;
        processAction: (payload: ActionExecutionPayload) => Promise<void>;
        notifyActionWindowReady: () => Promise<void>;
        notifyActionPayloadReceived: (actionId: ActionExecutionPayload['id']) => Promise<void>;
        closeActionWindow: () => Promise<void>;
        pinActionWindow: (isPinned: boolean) => Promise<void>;
        onTextSelected: (callback: (payload: SelectionSnapshot) => void) => () => void;
        onToolbarVisibilityChange: (callback: (isVisible: boolean) => void) => () => void;
        onSettingsChanged: (callback: (payload: SelectionSettings) => void) => () => void;
        onActionData: (callback: (payload: ActionExecutionPayload) => void) => () => void;
      };
    };
  }
}

export {};
