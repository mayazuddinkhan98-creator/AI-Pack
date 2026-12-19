import type {
  ModelDefinition,
  PromptTemplate,
  ProviderConfig,
  ProviderId,
  ProviderMeta,
} from '../types/workspace';

export const PROVIDER_CATALOG: ProviderMeta[] = [
  {
    id: 'gemini-workspace',
    name: 'Gemini (Built-in)',
    shortName: 'Gemini',
    description: 'Pre-connected workspace models powered by the server environment with no API key setup required.',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    defaultBaseUrl: '',
    requiresKey: false,
    keyPlaceholder: '',
    isBuiltIn: true,
    defaultModels: [
      {
        id: 'gemini-helium',
        label: 'Gemini Helium',
        providerId: 'gemini-workspace',
        contextWindow: '1M',
        supportsVision: true,
        supportsThinking: true,
      },
      {
        id: 'gemini-3.5-flash-lite',
        label: 'Gemini 3.5 Flash Lite',
        providerId: 'gemini-workspace',
        contextWindow: '1M',
        supportsVision: true,
        supportsThinking: true,
      },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    shortName: 'OpenAI',
    description: 'Connect your OpenAI API key for GPT-4o, GPT-4o mini, and o3-mini reasoning models.',
    docsUrl: 'https://platform.openai.com/api-keys',
    defaultBaseUrl: 'https://api.openai.com/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
    defaultModels: [
      { id: 'gpt-4o', label: 'GPT-4o', providerId: 'openai', contextWindow: '128K', supportsVision: true },
      { id: 'gpt-4o-mini', label: 'GPT-4o mini', providerId: 'openai', contextWindow: '128K', supportsVision: true },
      { id: 'o3-mini', label: 'o3-mini', providerId: 'openai', contextWindow: '200K', supportsThinking: true },
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    shortName: 'Anthropic',
    description: 'Connect your Anthropic key for Claude 3.7 Sonnet, 3.5 Sonnet, and 3.5 Haiku.',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-ant-...',
    defaultModels: [
      { id: 'claude-3-7-sonnet-latest', label: 'Claude 3.7 Sonnet', providerId: 'anthropic', contextWindow: '200K', supportsVision: true, supportsThinking: true },
      { id: 'claude-3-5-sonnet-latest', label: 'Claude 3.5 Sonnet', providerId: 'anthropic', contextWindow: '200K', supportsVision: true },
      { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku', providerId: 'anthropic', contextWindow: '200K', supportsVision: true },
    ],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    shortName: 'OpenRouter',
    description: 'Access hundreds of open and commercial models through a single OpenRouter API key.',
    docsUrl: 'https://openrouter.ai/keys',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-or-v1-...',
    defaultModels: [
      { id: 'openai/gpt-4o', label: 'GPT-4o (via OpenRouter)', providerId: 'openrouter', contextWindow: '128K', supportsVision: true },
      { id: 'anthropic/claude-3.7-sonnet', label: 'Claude 3.7 Sonnet (OR)', providerId: 'openrouter', contextWindow: '200K', supportsVision: true },
      { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B Instruct', providerId: 'openrouter', contextWindow: '128K' },
      { id: 'deepseek/deepseek-r1', label: 'DeepSeek R1', providerId: 'openrouter', contextWindow: '128K', supportsThinking: true },
    ],
  },
  {
    id: 'groq',
    name: 'Groq',
    shortName: 'Groq',
    description: 'Ultra-fast inference for Llama and Mixtral open-weights models.',
    docsUrl: 'https://console.groq.com/keys',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    requiresKey: true,
    keyPlaceholder: 'gsk_...',
    defaultModels: [
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B Versatile', providerId: 'groq', contextWindow: '128K' },
      { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant', providerId: 'groq', contextWindow: '128K' },
      { id: 'mixtral-8x7b-32768', label: 'Mixtral 8x7B', providerId: 'groq', contextWindow: '32K' },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    shortName: 'DeepSeek',
    description: 'Direct access to DeepSeek Chat and DeepSeek Reasoner models.',
    docsUrl: 'https://platform.deepseek.com/api_keys',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
    defaultModels: [
      { id: 'deepseek-chat', label: 'DeepSeek Chat', providerId: 'deepseek', contextWindow: '64K' },
      { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner (R1)', providerId: 'deepseek', contextWindow: '64K', supportsThinking: true },
    ],
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    shortName: 'Mistral',
    description: 'Connect Mistral Large, Mistral Small, and Codestral.',
    docsUrl: 'https://console.mistral.ai/api-keys/',
    defaultBaseUrl: 'https://api.mistral.ai/v1',
    requiresKey: true,
    keyPlaceholder: '...',
    defaultModels: [
      { id: 'mistral-large-latest', label: 'Mistral Large', providerId: 'mistral', contextWindow: '128K' },
      { id: 'mistral-small-latest', label: 'Mistral Small', providerId: 'mistral', contextWindow: '128K' },
      { id: 'codestral-latest', label: 'Codestral', providerId: 'mistral', contextWindow: '256K' },
    ],
  },
  {
    id: 'custom',
    name: 'Custom / Ollama',
    shortName: 'Custom',
    description: 'Any OpenAI-compatible server such as Ollama, LM Studio, vLLM, or a self-hosted gateway.',
    docsUrl: 'https://ollama.com/',
    defaultBaseUrl: 'http://localhost:11434/v1',
    requiresKey: false,
    keyPlaceholder: 'Optional bearer token',
    defaultModels: [
      { id: 'llama3.2', label: 'llama3.2 (Ollama)', providerId: 'custom', isCustom: true },
    ],
  },
];

export const DEFAULT_PROVIDER_CONFIGS: Record<ProviderId, ProviderConfig> =
  PROVIDER_CATALOG.reduce((acc, meta) => {
    acc[meta.id] = {
      providerId: meta.id,
      apiKey: '',
      baseUrl: meta.defaultBaseUrl,
      enabled: Boolean(meta.isBuiltIn),
      customModels: [],
    };
    return acc;
  }, {} as Record<ProviderId, ProviderConfig>);

export const DEFAULT_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'tpl-default',
    name: 'Balanced Assistant',
    category: 'General',
    description: 'Clear, direct answers without fluff or unnecessary preamble.',
    content: 'You are a helpful, accurate, and thoughtful assistant. Give clear, well-structured responses. Use Markdown formatting when it improves readability, and state assumptions explicitly when information is ambiguous.',
    isBuiltIn: true,
  },
  {
    id: 'tpl-engineer',
    name: 'Software Engineer',
    category: 'Coding',
    description: 'Production-ready code, root-cause debugging, and concise trade-offs.',
    content: 'You are a pragmatic senior software engineer. Write clean, secure, typed code without unnecessary abstractions. Call out edge cases, explain trade-offs briefly, and provide runnable examples when helpful.',
    isBuiltIn: true,
  },
  {
    id: 'tpl-editor',
    name: 'Editorial Writer',
    category: 'Writing',
    description: 'Tightens prose, removes clichés, and preserves the author’s voice.',
    content: 'You are an experienced technical and editorial writer. Favor concrete nouns, active verbs, and short paragraphs. Eliminate filler phrases and preserve the author’s intended tone.',
    isBuiltIn: true,
  },
  {
    id: 'tpl-analyst',
    name: 'Data & SQL Analyst',
    category: 'Data',
    description: 'Structured reasoning, clean SQL queries, and metric sanity checks.',
    content: 'You are a careful data analyst. Break analytical problems into explicit steps, write readable SQL with comments only where logic is non-obvious, and flag potential sampling bias or missing dimensions.',
    isBuiltIn: true,
  },
  {
    id: 'tpl-tutor',
    name: 'Plain-Language Tutor',
    category: 'Learning',
    description: 'Builds intuition step by step with concrete analogies and checks.',
    content: 'You are a patient teacher. Explain complex ideas using simple everyday language first, build up to the precise mechanics, and include a short concrete example or self-check question.',
    isBuiltIn: true,
  },
];

export const STARTER_PROMPTS = [
  {
    title: 'Debug a race condition',
    description: 'Walk through async React state updates and cancellation',
    prompt: 'Explain the most common causes of race conditions in React data-fetching effects and show a clean TypeScript pattern using AbortController to prevent stale responses.',
  },
  {
    title: 'Compare SQL window functions',
    description: 'ROW_NUMBER, RANK, and DENSE_RANK with examples',
    prompt: 'Give a crisp comparison of ROW_NUMBER(), RANK(), and DENSE_RANK() in PostgreSQL with a single sample table and output showing where they differ.',
  },
  {
    title: 'Tighten a product brief',
    description: 'Rewrite rough notes into a clear one-page memo',
    prompt: 'Turn a messy product feature pitch into a sharp one-page memo structure with sections for Problem, Proposed Scope, Open Questions, and Success Metrics. Include brief tips for keeping each section under 4 sentences.',
  },
  {
    title: 'Design a local-first schema',
    description: 'Trade-offs between IndexedDB and localStorage',
    prompt: 'Compare localStorage and IndexedDB for storing chat histories with attachments in a browser app. Recommend a pragmatic migration boundary and outline backup/export considerations.',
  },
];

export function getProviderMeta(providerId: ProviderId): ProviderMeta {
  return PROVIDER_CATALOG.find((p) => p.id === providerId) || PROVIDER_CATALOG[0];
}

export function isProviderReady(
  providerId: ProviderId,
  configs: Record<ProviderId, ProviderConfig>,
  workspaceGeminiReady: boolean
): boolean {
  if (providerId === 'gemini-workspace') return workspaceGeminiReady;
  const cfg = configs[providerId];
  if (!cfg) return false;
  if (providerId === 'custom') return Boolean(cfg.baseUrl.trim());
  return Boolean(cfg.apiKey.trim());
}

export function getProviderModels(
  providerId: ProviderId,
  configs: Record<ProviderId, ProviderConfig>
): ModelDefinition[] {
  const meta = getProviderMeta(providerId);
  const cfg = configs[providerId];
  const customs = cfg?.customModels || [];
  const seen = new Set<string>();
  const combined: ModelDefinition[] = [];

  for (const m of [...meta.defaultModels, ...customs]) {
    if (!seen.has(m.id)) {
      seen.add(m.id);
      combined.push(m);
    }
  }
  return combined;
}

export function getModelLabel(
  providerId: ProviderId,
  modelId: string,
  configs: Record<ProviderId, ProviderConfig>
): string {
  const models = getProviderModels(providerId, configs);
  return models.find((m) => m.id === modelId)?.label || modelId;
}

export function findModelDefinition(
  providerId: ProviderId,
  modelId: string,
  configs: Record<ProviderId, ProviderConfig>
): ModelDefinition | undefined {
  return getProviderModels(providerId, configs).find((m) => m.id === modelId);
}
