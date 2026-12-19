import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Moon,
  PanelLeft,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { ChatView } from './components/ChatView';
import { CompareView } from './components/CompareView';
import { InspectorDrawer } from './components/InspectorDrawer';
import { ModelPicker } from './components/ModelPicker';
import { PromptsView } from './components/PromptsView';
import { ProvidersView } from './components/ProvidersView';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import {
  DEFAULT_PROMPT_TEMPLATES,
  DEFAULT_PROVIDER_CONFIGS,
  isProviderReady,
  PROVIDER_CATALOG,
} from './data/providers';
import type {
  Attachment,
  CompareSlot,
  Conversation,
  Folder,
  Message,
  ModelDefinition,
  PromptTemplate,
  ProviderConfig,
  ProviderId,
  ThemeMode,
  ThinkingLevel,
  WorkspaceView,
} from './types/workspace';
import { fetchHealth, streamChatCompletion } from './utils/api';
import {
  clearLocalWorkspaceData,
  conversationToMarkdown,
  createId,
  exportWorkspaceBackup,
  generateTitleFromPrompt,
  loadActiveChatId,
  loadConversations,
  loadFolders,
  loadLastModelSelection,
  loadPromptTemplates,
  loadProviderConfigs,
  loadTheme,
  parseWorkspaceBackup,
  saveActiveChatId,
  saveConversations,
  saveFolders,
  saveLastModelSelection,
  savePromptTemplates,
  saveProviderConfigs,
  saveTheme,
  triggerDownload,
} from './utils/storage';

function buildNewConversation(
  providerId: ProviderId,
  model: string,
  systemPrompt = ''
): Conversation {
  const now = Date.now();
  return {
    id: createId(),
    title: 'New chat',
    createdAt: now,
    updatedAt: now,
    providerId,
    model,
    systemPrompt,
    thinkingLevel: 'medium',
    temperature: 0.7,
    maxTokens: 4096,
    pinned: false,
    archived: false,
    folderId: null,
    messages: [],
  };
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [folders, setFolders] = useState<Folder[]>(() => loadFolders());
  const [providerConfigs, setProviderConfigs] = useState<Record<ProviderId, ProviderConfig>>(() =>
    loadProviderConfigs()
  );
  const [promptTemplates, setPromptTemplates] = useState<PromptTemplate[]>(() =>
    loadPromptTemplates()
  );
  const [activeChatId, setActiveChatId] = useState<string | null>(() => loadActiveChatId());
  const [activeView, setActiveView] = useState<WorkspaceView>('chat');
  const [focusProviderId, setFocusProviderId] = useState<ProviderId | null>(null);
  const [workspaceGeminiReady, setWorkspaceGeminiReady] = useState<boolean>(true);

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Ensure an active conversation always exists on initial mount
  useEffect(() => {
    if (conversations.length === 0) {
      const last = loadLastModelSelection();
      const first = buildNewConversation(last.providerId, last.model);
      setConversations([first]);
      setActiveChatId(first.id);
    } else if (!activeChatId || !conversations.some((c) => c.id === activeChatId)) {
      const fallback = conversations.find((c) => !c.archived) || conversations[0];
      setActiveChatId(fallback.id);
    }
  }, [conversations, activeChatId]);

  // Apply dual theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist local workspace data
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveFolders(folders);
  }, [folders]);

  useEffect(() => {
    saveProviderConfigs(providerConfigs);
  }, [providerConfigs]);

  useEffect(() => {
    savePromptTemplates(promptTemplates);
  }, [promptTemplates]);

  useEffect(() => {
    saveActiveChatId(activeChatId);
  }, [activeChatId]);

  // Check server health for built-in Gemini status
  useEffect(() => {
    fetchHealth()
      .then((res) => setWorkspaceGeminiReady(Boolean(res.workspaceGeminiConfigured)))
      .catch(() => setWorkspaceGeminiReady(false));
  }, []);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeChatId) ||
      conversations[0] ||
      buildNewConversation('gemini-workspace', 'gemini-helium')
    );
  }, [conversations, activeChatId]);

  const connectedProviderCount = useMemo(() => {
    return PROVIDER_CATALOG.filter((meta) =>
      isProviderReady(meta.id, providerConfigs, workspaceGeminiReady)
    ).length;
  }, [providerConfigs, workspaceGeminiReady]);

  const createNewChat = useCallback(
    (opts?: { providerId?: ProviderId; model?: string; systemPrompt?: string }) => {
      const last = loadLastModelSelection();
      const providerId = opts?.providerId || activeConversation?.providerId || last.providerId;
      const model = opts?.model || activeConversation?.model || last.model;
      const chat = buildNewConversation(providerId, model, opts?.systemPrompt || '');
      setConversations((prev) => [chat, ...prev]);
      setActiveChatId(chat.id);
      setActiveView('chat');
    },
    [activeConversation?.providerId, activeConversation?.model]
  );

  // Global shortcut: Ctrl/Cmd + K starts a new chat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        createNewChat();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [createNewChat]);

  const updateConversation = useCallback((chatId: string, patch: Partial<Conversation>) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, ...patch } : c))
    );
  }, []);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
    setConversations((prev) =>
      prev.map((c) => ({
        ...c,
        messages: c.messages.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m)),
      }))
    );
  }, []);

  const runAssistantStream = useCallback(
    async (chatSnapshot: Conversation, historyMessages: Message[]) => {
      const assistantMsgId = createId();
      const started = performance.now();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsGenerating(true);

      const placeholder: Message = {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        thought: '',
        createdAt: Date.now(),
        providerId: chatSnapshot.providerId,
        model: chatSnapshot.model,
        isStreaming: true,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === chatSnapshot.id
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: [...historyMessages, placeholder],
              }
            : c
        )
      );

      try {
        await streamChatCompletion({
          providerId: chatSnapshot.providerId,
          model: chatSnapshot.model,
          providerConfig: providerConfigs[chatSnapshot.providerId],
          messages: historyMessages.map((m) => ({
            role: m.role,
            content: m.content,
            attachments: m.attachments,
          })),
          systemPrompt: chatSnapshot.systemPrompt || undefined,
          thinkingLevel: chatSnapshot.thinkingLevel,
          temperature: chatSnapshot.temperature,
          maxTokens: chatSnapshot.maxTokens,
          signal: controller.signal,
          onDelta: (text) => {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === chatSnapshot.id
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId ? { ...m, content: m.content + text } : m
                      ),
                    }
                  : c
              )
            );
          },
          onThought: (text) => {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === chatSnapshot.id
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, thought: (m.thought || '') + text }
                          : m
                      ),
                    }
                  : c
              )
            );
          },
        });

        const elapsed = Math.round(performance.now() - started);
        setConversations((prev) =>
          prev.map((c) =>
            c.id === chatSnapshot.id
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, isStreaming: false, durationMs: elapsed }
                      : m
                  ),
                }
              : c
          )
        );
      } catch (err) {
        if (controller.signal.aborted) {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === chatSnapshot.id
                ? {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, isStreaming: false } : m
                    ),
                  }
                : c
            )
          );
          return;
        }
        const message = err instanceof Error ? err.message : 'Request failed.';
        setConversations((prev) =>
          prev.map((c) =>
            c.id === chatSnapshot.id
              ? {
                  ...c,
                  updatedAt: Date.now(),
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, isStreaming: false, error: message }
                      : m
                  ),
                }
              : c
          )
        );
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsGenerating(false);
      }
    },
    [providerConfigs]
  );

  const handleSendMessage = useCallback(
    (content: string, attachments: Attachment[]) => {
      if (!activeConversation) return;
      const userMsg: Message = {
        id: createId(),
        role: 'user',
        content,
        createdAt: Date.now(),
        attachments: attachments.length > 0 ? attachments : undefined,
      };
      const isFirstMessage = activeConversation.messages.length === 0;
      const nextTitle = isFirstMessage
        ? generateTitleFromPrompt(content || attachments[0]?.name || 'New chat')
        : activeConversation.title;

      const updatedChat: Conversation = {
        ...activeConversation,
        title: nextTitle,
        updatedAt: Date.now(),
      };
      const nextHistory = [...activeConversation.messages, userMsg];

      setConversations((prev) =>
        prev.map((c) => (c.id === updatedChat.id ? { ...updatedChat, messages: nextHistory } : c))
      );
      void runAssistantStream(updatedChat, nextHistory);
    },
    [activeConversation, runAssistantStream]
  );

  const handleEditUserMessage = useCallback(
    (messageId: string, newContent: string) => {
      const idx = activeConversation.messages.findIndex((m) => m.id === messageId);
      if (idx === -1) return;
      const edited: Message = {
        ...activeConversation.messages[idx],
        content: newContent,
      };
      const truncatedHistory = [...activeConversation.messages.slice(0, idx), edited];
      const updatedChat: Conversation = {
        ...activeConversation,
        updatedAt: Date.now(),
      };
      void runAssistantStream(updatedChat, truncatedHistory);
    },
    [activeConversation, runAssistantStream]
  );

  const handleRegenerateFrom = useCallback(
    (assistantMessageId: string) => {
      const idx = activeConversation.messages.findIndex((m) => m.id === assistantMessageId);
      if (idx === -1) return;
      const priorHistory = activeConversation.messages.slice(0, idx);
      if (priorHistory.length === 0) return;
      const updatedChat: Conversation = {
        ...activeConversation,
        updatedAt: Date.now(),
      };
      void runAssistantStream(updatedChat, priorHistory);
    },
    [activeConversation, runAssistantStream]
  );

  const handleDeleteMessage = useCallback(
    (messageId: string) => {
      updateConversation(activeConversation.id, {
        messages: activeConversation.messages.filter((m) => m.id !== messageId),
        updatedAt: Date.now(),
      });
    },
    [activeConversation, updateConversation]
  );

  const handleModelSelect = useCallback(
    (providerId: ProviderId, model: string) => {
      saveLastModelSelection(providerId, model);
      updateConversation(activeConversation.id, { providerId, model });
    },
    [activeConversation.id, updateConversation]
  );

  const handleOpenProviders = useCallback((providerId?: ProviderId) => {
    setFocusProviderId(providerId || null);
    setActiveView('providers');
  }, []);

  const handleUpdateProvider = useCallback(
    (providerId: ProviderId, patch: Partial<ProviderConfig>) => {
      setProviderConfigs((prev) => ({
        ...prev,
        [providerId]: {
          ...prev[providerId],
          ...patch,
          providerId,
        },
      }));
    },
    []
  );

  const handleAddCustomModel = useCallback((providerId: ProviderId, model: ModelDefinition) => {
    setProviderConfigs((prev) => {
      const existing = prev[providerId].customModels || [];
      if (existing.some((m) => m.id === model.id)) {
        return prev;
      }
      return {
        ...prev,
        [providerId]: {
          ...prev[providerId],
          customModels: [...existing, model],
        },
      };
    });
    showToast(`Added ${model.label}`);
  }, [showToast]);

  const handleRemoveCustomModel = useCallback((providerId: ProviderId, modelId: string) => {
    setProviderConfigs((prev) => ({
      ...prev,
      [providerId]: {
        ...prev[providerId],
        customModels: (prev[providerId].customModels || []).filter((m) => m.id !== modelId),
      },
    }));
  }, []);

  const handlePromoteCompareToChat = useCallback(
    (prompt: string, slot: CompareSlot, systemPrompt: string) => {
      const now = Date.now();
      const chat: Conversation = {
        ...buildNewConversation(slot.providerId, slot.model, systemPrompt),
        title: generateTitleFromPrompt(prompt),
        createdAt: now,
        updatedAt: now,
        messages: [
          {
            id: createId(),
            role: 'user',
            content: prompt,
            createdAt: now,
          },
          {
            id: createId(),
            role: 'assistant',
            content: slot.content,
            thought: slot.thought || undefined,
            createdAt: now,
            providerId: slot.providerId,
            model: slot.model,
            durationMs: slot.durationMs,
          },
        ],
      };
      setConversations((prev) => [chat, ...prev]);
      setActiveChatId(chat.id);
      setActiveView('chat');
      showToast('Opened comparison in a new chat');
    },
    [showToast]
  );

  const handleExportChatMarkdown = useCallback(
    (chatId: string) => {
      const target = conversations.find((c) => c.id === chatId);
      if (!target) return;
      const slug = target.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);
      triggerDownload(
        conversationToMarkdown(target),
        `${slug || 'conversation'}.md`,
        'text/markdown'
      );
      showToast('Exported Markdown file');
    },
    [conversations, showToast]
  );

  const handleExportChatJson = useCallback(
    (chatId: string) => {
      const target = conversations.find((c) => c.id === chatId);
      if (!target) return;
      const slug = target.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);
      triggerDownload(
        JSON.stringify(target, null, 2),
        `${slug || 'conversation'}.json`,
        'application/json'
      );
      showToast('Exported JSON file');
    },
    [conversations, showToast]
  );

  const handleImportWorkspace = useCallback(
    async (file: File) => {
      const text = await file.text();
      const backup = parseWorkspaceBackup(text);

      setConversations((prev) => {
        const existingIds = new Set(prev.map((c) => c.id));
        const incoming = backup.conversations.filter((c) => c && c.id && !existingIds.has(c.id));
        return [...incoming, ...prev];
      });

      if (backup.folders.length > 0) {
        setFolders((prev) => {
          const existingIds = new Set(prev.map((f) => f.id));
          return [...prev, ...backup.folders.filter((f) => f && f.id && !existingIds.has(f.id))];
        });
      }

      if (backup.promptTemplates.length > 0) {
        setPromptTemplates((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          return [
            ...prev,
            ...backup.promptTemplates.filter((p) => p && p.id && !existingIds.has(p.id)),
          ];
        });
      }

      showToast(`Imported ${backup.conversations.length} conversations`);
    },
    [showToast]
  );

  const handleClearData = useCallback(
    (includeKeys: boolean) => {
      stopGeneration();
      clearLocalWorkspaceData(includeKeys);
      const fresh = buildNewConversation('gemini-workspace', 'gemini-helium');
      setConversations([fresh]);
      setActiveChatId(fresh.id);
      setFolders([]);
      setPromptTemplates(DEFAULT_PROMPT_TEMPLATES);
      if (includeKeys) {
        setProviderConfigs(DEFAULT_PROVIDER_CONFIGS);
      }
      showToast(includeKeys ? 'Cleared all data and API keys' : 'Cleared local conversations');
    },
    [stopGeneration, showToast]
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-white dark:bg-[#0D1117] text-slate-900 dark:text-[#E6EDF3]">
      <Sidebar
        conversations={conversations}
        folders={folders}
        activeChatId={activeChatId}
        activeView={activeView}
        connectedProviderCount={connectedProviderCount}
        isOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
        onSelectChat={(id) => {
          setActiveChatId(id);
          setActiveView('chat');
        }}
        onNewChat={() => createNewChat()}
        onChangeView={(view) => {
          if (view === 'providers') setFocusProviderId(null);
          setActiveView(view);
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onRenameChat={(id, title) => updateConversation(id, { title })}
        onTogglePin={(id) => {
          const target = conversations.find((c) => c.id === id);
          if (target) updateConversation(id, { pinned: !target.pinned });
        }}
        onToggleArchive={(id) => {
          const target = conversations.find((c) => c.id === id);
          if (!target) return;
          updateConversation(id, { archived: !target.archived, pinned: false });
          showToast(target.archived ? 'Restored conversation' : 'Archived conversation');
        }}
        onDeleteChat={(id) => {
          setConversations((prev) => {
            const next = prev.filter((c) => c.id !== id);
            if (next.length === 0) {
              const fresh = buildNewConversation('gemini-workspace', 'gemini-helium');
              setActiveChatId(fresh.id);
              return [fresh];
            }
            if (activeChatId === id) {
              setActiveChatId(next[0].id);
            }
            return next;
          });
        }}
        onDuplicateChat={(id) => {
          const target = conversations.find((c) => c.id === id);
          if (!target) return;
          const now = Date.now();
          const copy: Conversation = {
            ...target,
            id: createId(),
            title: `${target.title} (copy)`,
            createdAt: now,
            updatedAt: now,
            pinned: false,
            archived: false,
          };
          setConversations((prev) => [copy, ...prev]);
          setActiveChatId(copy.id);
          setActiveView('chat');
        }}
        onExportChat={handleExportChatMarkdown}
        onMoveChatToFolder={(chatId, folderId) => updateConversation(chatId, { folderId })}
        onCreateFolder={(name) => {
          setFolders((prev) => [...prev, { id: createId(), name, createdAt: Date.now() }]);
        }}
        onDeleteFolder={(folderId) => {
          setFolders((prev) => prev.filter((f) => f.id !== folderId));
          setConversations((prev) =>
            prev.map((c) => (c.folderId === folderId ? { ...c, folderId: null } : c))
          );
        }}
      />

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Clean single-row workspace toolbar */}
        <header className="h-14 shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 border-b border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#0D1117]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className="p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B22] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer shrink-0"
              aria-label="Toggle sidebar"
              title="Toggle sidebar"
            >
              <PanelLeft className="w-4 h-4" />
            </button>

            {activeView === 'chat' ? (
              <ModelPicker
                providerId={activeConversation.providerId}
                model={activeConversation.model}
                providerConfigs={providerConfigs}
                workspaceGeminiReady={workspaceGeminiReady}
                onSelect={handleModelSelect}
                onOpenProviders={handleOpenProviders}
              />
            ) : (
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {activeView === 'compare'
                  ? 'Compare Models'
                  : activeView === 'providers'
                    ? 'API Keys & Providers'
                    : 'System Prompts'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((curr) => (curr === 'dark' ? 'light' : 'dark'))}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B22] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {activeView === 'chat' && (
              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  inspectorOpen
                    ? 'bg-slate-100 dark:bg-[#161B22] text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#161B22] hover:text-slate-900 dark:hover:text-white'
                }`}
                aria-label="Conversation settings"
                title="System prompt and parameters"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Inspector</span>
              </button>
            )}
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1 flex min-h-0 overflow-hidden">
          {activeView === 'chat' && (
            <>
              <ChatView
                conversation={activeConversation}
                providerConfigs={providerConfigs}
                workspaceGeminiReady={workspaceGeminiReady}
                isGenerating={isGenerating}
                onSendMessage={handleSendMessage}
                onStopGeneration={stopGeneration}
                onEditUserMessage={handleEditUserMessage}
                onRegenerateFrom={handleRegenerateFrom}
                onDeleteMessage={handleDeleteMessage}
                onChangeThinkingLevel={(level: ThinkingLevel) =>
                  updateConversation(activeConversation.id, { thinkingLevel: level })
                }
                onOpenProviders={handleOpenProviders}
                onOpenCompare={() => setActiveView('compare')}
              />
              <InspectorDrawer
                isOpen={inspectorOpen}
                conversation={activeConversation}
                promptTemplates={promptTemplates}
                onClose={() => setInspectorOpen(false)}
                onUpdateConversation={(patch) => updateConversation(activeConversation.id, patch)}
                onExportMarkdown={() => handleExportChatMarkdown(activeConversation.id)}
                onExportJson={() => handleExportChatJson(activeConversation.id)}
              />
            </>
          )}

          {activeView === 'compare' && (
            <CompareView
              providerConfigs={providerConfigs}
              workspaceGeminiReady={workspaceGeminiReady}
              onOpenProviders={handleOpenProviders}
              onPromoteToChat={handlePromoteCompareToChat}
            />
          )}

          {activeView === 'providers' && (
            <ProvidersView
              providerConfigs={providerConfigs}
              workspaceGeminiReady={workspaceGeminiReady}
              initialFocusProviderId={focusProviderId}
              onUpdateProvider={handleUpdateProvider}
              onAddCustomModel={handleAddCustomModel}
              onRemoveCustomModel={handleRemoveCustomModel}
              onStartChatWithModel={(providerId, modelId) => {
                saveLastModelSelection(providerId, modelId);
                createNewChat({ providerId, model: modelId });
              }}
            />
          )}

          {activeView === 'prompts' && (
            <PromptsView
              templates={promptTemplates}
              onSaveTemplates={setPromptTemplates}
              hasActiveChat={Boolean(activeConversation)}
              onStartChatWithTemplate={(tpl) =>
                createNewChat({ systemPrompt: tpl.content })
              }
              onApplyToActiveChat={(tpl) => {
                updateConversation(activeConversation.id, { systemPrompt: tpl.content });
                setActiveView('chat');
                showToast(`Applied "${tpl.name}"`);
              }}
            />
          )}
        </main>
      </div>

      <SettingsModal
        isOpen={settingsOpen}
        theme={theme}
        conversationCount={conversations.length}
        onClose={() => setSettingsOpen(false)}
        onChangeTheme={setTheme}
        onExportWorkspace={() => {
          exportWorkspaceBackup(conversations, folders, promptTemplates);
          showToast('Downloaded workspace backup');
        }}
        onImportWorkspace={handleImportWorkspace}
        onClearData={handleClearData}
      />

      {/* Quiet toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#30363D] bg-slate-900 dark:bg-[#161B22] text-white text-xs font-medium shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
