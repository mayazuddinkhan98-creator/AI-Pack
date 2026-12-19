import type {
  Attachment,
  ProviderConfig,
  ProviderId,
  ThinkingLevel,
} from '../types/workspace';

export interface HealthResponse {
  ok: boolean;
  workspaceGeminiConfigured: boolean;
  geminiModels: Array<{ id: string; label: string }>;
}

export interface TestProviderResponse {
  ok: boolean;
  message?: string;
  error?: string;
  models?: string[];
}

export interface StreamChatParams {
  providerId: ProviderId;
  model: string;
  providerConfig?: ProviderConfig;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Attachment[];
  }>;
  systemPrompt?: string;
  thinkingLevel?: ThinkingLevel;
  temperature?: number;
  maxTokens?: number;
  signal: AbortSignal;
  onDelta: (text: string) => void;
  onThought?: (text: string) => void;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/health');
  if (!response.ok) {
    throw new Error('Could not reach workspace server.');
  }
  return (await response.json()) as HealthResponse;
}

export async function testProviderConnection(
  providerId: ProviderId,
  apiKey: string,
  baseUrl: string
): Promise<TestProviderResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey.trim() && providerId !== 'gemini-workspace') {
    headers['x-provider-api-key'] = apiKey.trim();
  }

  const response = await fetch('/api/providers/test', {
    method: 'POST',
    headers,
    body: JSON.stringify({ providerId, baseUrl }),
  });

  const data = (await response.json()) as TestProviderResponse;
  if (!response.ok) {
    return { ok: false, error: data.error || `HTTP ${response.status}` };
  }
  return data;
}

export async function streamChatCompletion({
  providerId,
  model,
  providerConfig,
  messages,
  systemPrompt,
  thinkingLevel,
  temperature,
  maxTokens,
  signal,
  onDelta,
  onThought,
}: StreamChatParams): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (providerId !== 'gemini-workspace' && providerConfig?.apiKey?.trim()) {
    headers['x-provider-api-key'] = providerConfig.apiKey.trim();
  }

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      providerId,
      model,
      messages,
      systemPrompt,
      baseUrl: providerConfig?.baseUrl,
      thinkingLevel,
      temperature,
      maxTokens,
    }),
  });

  if (!response.ok || !response.body) {
    let errMsg = `Request failed with HTTP ${response.status}`;
    try {
      const json = (await response.json()) as { error?: string };
      if (json.error) errMsg = json.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errMsg);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const chunk of events) {
      const lines = chunk.split('\n');
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payloadStr = line.slice(5).trim();
        if (!payloadStr) continue;
        let evt: { type?: string; text?: string; error?: string };
        try {
          evt = JSON.parse(payloadStr) as { type?: string; text?: string; error?: string };
        } catch {
          continue;
        }
        if (evt.type === 'delta' && evt.text) {
          onDelta(evt.text);
        } else if (evt.type === 'thought' && evt.text && onThought) {
          onThought(evt.text);
        } else if (evt.type === 'error') {
          throw new Error(evt.error || 'Upstream provider error.');
        }
      }
    }
  }
}
