import { useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  Columns2,
  Copy,
  Download,
  Folder as FolderIcon,
  FolderPlus,
  KeyRound,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, Folder, WorkspaceView } from '../types/workspace';
import { formatRelativeTime } from '../utils/storage';

interface SidebarProps {
  conversations: Conversation[];
  folders: Folder[];
  activeChatId: string | null;
  activeView: WorkspaceView;
  connectedProviderCount: number;
  isOpen: boolean;
  onCloseMobile: () => void;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onChangeView: (view: WorkspaceView) => void;
  onOpenSettings: () => void;
  onRenameChat: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onDeleteChat: (id: string) => void;
  onDuplicateChat: (id: string) => void;
  onExportChat: (id: string) => void;
  onMoveChatToFolder: (chatId: string, folderId: string | null) => void;
  onCreateFolder: (name: string) => void;
  onDeleteFolder: (folderId: string) => void;
}

type FilterMode = 'all' | 'pinned' | 'archived';

function groupByDate(items: Conversation[]): Array<{ label: string; items: Conversation[] }> {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();
  const yesterdayMs = todayMs - 86400000;
  const weekMs = todayMs - 7 * 86400000;

  const groups: Record<string, Conversation[]> = {
    Pinned: [],
    Today: [],
    Yesterday: [],
    'Previous 7 days': [],
    Older: [],
  };

  for (const chat of items) {
    if (chat.pinned && !chat.archived) {
      groups.Pinned.push(chat);
    } else if (chat.updatedAt >= todayMs) {
      groups.Today.push(chat);
    } else if (chat.updatedAt >= yesterdayMs) {
      groups.Yesterday.push(chat);
    } else if (chat.updatedAt >= weekMs) {
      groups['Previous 7 days'].push(chat);
    } else {
      groups.Older.push(chat);
    }
  }

  return Object.entries(groups)
    .filter(([, list]) => list.length > 0)
    .map(([label, list]) => ({ label, items: list }));
}

export function Sidebar({
  conversations,
  folders,
  activeChatId,
  activeView,
  connectedProviderCount,
  isOpen,
  onCloseMobile,
  onSelectChat,
  onNewChat,
  onChangeView,
  onOpenSettings,
  onRenameChat,
  onTogglePin,
  onToggleArchive,
  onDeleteChat,
  onDuplicateChat,
  onExportChat,
  onMoveChatToFolder,
  onCreateFolder,
  onDeleteFolder,
}: SidebarProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [menuChatId, setMenuChatId] = useState<string | null>(null);
  const [editingChatId, setEditingChatId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...conversations]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .filter((c) => {
        if (filter === 'archived') return Boolean(c.archived);
        if (c.archived) return false;
        if (filter === 'pinned' && !c.pinned) return false;
        if (activeFolderId && c.folderId !== activeFolderId) return false;
        if (!q) return true;
        if (c.title.toLowerCase().includes(q)) return true;
        return c.messages.some((m) => m.content.toLowerCase().includes(q));
      });
  }, [conversations, search, filter, activeFolderId]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  const commitRename = () => {
    if (editingChatId && editTitle.trim()) {
      onRenameChat(editingChatId, editTitle.trim());
    }
    setEditingChatId(null);
    setEditTitle('');
  };

  const commitCreateFolder = () => {
    const name = newFolderName.trim();
    if (name) {
      onCreateFolder(name);
    }
    setNewFolderName('');
    setCreatingFolder(false);
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 dark:bg-black/60 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[276px] shrink-0 flex flex-col border-r border-slate-200 dark:border-[#21262D] bg-[#F7F8FA] dark:bg-[#010409] transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:hidden'
        }`}
      >
        {/* Top brand + New chat */}
        <div className="px-4 pt-4 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onChangeView('chat');
                onCloseMobile();
              }}
              className="text-lg font-bold tracking-tight font-display text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Relay
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-[#21262D] cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-teal-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Chat</span>
          </button>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chats…"
              className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#0D1117] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600 dark:focus:border-teal-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Segmented filter control */}
          <div className="grid grid-cols-3 gap-0.5 p-0.5 rounded-lg bg-slate-200/60 dark:bg-[#161B22]">
            {(['all', 'pinned', 'archived'] as FilterMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setFilter(mode);
                  if (mode === 'archived') setActiveFolderId(null);
                }}
                className={`py-1 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  filter === mode
                    ? 'bg-white dark:bg-[#21262D] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Folders row */}
        {filter !== 'archived' && (
          <div className="px-4 pb-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Folders
              </span>
              <button
                type="button"
                onClick={() => setCreatingFolder((v) => !v)}
                className="p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                title="Create folder"
                aria-label="Create folder"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {creatingFolder && (
              <div className="flex items-center gap-1.5 mb-1.5">
                <input
                  type="text"
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitCreateFolder();
                    if (e.key === 'Escape') {
                      setCreatingFolder(false);
                      setNewFolderName('');
                    }
                  }}
                  placeholder="Folder name"
                  className="flex-1 min-w-0 px-2 py-1 rounded-md border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                />
                <button
                  type="button"
                  onClick={commitCreateFolder}
                  className="px-2 py-1 rounded-md bg-slate-900 dark:bg-teal-600 text-white text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  Add
                </button>
              </div>
            )}

            {folders.length > 0 && (
              <div className="space-y-0.5 max-h-28 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => setActiveFolderId(null)}
                  className={`w-full flex items-center justify-between px-2 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                    activeFolderId === null
                      ? 'bg-slate-200/70 dark:bg-[#161B22] text-slate-900 dark:text-white font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/40 dark:hover:bg-[#161B22]/60'
                  }`}
                >
                  <span className="truncate">All folders</span>
                </button>
                {folders.map((folder) => {
                  const count = conversations.filter(
                    (c) => !c.archived && c.folderId === folder.id
                  ).length;
                  return (
                    <div
                      key={folder.id}
                      className={`group flex items-center justify-between px-2 py-1 rounded-md text-xs transition-colors ${
                        activeFolderId === folder.id
                          ? 'bg-slate-200/70 dark:bg-[#161B22] text-slate-900 dark:text-white font-medium'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/40 dark:hover:bg-[#161B22]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setActiveFolderId((curr) => (curr === folder.id ? null : folder.id))
                        }
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left cursor-pointer"
                      >
                        <FolderIcon className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        <span className="truncate">{folder.name}</span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[11px] tabular text-slate-400">{count}</span>
                        <button
                          type="button"
                          onClick={() => {
                            if (activeFolderId === folder.id) setActiveFolderId(null);
                            onDeleteFolder(folder.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          title="Delete folder"
                          aria-label={`Delete folder ${folder.name}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Conversation list */}
        <div
          className="flex-1 overflow-y-auto px-3 pb-3 space-y-4"
          onClick={() => {
            if (menuChatId) setMenuChatId(null);
          }}
        >
          {grouped.length === 0 ? (
            <div className="px-2 py-8 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {search
                  ? 'No conversations match your search.'
                  : filter === 'pinned'
                    ? 'No pinned conversations yet.'
                    : filter === 'archived'
                      ? 'Archive is empty.'
                      : 'Start a new conversation to see it here.'}
              </p>
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.label}>
                <div className="px-2 mb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {group.label}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((chat) => {
                    const isActive = activeView === 'chat' && chat.id === activeChatId;
                    const isEditing = editingChatId === chat.id;
                    const isMenuOpen = menuChatId === chat.id;

                    return (
                      <div key={chat.id} className="relative group">
                        {isEditing ? (
                          <input
                            type="text"
                            autoFocus
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onBlur={commitRename}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitRename();
                              if (e.key === 'Escape') {
                                setEditingChatId(null);
                                setEditTitle('');
                              }
                            }}
                            className="w-full px-2.5 py-2 rounded-lg border border-teal-600 bg-white dark:bg-[#0D1117] text-xs font-medium text-slate-900 dark:text-white focus:outline-none"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectChat(chat.id);
                              onCloseMobile();
                            }}
                            className={`w-full flex flex-col gap-0.5 px-2.5 py-2 pr-8 rounded-lg text-left transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-white dark:bg-[#161B22] text-slate-900 dark:text-white border border-slate-200 dark:border-[#30363D]'
                                : 'text-slate-700 dark:text-slate-300 border border-transparent hover:bg-slate-200/50 dark:hover:bg-[#161B22]/70'
                            }`}
                          >
                            <span className="text-[13px] font-medium truncate">
                              {chat.title}
                            </span>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate tabular">
                              {formatRelativeTime(chat.updatedAt)}
                              {' · '}
                              {chat.messages.length} msg
                            </span>
                          </button>
                        )}

                        {!isEditing && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMenuChatId((curr) => (curr === chat.id ? null : chat.id));
                            }}
                            className={`absolute right-1.5 top-2.5 p-1 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#21262D] transition-opacity cursor-pointer ${
                              isMenuOpen || isActive
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                            }`}
                            aria-label="Conversation options"
                          >
                            <MoreHorizontal className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {isMenuOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-1 top-9 z-50 w-48 rounded-lg border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] shadow-lg py-1 text-xs"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setEditingChatId(chat.id);
                                setEditTitle(chat.title);
                                setMenuChatId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Rename</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onTogglePin(chat.id);
                                setMenuChatId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
                            >
                              {chat.pinned ? (
                                <>
                                  <PinOff className="w-3.5 h-3.5" />
                                  <span>Unpin</span>
                                </>
                              ) : (
                                <>
                                  <Pin className="w-3.5 h-3.5" />
                                  <span>Pin to top</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDuplicateChat(chat.id);
                                setMenuChatId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Duplicate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onExportChat(chat.id);
                                setMenuChatId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Export Markdown</span>
                            </button>

                            {folders.length > 0 && !chat.archived && (
                              <div className="my-1 py-1 border-y border-slate-100 dark:border-[#21262D]">
                                <div className="px-3 pb-1 text-[10px] font-medium text-slate-400">
                                  Move to folder
                                </div>
                                {chat.folderId && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onMoveChatToFolder(chat.id, null);
                                      setMenuChatId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-3 py-1 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
                                  >
                                    <span className="truncate">None (remove)</span>
                                  </button>
                                )}
                                {folders.map((folder) => (
                                  <button
                                    key={folder.id}
                                    type="button"
                                    onClick={() => {
                                      onMoveChatToFolder(chat.id, folder.id);
                                      setMenuChatId(null);
                                    }}
                                    className={`w-full flex items-center gap-2 px-3 py-1 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer ${
                                      chat.folderId === folder.id
                                        ? 'text-teal-700 dark:text-teal-400 font-medium'
                                        : 'text-slate-700 dark:text-slate-200'
                                    }`}
                                  >
                                    <FolderIcon className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{folder.name}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                onToggleArchive(chat.id);
                                setMenuChatId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
                            >
                              {chat.archived ? (
                                <>
                                  <ArchiveRestore className="w-3.5 h-3.5" />
                                  <span>Restore</span>
                                </>
                              ) : (
                                <>
                                  <Archive className="w-3.5 h-3.5" />
                                  <span>Archive</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteChat(chat.id);
                                setMenuChatId(null);
                              }}
                              className="w-full flex items-center gap-2 px-3 py-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Bottom workspace navigation */}
        <div className="border-t border-slate-200 dark:border-[#21262D] p-2.5 space-y-0.5">
          <button
            type="button"
            onClick={() => {
              onChangeView('compare');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeView === 'compare'
                ? 'bg-slate-200/80 dark:bg-[#161B22] text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-[#161B22]/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Columns2 className="w-4 h-4" />
              <span>Compare Models</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeView('providers');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeView === 'providers'
                ? 'bg-slate-200/80 dark:bg-[#161B22] text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-[#161B22]/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <KeyRound className="w-4 h-4" />
              <span>API Keys</span>
            </span>
            <span className="text-[11px] tabular text-slate-400 dark:text-slate-500">
              {connectedProviderCount} ready
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onChangeView('prompts');
              onCloseMobile();
            }}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeView === 'prompts'
                ? 'bg-slate-200/80 dark:bg-[#161B22] text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-[#161B22]/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4" />
              <span>System Prompts</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-[#161B22]/70 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4" />
            <span>Settings & Data</span>
          </button>
        </div>
      </aside>
    </>
  );
}
