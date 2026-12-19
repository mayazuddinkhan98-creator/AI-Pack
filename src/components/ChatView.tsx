import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Copy,
  FileText,
  KeyRound,
  Paperclip,
  Pencil,
  RotateCcw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  getModelLabel,
  getProviderMeta,
  isProviderReady,
  STARTER_PROMPTS,
} from '../data/providers';
import type {
  Attachment,
  Conversation,
  Message,
  ProviderConfig,
  ProviderId,
  ThinkingLevel,
} from '../types/workspace';
import { createId, estimateTokens, formatBytes, formatDuration } from '../utils/storage';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatViewProps {
  conversation: Conversation;
  providerConfigs: Record<ProviderId, ProviderConfig>;
  workspaceGeminiReady: boolean;
  isGenerating: boolean;
  onSendMessage: (content: string, attachments: Attachment[]) => void;
  onStopGeneration: () => void;
  onEditUserMessage: (messageId: string, newContent: string) => void;
  onRegenerateFrom: (assistantMessageId: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onChangeThinkingLevel: (level: ThinkingLevel) => void;
  onOpenProviders: (focusProviderId?: ProviderId) => void;
  onOpenCompare: () => void;
}

const MAX_FILE_BYTES = 4 * 1024 * 1024;
const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'js', 'jsx', 'ts', 'tsx',
  'py', 'rs', 'go', 'java', 'c', 'cpp', 'h', 'css', 'html', 'xml', 'sql',
  'yml', 'yaml', 'toml', 'sh', 'env', 'log',
]);

async function readAttachmentFile(file: File): Promise<Attachment> {
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`${file.name} exceeds the 4 MB limit.`);
  }

  if (file.type.startsWith('image/')) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const comma = result.indexOf(',');
        const base64 = comma >= 0 ? result.slice(comma + 1) : result;
        resolve({
          id: createId(),
          name: file.name,
          mimeType: file.type,
          kind: 'image',
          data: base64,
          size: file.size,
        });
      };
      reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
      reader.readAsDataURL(file);
    });
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (file.type.startsWith('text/') || TEXT_EXTENSIONS.has(ext) || file.type === 'application/json') {
    const text = await file.text();
    return {
      id: createId(),
      name: file.name,
      mimeType: file.type || 'text/plain',
      kind: 'text',
      data: text.slice(0, 60000),
      size: file.size,
    };
  }

  throw new Error(`Unsupported file type (${file.name}). Attach images or text/code files.`);
}

export function ChatView({
  conversation,
  providerConfigs,
  workspaceGeminiReady,
  isGenerating,
  onSendMessage,
  onStopGeneration,
  onEditUserMessage,
  onRegenerateFrom,
  onDeleteMessage,
  onChangeThinkingLevel,
  onOpenProviders,
  onOpenCompare,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [attachError, setAttachError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isEmpty = conversation.messages.length === 0;
  const currentProviderReady = isProviderReady(
    conversation.providerId,
    providerConfigs,
    workspaceGeminiReady
  );
  const currentMeta = getProviderMeta(conversation.providerId);
  const currentModelLabel = getModelLabel(
    conversation.providerId,
    conversation.model,
    providerConfigs
  );

  // Auto-scroll when new content arrives
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isGenerating ? 'auto' : 'smooth', block: 'end' });
  }, [conversation.messages.length, conversation.messages[conversation.messages.length - 1]?.content, isGenerating]);

  // Auto-resize composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [input]);

  const handleSubmit = (overridePrompt?: string) => {
    const text = (overridePrompt ?? input).trim();
    if ((!text && attachments.length === 0) || isGenerating) return;
    if (!currentProviderReady) {
      onOpenProviders(conversation.providerId);
      return;
    }
    onSendMessage(text, attachments);
    if (!overridePrompt) {
      setInput('');
      setAttachments([]);
      setAttachError('');
    }
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setAttachError('');
    const next: Attachment[] = [];
    for (const file of Array.from(fileList)) {
      try {
        next.push(await readAttachmentFile(file));
      } catch (err) {
        setAttachError(err instanceof Error ? err.message : 'Could not attach file.');
      }
    }
    if (next.length > 0) {
      setAttachments((prev) => [...prev, ...next].slice(0, 6));
    }
  };

  const handleCopyMessage = async (msg: Message) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore
    }
  };

  const renderMessageRow = (msg: Message) => {
    const isUser = msg.role === 'user';
    const isEditing = editingId === msg.id;
    const approxTokens = estimateTokens(msg.content);

    return (
      <div
        key={msg.id}
        className={`group flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
      >
        {isUser ? (
          <div className="max-w-[85%] sm:max-w-[78%] w-full flex flex-col items-end">
            {isEditing ? (
              <div className="w-full rounded-xl border border-teal-600 dark:border-teal-500 bg-white dark:bg-[#161B22] p-3 space-y-2.5">
                <textarea
                  autoFocus
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  rows={3}
                  className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 resize-none focus:outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setEditDraft('');
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const trimmed = editDraft.trim();
                      if (trimmed) {
                        onEditUserMessage(msg.id, trimmed);
                      }
                      setEditingId(null);
                      setEditDraft('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-teal-500 cursor-pointer"
                  >
                    Save & Resend
                  </button>
                </div>
              </div>
            ) : (
              <>
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap justify-end gap-2 mb-1.5">
                    {msg.attachments.map((att) =>
                      att.kind === 'image' ? (
                        <img
                          key={att.id}
                          src={`data:${att.mimeType};base64,${att.data}`}
                          alt={att.name}
                          referrerPolicy="no-referrer"
                          className="w-28 h-28 object-cover rounded-lg border border-slate-200 dark:border-[#30363D]"
                        />
                      ) : (
                        <div
                          key={att.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#30363D] bg-slate-50 dark:bg-[#161B22] text-xs text-slate-700 dark:text-slate-300"
                        >
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate max-w-[160px]">{att.name}</span>
                          <span className="text-slate-400 tabular">{formatBytes(att.size)}</span>
                        </div>
                      )
                    )}
                  </div>
                )}

                <div className="rounded-2xl rounded-tr-sm px-4 py-2.5 bg-slate-100 dark:bg-[#1C2128] text-slate-900 dark:text-[#E6EDF3] text-[15px] leading-relaxed whitespace-pre-wrap break-words">
                  {msg.content}
                </div>

                <div className="mt-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={() => handleCopyMessage(msg)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#161B22] cursor-pointer"
                    title="Copy prompt"
                    aria-label="Copy prompt"
                  >
                    {copiedId === msg.id ? (
                      <Check className="w-3.5 h-3.5 text-teal-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => {
                      setEditingId(msg.id);
                      setEditDraft(msg.content);
                    }}
                    className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#161B22] disabled:opacity-40 cursor-pointer"
                    title="Edit and resend"
                    aria-label="Edit message"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => onDeleteMessage(msg.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-[#161B22] disabled:opacity-40 cursor-pointer"
                    title="Delete message"
                    aria-label="Delete message"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="w-full max-w-[78ch]">
            <div className="flex items-center gap-2 mb-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {getModelLabel(
                  msg.providerId || conversation.providerId,
                  msg.model || conversation.model,
                  providerConfigs
                )}
              </span>
              {msg.durationMs ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular">{formatDuration(msg.durationMs)}</span>
                </>
              ) : null}
              {!msg.isStreaming && msg.content ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular">~{approxTokens} tok</span>
                </>
              ) : null}
            </div>

            {msg.error ? (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 p-4 space-y-3">
                <div className="flex items-start gap-2.5 text-sm text-red-800 dark:text-red-200">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{msg.error}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <button
                    type="button"
                    onClick={() => onRegenerateFrom(msg.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-[#161B22] text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1C2128] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenProviders(msg.providerId || conversation.providerId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-red-800 dark:text-red-200 hover:underline cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>Open API Keys</span>
                  </button>
                </div>
              </div>
            ) : (
              <MarkdownRenderer
                content={msg.content}
                thought={msg.thought}
                isStreaming={msg.isStreaming}
              />
            )}

            {!msg.isStreaming && !msg.error && (
              <div className="mt-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => handleCopyMessage(msg)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161B22] cursor-pointer"
                >
                  {copiedId === msg.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => onRegenerateFrom(msg.id)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161B22] disabled:opacity-40 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() => onDeleteMessage(msg.id)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-[#161B22] disabled:opacity-40 cursor-pointer"
                  title="Delete response"
                  aria-label="Delete response"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="flex-1 flex flex-col min-h-0 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFiles(e.dataTransfer.files);
      }}
    >
      {isDragging && (
        <div className="absolute inset-3 z-30 rounded-2xl border-2 border-dashed border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 flex items-center justify-center pointer-events-none">
          <span className="text-sm font-medium text-teal-900 dark:text-teal-100">
            Drop images or text files to attach
          </span>
        </div>
      )}

      {/* Scrollable messages or empty state */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10">
        {isEmpty ? (
          <div className="min-h-full max-w-3xl mx-auto flex flex-col justify-center py-10">
            <div className="space-y-2.5 mb-8">
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight font-display text-slate-900 dark:text-white [text-wrap:balance]">
                One workspace for every model you trust.
              </h1>
              <p className="text-[15px] text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed">
                Chat right away with built-in {currentModelLabel}, or connect your own keys for OpenAI, Anthropic, OpenRouter, Groq, DeepSeek, Mistral, or local Ollama. Conversations stay stored locally in your browser.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-7">
              {STARTER_PROMPTS.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => handleSubmit(item.prompt)}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#161B22]/70 hover:border-slate-300 dark:hover:border-[#30363D] hover:bg-slate-50 dark:hover:bg-[#161B22] transition-colors cursor-pointer"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {item.description}
                  </div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => onOpenProviders()}
                className="font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                Connect your API keys
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenCompare}
                className="font-medium text-slate-700 dark:text-slate-300 hover:underline cursor-pointer"
              >
                Compare models side by side
              </button>
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto py-8 space-y-7">
            {conversation.messages.map(renderMessageRow)}
            <div ref={bottomRef} className="h-2" />
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="px-4 sm:px-6 lg:px-10 pb-4 pt-2 bg-gradient-to-t from-white via-white to-white/0 dark:from-[#0D1117] dark:via-[#0D1117] dark:to-[#0D1117]/0">
        <div className="max-w-3xl mx-auto space-y-2">
          {!currentProviderReady && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200">
              <span>
                {currentMeta.name} needs an API key before sending messages.
              </span>
              <button
                type="button"
                onClick={() => onOpenProviders(conversation.providerId)}
                className="font-semibold underline underline-offset-2 whitespace-nowrap cursor-pointer"
              >
                Add key
              </button>
            </div>
          )}

          {attachError && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
              <span>{attachError}</span>
              <button
                type="button"
                onClick={() => setAttachError('')}
                className="cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#161B22] focus-within:border-teal-600 dark:focus-within:border-teal-500 transition-colors">
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 px-3.5 pt-3">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="relative group/att flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#30363D] bg-slate-50 dark:bg-[#0D1117] px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300"
                  >
                    {att.kind === 'image' ? (
                      <img
                        src={`data:${att.mimeType};base64,${att.data}`}
                        alt={att.name}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded object-cover"
                      />
                    ) : (
                      <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span className="truncate max-w-[140px]">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      className="text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      aria-label={`Remove ${att.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={`Message ${currentModelLabel}…`}
              rows={1}
              className="w-full px-4 pt-3.5 pb-2 bg-transparent text-[15px] text-slate-900 dark:text-[#E6EDF3] placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none focus:outline-none max-h-[220px]"
            />

            <div className="flex items-center justify-between gap-2 px-3 pb-2.5 pt-1">
              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.txt,.md,.json,.csv,.tsv,.js,.jsx,.ts,.tsx,.py,.rs,.go,.java,.c,.cpp,.css,.html,.sql,.yml,.yaml,.toml,.sh"
                  className="hidden"
                  onChange={(e) => {
                    void handleFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#21262D] transition-colors cursor-pointer"
                  title="Attach image or text file"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Attach</span>
                </button>

                {conversation.providerId === 'gemini-workspace' && (
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pl-1">
                    <span className="hidden sm:inline">Thinking</span>
                    <select
                      value={conversation.thinkingLevel}
                      onChange={(e) => onChangeThinkingLevel(e.target.value as ThinkingLevel)}
                      className="rounded-md border border-slate-200 dark:border-[#30363D] bg-slate-50 dark:bg-[#0D1117] px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:border-teal-600 cursor-pointer"
                      aria-label="Thinking depth"
                    >
                      <option value="minimal">Minimal</option>
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                    </select>
                  </label>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                  Shift+Enter for newline
                </span>
                {isGenerating ? (
                  <button
                    type="button"
                    onClick={onStopGeneration}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!input.trim() && attachments.length === 0}
                    onClick={() => handleSubmit()}
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 dark:bg-teal-600 text-white hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    aria-label="Send message"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-center text-slate-400 dark:text-slate-500">
            Verify important facts. Responses come directly from {currentMeta.shortName} ({currentModelLabel}).
          </p>
        </div>
      </div>
    </div>
  );
}
