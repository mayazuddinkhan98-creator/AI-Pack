import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { PromptTemplate } from '../types/workspace';
import { createId } from '../utils/storage';

interface PromptsViewProps {
  templates: PromptTemplate[];
  onSaveTemplates: (next: PromptTemplate[]) => void;
  onStartChatWithTemplate: (template: PromptTemplate) => void;
  onApplyToActiveChat: (template: PromptTemplate) => void;
  hasActiveChat: boolean;
}

export function PromptsView({
  templates,
  onSaveTemplates,
  onStartChatWithTemplate,
  onApplyToActiveChat,
  hasActiveChat,
}: PromptsViewProps) {
  const [editing, setEditing] = useState<PromptTemplate | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('All');

  const categories = ['All', ...Array.from(new Set(templates.map((t) => t.category)))];
  const visible =
    filterCategory === 'All'
      ? templates
      : templates.filter((t) => t.category === filterCategory);

  const handleSaveEdit = () => {
    if (!editing || !editing.name.trim() || !editing.content.trim()) return;
    const exists = templates.some((t) => t.id === editing.id);
    const cleaned: PromptTemplate = {
      ...editing,
      name: editing.name.trim(),
      category: editing.category.trim() || 'Custom',
      description: editing.description.trim() || 'Reusable system instruction.',
      content: editing.content.trim(),
    };
    const next = exists
      ? templates.map((t) => (t.id === cleaned.id ? cleaned : t))
      : [cleaned, ...templates];
    onSaveTemplates(next);
    setEditing(null);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight font-display text-slate-900 dark:text-white">
              System Prompts
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Reusable roles and instruction templates you can apply to any conversation or model.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setEditing({
                id: createId(),
                name: '',
                category: 'Custom',
                description: '',
                content: '',
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-teal-500 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Prompt</span>
          </button>
        </div>

        {/* Filter segmented tabs */}
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filterCategory === cat
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                  : 'bg-slate-100 dark:bg-[#161B22] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {editing && (
          <div className="rounded-xl border border-teal-600/60 dark:border-teal-500/60 bg-white dark:bg-[#161B22] p-5 space-y-4">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {templates.some((t) => t.id === editing.id) ? 'Edit System Prompt' : 'Create System Prompt'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Name</label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  placeholder="e.g. Architecture Reviewer"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Category</label>
                <input
                  type="text"
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  placeholder="Coding, Writing, Research…"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Short description</label>
              <input
                type="text"
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="When to use this prompt"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-400">Instruction text</label>
              <textarea
                rows={4}
                value={editing.content}
                onChange={(e) => setEditing({ ...editing, content: e.target.value })}
                placeholder="You are a…"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#30363D] bg-white dark:bg-[#0D1117] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-600"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#21262D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!editing.name.trim() || !editing.content.trim()}
                onClick={handleSaveEdit}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-teal-600 text-white text-xs font-medium hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-40 cursor-pointer"
              >
                Save Prompt
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between p-5 rounded-xl border border-slate-200 dark:border-[#21262D] bg-white dark:bg-[#161B22]/60 space-y-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {tpl.category}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditing(tpl)}
                      className="p-1 rounded text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                      aria-label={`Edit ${tpl.name}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveTemplates(templates.filter((t) => t.id !== tpl.id))}
                      className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                      aria-label={`Delete ${tpl.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {tpl.name}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {tpl.description}
                </p>
                <p className="pt-1 text-xs font-mono text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed">
                  {tpl.content}
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2 border-t border-slate-100 dark:border-[#21262D]">
                <button
                  type="button"
                  onClick={() => onStartChatWithTemplate(tpl)}
                  className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Start chat
                </button>
                {hasActiveChat && (
                  <>
                    <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => onApplyToActiveChat(tpl)}
                      className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
                    >
                      Apply to current chat
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
