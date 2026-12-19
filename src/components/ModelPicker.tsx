import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, KeyRound, Search } from 'lucide-react';
import {
  getModelLabel,
  getProviderMeta,
  getProviderModels,
  isProviderReady,
  PROVIDER_CATALOG,
} from '../data/providers';
import type { ProviderConfig, ProviderId } from '../types/workspace';

interface ModelPickerProps {
  providerId: ProviderId;
  model: string;
  providerConfigs: Record<ProviderId, ProviderConfig>;
  workspaceGeminiReady: boolean;
  onSelect: (providerId: ProviderId, model: string) => void;
  onOpenProviders: (focusProviderId?: ProviderId) => void;
  compact?: boolean;
  align?: 'left' | 'right';
}

export function ModelPicker({
  providerId,
  model,
  providerConfigs,
  workspaceGeminiReady,
  onSelect,
  onOpenProviders,
  compact = false,
  align = 'left',
}: ModelPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    requestAnimationFrame(() => searchRef.current?.focus());
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const currentMeta = getProviderMeta(providerId);
  const currentLabel = getModelLabel(providerId, model, providerConfigs);
  const currentReady = isProviderReady(providerId, providerConfigs, workspaceGeminiReady);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROVIDER_CATALOG.map((meta) => {
      const ready = isProviderReady(meta.id, providerConfigs, workspaceGeminiReady);
      const models = getProviderModels(meta.id, providerConfigs).filter((m) => {
        if (!q) return true;
        return (
          m.label.toLowerCase().includes(q) ||
          m.id.toLowerCase().includes(q) ||
          meta.name.toLowerCase().includes(q)
        );
      });
      return { meta, ready, models };
    }).filter((g) => g.models.length > 0);
  }, [query, providerConfigs, workspaceGeminiReady]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] hover:bg-slate-50 dark:hover:bg-[#1C2128] text-slate-900 dark:text-[#E6EDF3] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-1.5 text-sm'
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className="font-medium truncate max-w-[180px] sm:max-w-[230px]">
          {currentLabel}
        </span>
        {!compact && (
          <>
            <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
              {currentMeta.shortName}
              {!currentReady ? ' (no key)' : ''}
            </span>
          </>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div
          className={`absolute top-full mt-1.5 z-50 w-[300px] sm:w-[340px] rounded-xl border border-slate-200 dark:border-[#30363D] bg-white dark:bg-[#161B22] shadow-lg overflow-hidden ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          role="listbox"
        >
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100 dark:border-[#21262D]">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search models or providers…"
              className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="max-h-[340px] overflow-y-auto p-1.5 space-y-2">
            {grouped.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching models found.
              </div>
            ) : (
              grouped.map(({ meta, ready, models }) => (
                <div key={meta.id}>
                  <div className="flex items-center justify-between px-2.5 py-1">
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {meta.name}
                    </span>
                    {!ready && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onOpenProviders(meta.id);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Add key</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    {models.map((m) => {
                      const active = m.providerId === providerId && m.id === model;
                      return (
                        <button
                          key={`${meta.id}:${m.id}`}
                          type="button"
                          onClick={() => {
                            if (!ready) {
                              setOpen(false);
                              onOpenProviders(meta.id);
                              return;
                            }
                            onSelect(meta.id, m.id);
                            setOpen(false);
                            setQuery('');
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                            active
                              ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-900 dark:text-teal-100'
                              : ready
                                ? 'hover:bg-slate-100 dark:hover:bg-[#21262D] text-slate-800 dark:text-slate-200'
                                : 'opacity-60 hover:opacity-90 hover:bg-slate-50 dark:hover:bg-[#1C2128] text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">{m.label}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                              {m.id}
                              {m.contextWindow ? ` · ${m.contextWindow}` : ''}
                            </div>
                          </div>
                          {active && (
                            <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-slate-100 dark:border-[#21262D] p-1.5 bg-slate-50/70 dark:bg-[#0D1117]/60">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenProviders();
              }}
              className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#21262D] transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Manage API keys & custom models</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
