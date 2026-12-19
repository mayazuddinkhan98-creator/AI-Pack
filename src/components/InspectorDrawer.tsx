import { Download, X } from 'lucide-react';
import type {
  Conversation,
  PromptTemplate,
  ThinkingLevel,
} from '../types/workspace';
import { estimateTokens } from '../utils/storage';

interface InspectorDrawerProps {
  isOpen: boolean;
  conversation: Conversation;
  promptTemplates: PromptTemplate[];
  onClose: () => void;
  onUpdateConversation: (patch: Partial<Conversation>) => void;
  onExportMarkdown: () => void;
  onExportJson: () => void;
}

export function InspectorDrawer({
  isOpen,
  conversation,
  promptTemplates,
  onClose,
  onUpdateConversation,
  onExportMarkdown,
  onExportJson,
}: InspectorDrawerProps) {
  if (!isOpen) return null;

  const totalTokens = conversation.messages.reduce(
    (sum, m) => sum + estimateTokens(m.content) + estimateTokens(m.thought || ''),
    estimateTokens(conversation.systemPrompt)
  );
  const modelsUsed = Array.from(
    new Set(
      conversation.messages
        .filter((m) => m.role === 'assistant' && m.model)
        .map((m) => m.model!)
    )
  );

  const isGemini = conversation.providerId === 'gemini-workspace';

  return (
    <aside className="fixed lg:static inset-y-0 right-0 z-40 w-[300px] shrink-0 flex flex-col border-l border-slate-200 dark:border-[#21262D] bg-[#F7F8FA] dark:bg-[#010409] overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-[#21262D]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          Conversation Settings
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#21262D] cursor-pointer"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-6 flex-1">
        {/* System prompt */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="chat-system-prompt"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              System Prompt
            </label>
            <select
              value=""
              onChange={(e) => {
                const tpl = promptTemplates.find((t) => t.id === e.target.value);
                if (tpl) {
                  onUpdateConversation({ systemPrompt: tpl.content });
                }
              }}
              className="text-[11px] bg-transparent text-teal-700 dark:text-teal-400 font-medium focus:outline-none cursor-pointer"
              aria-label="Load template"
            >
              <option value="">Load template…</option>
              {promptTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <textarea
            id="chat-system-prompt"
            rows={5}
            value={conversation.systemPrompt}
            onChange={(e) => onUpdateConversation({ systemPrompt: e.target.value })}
            placeholder="Optional instructions sent on every turn…"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-y focus:outline-none focus:border-teal-600"
          />
        </div>

        {/* Model parameters */}
        <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-[#21262D]">
          <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Generation Parameters
          </h3>

          {isGemini ? (
            <div className="space-y-1.5">
              <label
                htmlFor="inspector-thinking"
                className="text-xs text-slate-500 dark:text-slate-400"
              >
                Reasoning depth
              </label>
              <select
                id="inspector-thinking"
                value={conversation.thinkingLevel}
                onChange={(e) =>
                  onUpdateConversation({ thinkingLevel: e.target.value as ThinkingLevel })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600 cursor-pointer"
              >
                <option value="minimal">Minimal (fastest)</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High (deepest)</option>
              </select>
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="inspector-temp" className="text-slate-500 dark:text-slate-400">
                    Temperature
                  </label>
                  <span className="font-mono tabular text-slate-700 dark:text-slate-300">
                    {conversation.temperature.toFixed(1)}
                  </span>
                </div>
                <input
                  id="inspector-temp"
                  type="range"
                  min="0"
                  max="1.5"
                  step="0.1"
                  value={conversation.temperature}
                  onChange={(e) =>
                    onUpdateConversation({ temperature: Number(e.target.value) })
                  }
                  className="w-full accent-teal-700 dark:accent-teal-500"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="inspector-max" className="text-slate-500 dark:text-slate-400">
                    Max output tokens
                  </label>
                  <span className="font-mono tabular text-slate-700 dark:text-slate-300">
                    {conversation.maxTokens}
                  </span>
                </div>
                <input
                  id="inspector-max"
                  type="number"
                  min={256}
                  max={32768}
                  step={256}
                  value={conversation.maxTokens}
                  onChange={(e) =>
                    onUpdateConversation({
                      maxTokens: Math.max(256, Number(e.target.value) || 4096),
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs font-mono tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                />
              </div>
            </>
          )}
        </div>

        {/* Summary facts */}
        <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-[#21262D]">
          <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Summary
          </h3>
          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Messages</dt>
              <dd className="tabular font-medium text-slate-800 dark:text-slate-200">
                {conversation.messages.length}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500 dark:text-slate-400">Est. context tokens</dt>
              <dd className="tabular font-medium text-slate-800 dark:text-slate-200">
                ~{totalTokens.toLocaleString()}
              </dd>
            </div>
            {modelsUsed.length > 0 && (
              <div className="pt-1">
                <dt className="text-slate-500 dark:text-slate-400 mb-1">Models used</dt>
                <dd className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-words">
                  {modelsUsed.join(', ')}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Export */}
        <div className="space-y-2 pt-4 border-t border-slate-200 dark:border-[#21262D]">
          <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Export Conversation
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportMarkdown}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
