export type ThemeMode = 'light' | 'dark';
export type AppMode = 'agent' | 'dashboard' | 'settings' | 'profile';
export type SettingsTabId = 'basic' | 'social' | 'models' | 'integrations' | 'tasks' | 'voice';

export interface SelectOption {
  value: string;
  label: string;
}

export interface UiAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  isImage: boolean;
  preview: string | null;
}

export interface AgentMessage {
  id: number;
  type: 'ai' | 'user' | 'pipeline';
  text?: string;
  isGreeting?: boolean;
  sources?: string[];
  attachments?: UiAttachment[];
  model?: string;
  step?: number;
  status?: string;
}

export interface ComposerSubmitPayload {
  text: string;
  sources: string[];
  selectedSources: string[];
  attachments: UiAttachment[];
  modelLabel: string;
}
