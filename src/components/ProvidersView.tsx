import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { isProviderReady, PROVIDER_CATALOG } from '../data/providers';
import type { ModelDefinition, ProviderConfig, ProviderId } from '../types/workspace';
import { testProviderConnection } from '../utils/api';

interface ProvidersViewProps {
  providerConfigs: Record<ProviderId, ProviderConfig>;
  workspaceGeminiReady: boolean;
  initialFocusProviderId?: ProviderId | null;
  onUpdateProvider: (providerId: ProviderId, patch: Partial<ProviderConfig>) => void;
  onAddCustomModel: (providerId: ProviderId, model: ModelDefinition) => void;
  onRemoveCustomModel: (providerId: ProviderId, modelId: string) => void;
  onStartChatWithModel: (providerId: ProviderId, modelId: string) => void;
}

export function ProvidersView({
  providerConfigs,
  workspaceGeminiReady,
  initialFocusProviderId,
  onUpdateProvider,
  onAddCustomModel,
  onRemoveCustomModel,
  onStartChatWithModel,
}: ProvidersViewProps) {
  const [expandedId, setExpandedId] = useState<ProviderId>(
    initialFocusProviderId && initialFocusProviderId !== 'gemini-workspace'
      ? initialFocusProviderId
      : 'openai'
  );
  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [testingId, setTestingId] = useState<ProviderId | null>(null);
  const [newModelId, setNewModelId] = useState('');
  const [newModelLabel, setNewModelLabel] = useState('');

  const handleTest = async (providerId: ProviderId) => {
    const cfg = providerConfigs[providerId];
    setTestingId(providerId);
    try {
      const result = await testProviderConnection(providerId, cfg.apiKey, cfg.baseUrl);
      onUpdateProvider(providerId, {
        lastTestedAt: Date.now(),
        lastTestStatus: result.ok ? 'ok' : 'error',
        lastTestMessage: result.ok
          ? result.message || 'Connected successfully.'
          : result.error || 'Connection failed.',
        syncedModels: result.ok && Array.isArray(result.models) ? result.models : cfg.syncedModels,
      });
    } catch (err) {
      onUpdateProvider(providerId, {
        lastTestedAt: Date.now(),
        lastTestStatus: 'error',
        lastTestMessage: err instanceof Error ? err.message : 'Connection check failed.',
      });
    } finally {
      setTestingId(null);
    }
  };

  const handleAddModel = (providerId: ProviderId) => {
    const trimmedId = newModelId.trim();
    if (!trimmedId) return;
    onAddCustomModel(providerId, {
      id: trimmedId,
      label: newModelLabel.trim() || trimmedId,
      providerId,
      isCustom: true,
    });
    setNewModelId('');
    setNewModelLabel('');
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight font-display text-slate-900 dark:text-white">
            API Keys & Providers
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Connect your own keys for commercial APIs or point to any OpenAI-compatible local server like Ollama, LM Studio, or vLLM.
          </p>
        </div>

        <div className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-[#21262D] bg-slate-50/70 dark:bg-[#161B22]/60 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Local-only key storage.
            </span>{' '}
            Your external API keys are saved only in this browser’s localStorage and forwarded per-request through the relay endpoint. Keys are never logged, persisted on the server, or included in exported workspace backups.
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#21262D] rounded-xl border border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#161B22]/60 overflow-hidden">
          {PROVIDER_CATALOG.map((meta) => {
            const cfg = providerConfigs[meta.id];
            const ready = isProviderReady(meta.id, providerConfigs, workspaceGeminiReady);
            const isExpanded = expandedId === meta.id;
            const isTesting = testingId === meta.id;
            const isRevealed = Boolean(revealedKeys[meta.id]);

            return (
              <div key={meta.id} className="transition-colors">
                <button
                  type="button"
                  onClick={() => setExpandedId(meta.id)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/80 dark:hover:bg-[#1C2128]/70 transition-colors cursor-pointer"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">
                        {meta.name}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          ready
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {meta.isBuiltIn
                          ? ready
                            ? 'Built-in & ready'
                            : 'Not configured'
                          : ready
                            ? 'Connected'
                            : 'Not connected'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {meta.description}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                    {isExpanded ? 'Hide' : 'Configure'}
                  </span>
                </button>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-[#21262D] bg-slate-50/40 dark:bg-[#0D1117]/40 space-y-4">
                    {meta.isBuiltIn ? (
                      <div className="space-y-3">
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                          {workspaceGeminiReady
                            ? 'These workspace models run through the server environment automatically—no key entry needed.'
                            : 'No server-side key is currently active. Configure it in the host environment or connect any external provider below.'}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {meta.defaultModels.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onStartChatWithModel(meta.id, m.id)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-teal-600 dark:hover:border-teal-500 transition-colors cursor-pointer"
                            >
                              Chat with {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* API Key */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor={`key-${meta.id}`}
                              className="text-xs font-medium text-slate-700 dark:text-slate-300"
                            >
                              API key {meta.id === 'custom' ? '(optional)' : ''}
                            </label>
                            <a
                              href={meta.docsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-teal-700 dark:text-teal-400 hover:underline"
                            >
                              <span>Get key</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <input
                                id={`key-${meta.id}`}
                                type={isRevealed ? 'text' : 'password'}
                                value={cfg.apiKey}
                                onChange={(e) =>
                                  onUpdateProvider(meta.id, {
                                    apiKey: e.target.value,
                                    enabled: Boolean(e.target.value.trim()) || meta.id === 'custom',
                                  })
                                }
                                placeholder={meta.keyPlaceholder}
                                autoComplete="off"
                                spellCheck={false}
                                className="w-full pr-9 pl-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedKeys((prev) => ({
                                    ...prev,
                                    [meta.id]: !prev[meta.id],
                                  }))
                                }
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                aria-label={isRevealed ? 'Hide key' : 'Show key'}
                              >
                                {isRevealed ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            {cfg.apiKey && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateProvider(meta.id, {
                                    apiKey: '',
                                    lastTestStatus: undefined,
                                    lastTestMessage: undefined,
                                  })
                                }
                                className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-[#30363D] text-xs text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                title="Clear saved key"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Base URL for custom / Ollama */}
                        {meta.id === 'custom' && (
                          <div className="space-y-1.5">
                            <label
                              htmlFor="custom-base-url"
                              className="text-xs font-medium text-slate-700 dark:text-slate-300"
                            >
                              OpenAI-compatible Base URL
                            </label>
                            <input
                              id="custom-base-url"
                              type="text"
                              value={cfg.baseUrl}
                              onChange={(e) =>
                                onUpdateProvider(meta.id, {
                                  baseUrl: e.target.value,
                                  enabled: Boolean(e.target.value.trim()),
                                })
                              }
                              placeholder="http://localhost:11434/v1"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/25 focus:border-teal-600"
                            />
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Examples: <span className="font-mono">http://localhost:11434/v1</span> (Ollama),{' '}
                              <span className="font-mono">http://localhost:1234/v1</span> (LM Studio). Note: cloud-hosted instances cannot reach your personal localhost unless exposed via HTTPS tunnel.
                            </p>
                          </div>
                        )}

                        {/* Test connection */}
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            disabled={isTesting || (meta.id !== 'custom' && !cfg.apiKey.trim())}
                            onClick={() => void handleTest(meta.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                          >
                            {isTesting ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Testing…</span>
                              </>
                            ) : (
                              <span>Test Connection</span>
                            )}
                          </button>

                          {cfg.lastTestMessage && (
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs ${
                                cfg.lastTestStatus === 'ok'
                                  ? 'text-teal-700 dark:text-teal-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {cfg.lastTestStatus === 'ok' ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span>{cfg.lastTestMessage}</span>
                            </span>
                          )}
                        </div>

                        {/* Models list & custom model entry */}
                        <div className="pt-2 border-t border-slate-200/70 dark:border-[#21262D] space-y-2.5">
                          <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            Available models
                          </div>
                          <div className="divide-y divide-slate-200/60 dark:divide-[#21262D] rounded-lg border border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#0D1117]">
                            {meta.defaultModels.map((m) => (
                              <div
                                key={m.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="font-medium text-slate-800 dark:text-slate-200">
                                    {m.label}
                                  </span>
                                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                                    {m.id}
                                  </span>
                                </div>
                                {ready && (
                                  <button
                                    type="button"
                                    onClick={() => onStartChatWithModel(meta.id, m.id)}
                                    className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
                                  >
                                    Chat
                                  </button>
                                )}
                              </div>
                            ))}
                            {cfg.customModels.map((m) => (
                              <div
                                key={m.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <span className="font-medium text-slate-800 dark:text-slate-200">
                                    {m.label}
                                  </span>
                                  <span className="ml-2 font-mono text-[11px] text-slate-400">
                                    {m.id}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {ready && (
                                    <button
                                      type="button"
                                      onClick={() => onStartChatWithModel(meta.id, m.id)}
                                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                                    >
                                      Chat
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onRemoveCustomModel(meta.id, m.id)}
                                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                                    aria-label={`Remove ${m.id}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Add custom model ID */}
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={newModelId}
                              onChange={(e) => setNewModelId(e.target.value)}
                              placeholder="Model ID (e.g. gpt-4.1, qwen2.5:14b)"
                              className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
                            />
                            <input
                              type="text"
                              value={newModelLabel}
                              onChange={(e) => setNewModelLabel(e.target.value)}
                              placeholder="Display name (optional)"
                              className="sm:w-44 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
                            />
                            <button
                              type="button"
                              disabled={!newModelId.trim()}
                              onClick={() => handleAddModel(meta.id)}
                              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#161B22] text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#21262D] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add model</span>
                            </button>
                          </div>

                          {/* Quick add from synced models */}
                          {cfg.syncedModels && cfg.syncedModels.length > 0 && (
                            <div className="pt-1 space-y-1.5">
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                Discovered from endpoint (click to add):
                              </div>
                              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                                {cfg.syncedModels.slice(0, 24).map((id) => (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() =>
                                      onAddCustomModel(meta.id, {
                                        id,
                                        label: id,
                                        providerId: meta.id,
                                        isCustom: true,
                                      })
                                    }
                                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] text-[11px] font-mono text-slate-700 dark:text-slate-300 hover:border-teal-600 dark:hover:border-teal-500 cursor-pointer"
                                  >
                                    + {id}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
