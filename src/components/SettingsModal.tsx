import { useRef, useState } from 'react';
import { Download, Moon, Sun, Trash2, Upload, X } from 'lucide-react';
import type { ThemeMode } from '../types/workspace';

interface SettingsModalProps {
  isOpen: boolean;
  theme: ThemeMode;
  conversationCount: number;
  onClose: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (file: File) => Promise<void>;
  onClearData: (includeKeys: boolean) => void;
}

export function SettingsModal({
  isOpen,
  theme,
  conversationCount,
  onClose,
  onChangeTheme,
  onExportWorkspace,
  onImportWorkspace,
  onClearData,
}: SettingsModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmClear, setConfirmClear] = useState<'none' | 'chats' | 'all'>('none');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 dark:bg-black/70"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings and Data"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-[#21262D]">
          <h2 className="text-base font-semibold font-display text-slate-900 dark:text-white">
            Settings & Data
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Theme */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Appearance
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Switch between light and dark workspace themes.
              </div>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-[#21262D]">
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#21262D] text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          {/* Backup & Restore */}
          <div className="pt-5 border-t border-slate-200 dark:border-[#21262D] space-y-3">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Backup & Portability
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {conversationCount} local conversation{conversationCount === 1 ? '' : 's'}. Export includes chats, folders, and system prompts (API keys are excluded for safety).
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onExportWorkspace}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#21262D] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Backup JSON</span>
              </button>

              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    await onImportWorkspace(file);
                    setStatusMsg('Backup imported and merged.');
                  } catch (err) {
                    setStatusMsg(err instanceof Error ? err.message : 'Import failed.');
                  }
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#21262D] cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Backup JSON</span>
              </button>
            </div>
            {statusMsg && (
              <p className="text-xs text-teal-700 dark:text-teal-400">{statusMsg}</p>
            )}
          </div>

          {/* Shortcuts */}
          <div className="pt-5 border-t border-slate-200 dark:border-[#21262D] space-y-2">
            <div className="text-sm font-medium text-slate-900 dark:text-white">
              Keyboard Shortcuts
            </div>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex justify-between">
                <span>New conversation</span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-[#30363D] font-mono text-[11px]">
                  Ctrl / Cmd + K
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>Send message</span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-[#30363D] font-mono text-[11px]">
                  Enter
                </kbd>
              </div>
              <div className="flex justify-between">
                <span>New line in composer</span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-[#0D1117] border border-slate-200 dark:border-[#30363D] font-mono text-[11px]">
                  Shift + Enter
                </kbd>
              </div>
            </div>
          </div>

          {/* Clear data */}
          <div className="pt-5 border-t border-slate-200 dark:border-[#21262D] space-y-3">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-white">
                Local Storage Reset
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Remove locally stored conversations or wipe both chats and API keys.
              </div>
            </div>

            {confirmClear === 'none' ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear('chats')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear chats</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear('all')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Reset everything (incl. keys)</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25">
                <span className="text-xs text-red-800 dark:text-red-200 mr-auto">
                  {confirmClear === 'all'
                    ? 'Delete all chats, folders, prompts, and saved API keys?'
                    : 'Delete all local conversations and folders?'}
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmClear('none')}
                  className="px-2.5 py-1 rounded text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-[#21262D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearData(confirmClear === 'all');
                    setConfirmClear('none');
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
                >
                  Confirm
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
