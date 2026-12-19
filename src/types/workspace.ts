export type ProviderId =
  | 'gemini-workspace'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'custom';

export type WorkspaceView = 'chat' | 'compare' | 'providers' | 'prompts';

export type ThemeMode = 'light' | 'dark';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface ModelDefinition {
  id: string;
  label: string;
  providerId: ProviderId;
  contextWindow?: string;
  supportsVision?: boolean;
  supportsThinking?: boolean;
  isCustom?: boolean;
}

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  shortName: string;
  description: string;
  docsUrl: string;
  defaultBaseUrl: string;
  requiresKey: boolean;
  keyPlaceholder: string;
  isBuiltIn?: boolean;
  defaultModels: ModelDefinition[];
}

export interface ProviderConfig {
  providerId: ProviderId;
  apiKey: string;
  baseUrl: string;
  enabled: boolean;
  customModels: ModelDefinition[];
  syncedModels?: string[];
  lastTestedAt?: number;
  lastTestStatus?: 'ok' | 'error';
  lastTestMessage?: string;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'text';
  data: string; // base64 (without data URI prefix) for images, plain text for text files
  size: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thought?: string;
  createdAt: number;
  model?: string;
  providerId?: ProviderId;
  durationMs?: number;
  attachments?: Attachment[];
  error?: string;
  isStreaming?: boolean;
}

export interface Folder {
  id: string;
  name: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  providerId: ProviderId;
  model: string;
  systemPrompt: string;
  thinkingLevel: ThinkingLevel;
  temperature: number;
  maxTokens: number;
  pinned?: boolean;
  archived?: boolean;
  folderId?: string | null;
  messages: Message[];
}

export interface PromptTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  content: string;
  isBuiltIn?: boolean;
}

export interface CompareSlot {
  id: string;
  providerId: ProviderId;
  model: string;
  content: string;
  thought: string;
  durationMs?: number;
  isStreaming: boolean;
  error?: string;
}

export interface WorkspaceBackup {
  version: 1;
  exportedAt: string;
  conversations: Conversation[];
  folders: Folder[];
  promptTemplates: PromptTemplate[];
}
