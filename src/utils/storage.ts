import {
  DEFAULT_PROMPT_TEMPLATES,
  DEFAULT_PROVIDER_CONFIGS,
} from '../data/providers';
import type {
  Conversation,
  Folder,
  PromptTemplate,
  ProviderConfig,
  ProviderId,
  ThemeMode,
  WorkspaceBackup,
} from '../types/workspace';

const KEYS = {
  conversations: 'relay.conversations.v1',
  folders: 'relay.folders.v1',
  providers: 'relay.providers.v1',
  prompts: 'relay.prompts.v1',
  theme: 'relay.theme.v1',
  activeChatId: 'relay.activeChatId.v1',
  lastSelection: 'relay.lastSelection.v1',
};

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadConversations(): Conversation[] {
  const list = safeReadJson<Conversation[]>(KEYS.conversations, []);
  if (!Array.isArray(list)) return [];
  // Clear stale streaming flags from interrupted sessions
  return list.map((c) => ({
    ...c,
    messages: (c.messages || []).map((m) =>
      m.isStreaming ? { ...m, isStreaming: false } : m
    ),
  }));
}

export function saveConversations(conversations: Conversation[]): boolean {
  return safeWriteJson(KEYS.conversations, conversations);
}

export function loadFolders(): Folder[] {
  const list = safeReadJson<Folder[]>(KEYS.folders, []);
  return Array.isArray(list) ? list : [];
}

export function saveFolders(folders: Folder[]): void {
  safeWriteJson(KEYS.folders, folders);
}

export function loadProviderConfigs(): Record<ProviderId, ProviderConfig> {
  const saved = safeReadJson<Partial<Record<ProviderId, ProviderConfig>>>(KEYS.providers, {});
  const merged = { ...DEFAULT_PROVIDER_CONFIGS };
  (Object.keys(DEFAULT_PROVIDER_CONFIGS) as ProviderId[]).forEach((id) => {
    if (saved[id]) {
      merged[id] = {
        ...DEFAULT_PROVIDER_CONFIGS[id],
        ...saved[id],
        providerId: id,
        customModels: Array.isArray(saved[id]?.customModels) ? saved[id]!.customModels : [],
      };
    }
  });
  // Built-in Gemini never stores a client API key
  merged['gemini-workspace'] = {
    ...merged['gemini-workspace'],
    apiKey: '',
    enabled: true,
  };
  return merged;
}

export function saveProviderConfigs(configs: Record<ProviderId, ProviderConfig>): void {
  const sanitized = { ...configs };
  sanitized['gemini-workspace'] = {
    ...sanitized['gemini-workspace'],
    apiKey: '',
  };
  safeWriteJson(KEYS.providers, sanitized);
}

export function loadPromptTemplates(): PromptTemplate[] {
  const saved = safeReadJson<PromptTemplate[]>(KEYS.prompts, []);
  if (!Array.isArray(saved) || saved.length === 0) {
    return DEFAULT_PROMPT_TEMPLATES;
  }
  return saved;
}

export function savePromptTemplates(templates: PromptTemplate[]): void {
  safeWriteJson(KEYS.prompts, templates);
}

export function loadTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(KEYS.theme);
    if (raw === 'dark' || raw === 'light') return raw;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}

export function loadActiveChatId(): string | null {
  try {
    return localStorage.getItem(KEYS.activeChatId);
  } catch {
    return null;
  }
}

export function saveActiveChatId(id: string | null): void {
  try {
    if (id) localStorage.setItem(KEYS.activeChatId, id);
    else localStorage.removeItem(KEYS.activeChatId);
  } catch {
    // ignore
  }
}

export function loadLastModelSelection(): { providerId: ProviderId; model: string } {
  return safeReadJson(KEYS.lastSelection, {
    providerId: 'gemini-workspace' as ProviderId,
    model: 'gemini-helium',
  });
}

export function saveLastModelSelection(providerId: ProviderId, model: string): void {
  safeWriteJson(KEYS.lastSelection, { providerId, model });
}

export function clearLocalWorkspaceData(includeKeys: boolean): void {
  try {
    localStorage.removeItem(KEYS.conversations);
    localStorage.removeItem(KEYS.folders);
    localStorage.removeItem(KEYS.prompts);
    localStorage.removeItem(KEYS.activeChatId);
    if (includeKeys) {
      localStorage.removeItem(KEYS.providers);
    }
  } catch {
    // ignore
  }
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return '';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function generateTitleFromPrompt(text: string): string {
  const cleaned = text
    .replace(/\s+/g, ' ')
    .replace(/^[#>*`\-_\s]+/, '')
    .trim();
  if (!cleaned) return 'New chat';
  if (cleaned.length <= 48) return cleaned;
  const sliced = cleaned.slice(0, 48);
  const lastSpace = sliced.lastIndexOf(' ');
  return (lastSpace > 24 ? sliced.slice(0, lastSpace) : sliced).trim() + '…';
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function conversationToMarkdown(conversation: Conversation): string {
  const lines: string[] = [
    `# ${conversation.title}`,
    '',
    `- Model: ${conversation.model}`,
    `- Updated: ${new Date(conversation.updatedAt).toISOString()}`,
  ];

  if (conversation.systemPrompt.trim()) {
    lines.push('', '## System Prompt', '', conversation.systemPrompt.trim());
  }

  lines.push('', '---', '');

  for (const msg of conversation.messages) {
    const heading = msg.role === 'user' ? '### You' : `### Assistant (${msg.model || conversation.model})`;
    lines.push(heading, '');
    if (msg.attachments && msg.attachments.length > 0) {
      lines.push(
        `Attachments: ${msg.attachments.map((a) => `${a.name} (${formatBytes(a.size)})`).join(', ')}`,
        ''
      );
    }
    if (msg.thought && msg.thought.trim()) {
      lines.push('<details><summary>Reasoning</summary>', '', msg.thought.trim(), '', '</details>', '');
    }
    lines.push(msg.content.trim() || msg.error || '', '');
  }

  return lines.join('\n');
}

export function exportWorkspaceBackup(
  conversations: Conversation[],
  folders: Folder[],
  promptTemplates: PromptTemplate[]
): void {
  const backup: WorkspaceBackup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    conversations,
    folders,
    promptTemplates,
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  triggerDownload(
    JSON.stringify(backup, null, 2),
    `relay-workspace-${dateStamp}.json`,
    'application/json'
  );
}

export function parseWorkspaceBackup(rawJson: string): WorkspaceBackup {
  const parsed = JSON.parse(rawJson) as Partial<WorkspaceBackup>;
  if (!parsed || !Array.isArray(parsed.conversations)) {
    throw new Error('Invalid backup file format. Expected a JSON file with a conversations array.');
  }
  return {
    version: 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    conversations: parsed.conversations,
    folders: Array.isArray(parsed.folders) ? parsed.folders : [],
    promptTemplates: Array.isArray(parsed.promptTemplates) ? parsed.promptTemplates : [],
  };
}
