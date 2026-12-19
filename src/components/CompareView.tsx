import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  Check,
  Copy,
  MessageSquarePlus,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { getModelLabel, getProviderMeta } from '../data/providers';
import type { CompareSlot, ProviderConfig, ProviderId } from '../types/workspace';
import { streamChatCompletion } from '../utils/api';
import { createId, estimateTokens, formatDuration } from '../utils/storage';
import { MarkdownRenderer } from './MarkdownRenderer';
import { ModelPicker } from './ModelPicker';

interface CompareViewProps {
  providerConfigs: Record<ProviderId, ProviderConfig>;
  workspaceGeminiReady: boolean;
  onOpenProviders: (focusProviderId?: ProviderId) => void;
  onPromoteToChat: (
    prompt: string,
    slot: CompareSlot,
    systemPrompt: string
  ) => void;
}

export function CompareView({
  providerConfigs,
  workspaceGeminiReady,
  onOpenProviders,
  onPromoteToChat,
}: CompareViewProps) {
  const [prompt, setPrompt] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [slots, setSlots] = useState<CompareSlot[]>([
    {
      id: 'slot-1',
      providerId: 'gemini-workspace',
      model: 'gemini-helium',
      content: '',
      thought: '',
      isStreaming: false,
    },
    {
      id: 'slot-2',
      providerId: 'gemini-workspace',
      model: 'gemini-3.5-flash-lite',
      content: '',
      thought: '',
      isStreaming: false,
    },
  ]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());

  const isRunning = slots.some((s) => s.isStreaming);

  const stopAll = () => {
    controllersRef.current.forEach((ctrl) => ctrl.abort());
    controllersRef.current.clear();
    setSlots((prev) => prev.map((s) => ({ ...s, isStreaming: false })));
  };

  const runCompare = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || isRunning) return;
    setLastPrompt(trimmed);

    // Reset all slot outputs
    setSlots((prev) =>
      prev.map((s) => ({
        ...s,
        content: '',
        thought: '',
        error: undefined,
        durationMs: undefined,
        isStreaming: true,
      }))
    );

    const tasks = slots.map(async (slot) => {
      const controller = new AbortController();
      controllersRef.current.set(slot.id, controller);
      const started = performance.now();

      try {
        await streamChatCompletion({
          providerId: slot.providerId,
          model: slot.model,
          providerConfig: providerConfigs[slot.providerId],
          messages: [{ role: 'user', content: trimmed }],
          systemPrompt: systemPrompt.trim() || undefined,
          signal: controller.signal,
          onDelta: (text) => {
            setSlots((prev) =>
              prev.map((item) =>
                item.id === slot.id
                  ? { ...item, content: item.content + text }
                  : item
              )
            );
          },
          onThought: (text) => {
            setSlots((prev) =>
              prev.map((item) =>
                item.id === slot.id
                  ? { ...item, thought: item.thought + text }
                  : item
              )
            );
          },
        });
        const elapsed = Math.round(performance.now() - started);
        setSlots((prev) =>
          prev.map((item) =>
            item.id === slot.id
              ? { ...item, isStreaming: false, durationMs: elapsed }
              : item
          )
        );
      } catch (err) {
        if (controller.signal.aborted) {
          setSlots((prev) =>
            prev.map((item) =>
              item.id === slot.id ? { ...item, isStreaming: false } : item
            )
          );
          return;
        }
        setSlots((prev) =>
          prev.map((item) =>
            item.id === slot.id
              ? {
                  ...item,
                  isStreaming: false,
                  error: err instanceof Error ? err.message : 'Request failed.',
                }
              : item
          )
        );
      } finally {
        controllersRef.current.delete(slot.id);
      }
    });

    await Promise.allSettled(tasks);
  };

  const addSlot = () => {
    if (slots.length >= 3) return;
    setSlots((prev) => [
      ...prev,
      {
        id: createId(),
        providerId: 'gemini-workspace',
        model: 'gemini-helium',
        content: '',
        thought: '',
        isStreaming: false,
      },
    ]);
  };

  const removeSlot = (id: string) => {
    if (slots.length <= 2) return;
    controllersRef.current.get(id)?.abort();
    controllersRef.current.delete(id);
    setSlots((prev) => prev.filter((s) => s.id !== id));
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="max-w-7xl mx-auto space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight font-display text-slate-900 dark:text-white">
                Compare Models Side by Side
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Send one prompt to two or three models in parallel and continue the best answer in a full conversation.
              </p>
            </div>
            {slots.length < 3 && (
              <button
                type="button"
                onClick={addSlot}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1C2128] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add 3rd model</span>
              </button>
            )}
          </div>

          <input
            type="text"
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            placeholder="Optional shared system prompt for all columns…"
            className="w-full px-3.5 py-2 rounded-lg border border-slate-200 dark:border-[#21262D] bg-slate-50/70 dark:bg-[#161B22]/70 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
          />

          <div
            className={`grid grid-cols-1 ${
              slots.length === 3 ? 'xl:grid-cols-3 lg:grid-cols-2' : 'lg:grid-cols-2'
            } gap-4 items-stretch`}
          >
            {slots.map((slot) => {
              const meta = getProviderMeta(slot.providerId);
              const label = getModelLabel(slot.providerId, slot.model, providerConfigs);
              return (
                <div
                  key={slot.id}
                  className="flex flex-col rounded-xl border border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#161B22]/60 min-h-[340px]"
                >
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-[#21262D]">
                    <ModelPicker
                      providerId={slot.providerId}
                      model={slot.model}
                      providerConfigs={providerConfigs}
                      workspaceGeminiReady={workspaceGeminiReady}
                      compact
                      onOpenProviders={onOpenProviders}
                      onSelect={(nextProvider, nextModel) => {
                        setSlots((prev) =>
                          prev.map((item) =>
                            item.id === slot.id
                              ? { ...item, providerId: nextProvider, model: nextModel }
                              : item
                          )
                        );
                      }}
                    />

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular">
                      {slot.durationMs ? <span>{formatDuration(slot.durationMs)}</span> : null}
                      {slot.content && !slot.isStreaming ? (
                        <>
                          <span>·</span>
                          <span>~{estimateTokens(slot.content)} tok</span>
                        </>
                      ) : null}
                      {slots.length > 2 && (
                        <button
                          type="button"
                          onClick={() => removeSlot(slot.id)}
                          className="ml-1 p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          aria-label="Remove column"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 p-4 overflow-y-auto">
                    {slot.error ? (
                      <div className="flex items-start gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/25 p-3 text-xs text-red-700 dark:text-red-300">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{slot.error}</span>
                      </div>
                    ) : slot.content || slot.thought || slot.isStreaming ? (
                      <MarkdownRenderer
                        content={slot.content}
                        thought={slot.thought}
                        isStreaming={slot.isStreaming}
                      />
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 text-center py-12">
                        {meta.shortName} · {label} output will appear here.
                      </div>
                    )}
                  </div>

                  {!slot.isStreaming && slot.content && (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-t border-slate-100 dark:border-[#21262D]">
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(slot.content);
                          setCopiedId(slot.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        {copiedId === slot.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-teal-600" />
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
                        onClick={() => onPromoteToChat(lastPrompt || prompt, slot, systemPrompt)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        <span>Open in Chat</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Shared compare composer */}
      <div className="px-4 sm:px-6 lg:px-8 pb-4 pt-2 border-t border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#0D1117]">
        <div className="max-w-4xl mx-auto flex items-end gap-2">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void runCompare();
              }
            }}
            rows={2}
            placeholder="Enter a prompt to test across all selected models simultaneously…"
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#161B22] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-none focus:outline-none focus:border-teal-600"
          />
          {isRunning ? (
            <button
              type="button"
              onClick={stopAll}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!prompt.trim()}
              onClick={() => void runCompare()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-teal-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <ArrowUp className="w-4 h-4" />
              <span>Run All</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
