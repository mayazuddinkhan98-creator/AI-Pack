import dotenv from 'dotenv';
dotenv.config();

import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Initialize shared server-side Gemini client using GEMINI_API_KEY
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

type ProviderId =
  | 'gemini-workspace'
  | 'openai'
  | 'anthropic'
  | 'openrouter'
  | 'groq'
  | 'deepseek'
  | 'mistral'
  | 'custom';

interface IncomingAttachment {
  id: string;
  name: string;
  mimeType: string;
  kind: 'image' | 'text';
  data: string; // base64 (without data URL prefix) for images, plain text for text files
  size: number;
}

interface IncomingMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  attachments?: IncomingAttachment[];
}

interface ChatRequestBody {
  providerId: ProviderId;
  model: string;
  messages: IncomingMessage[];
  systemPrompt?: string;
  baseUrl?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  temperature?: number;
  maxTokens?: number;
}

const PROVIDER_BASE_URLS: Record<Exclude<ProviderId, 'gemini-workspace' | 'custom'>, string> = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  openrouter: 'https://openrouter.ai/api/v1',
  groq: 'https://api.groq.com/openai/v1',
  deepseek: 'https://api.deepseek.com/v1',
  mistral: 'https://api.mistral.ai/v1',
};

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-helium',
  'gemini-3.5-flash-lite',
]);

function validateExternalUrl(rawUrl: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Please enter a valid http:// or https:// base URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// endpoints are allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  const blockedHosts = new Set([
    '169.254.169.254',
    'metadata.google.internal',
    'metadata',
    '0.0.0.0',
  ]);
  if (blockedHosts.has(host) || host.endsWith('.internal')) {
    return { ok: false, error: 'This endpoint hostname is not permitted.' };
  }

  return { ok: true, url: trimmed };
}

function sendSse(res: Response, payload: Record<string, unknown>) {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

function formatTextWithFileAttachments(content: string, attachments?: IncomingAttachment[]): string {
  const textFiles = (attachments || []).filter((a) => a.kind === 'text' && a.data);
  if (textFiles.length === 0) return content;

  const fileBlocks = textFiles
    .map((file) => `<file name="${file.name.replace(/"/g, '')}">\n${file.data}\n</file>`)
    .join('\n\n');

  return content ? `${content}\n\n${fileBlocks}` : fileBlocks;
}

function extractSafeErrorMessage(status: number, rawBody: string, providerLabel: string): string {
  if (status === 401 || status === 403) {
    return `Authentication failed with ${providerLabel}. Please double-check your API key in API Keys.`;
  }
  if (status === 429) {
    return `${providerLabel} rate limit or quota reached. Wait a moment or check your billing plan.`;
  }
  try {
    const parsed = JSON.parse(rawBody) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const msg =
      typeof parsed.error === 'string'
        ? parsed.error
        : parsed.error?.message || parsed.message;
    if (msg && typeof msg === 'string') {
      return `${providerLabel}: ${msg.slice(0, 280)}`;
    }
  } catch {
    // Non-JSON response
  }
  return `${providerLabel} returned HTTP ${status}. Check your model ID, API key, and endpoint URL.`;
}

function getGeminiFriendlyError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('401') || message.includes('403')) {
    return 'Workspace Gemini key is invalid or unauthorized. Please check Settings > Secrets.';
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return 'Workspace Gemini quota reached (429). Please wait briefly or select a billing-enabled key in Settings > Secrets.';
  }
  if (message.includes('NOT_FOUND') || message.includes('404')) {
    return 'Selected Gemini model was not found. Try switching to Gemini Helium or Gemini 3.5 Flash Lite.';
  }
  return message.slice(0, 300) || 'Gemini request failed. Please retry.';
}

async function main() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      workspaceGeminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      geminiModels: [
        { id: 'gemini-helium', label: 'Gemini Helium' },
        { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
      ],
    });
  });

  app.post('/api/providers/test', async (req: Request, res: Response) => {
    const { providerId, baseUrl } = (req.body || {}) as {
      providerId?: ProviderId;
      baseUrl?: string;
    };
    const apiKey = String(req.headers['x-provider-api-key'] || '').trim();

    if (!providerId) {
      res.status(400).json({ ok: false, error: 'Missing providerId.' });
      return;
    }

    if (providerId === 'gemini-workspace') {
      const hasKey = Boolean(process.env.GEMINI_API_KEY);
      res.json({
        ok: hasKey,
        message: hasKey
          ? 'Built-in workspace Gemini is ready.'
          : 'GEMINI_API_KEY is not configured in the server environment.',
        models: hasKey ? ['gemini-helium', 'gemini-3.5-flash-lite'] : [],
      });
      return;
    }

    const rawBase =
      providerId === 'custom'
        ? baseUrl || ''
        : PROVIDER_BASE_URLS[providerId];

    const urlCheck = validateExternalUrl(rawBase);
    if (!urlCheck.ok) {
      res.status(400).json({ ok: false, error: urlCheck.error });
      return;
    }

    if (providerId !== 'custom' && !apiKey) {
      res.status(400).json({ ok: false, error: 'Please provide an API key first.' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);

    try {
      if (providerId === 'anthropic') {
        const response = await fetch(`${urlCheck.url}/models`, {
          method: 'GET',
          headers: {
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          signal: controller.signal,
        });

        clearTimeout(timeout);
        if (!response.ok) {
          const text = await response.text();
          res.status(response.status).json({
            ok: false,
            error: extractSafeErrorMessage(response.status, text, 'Anthropic'),
          });
          return;
        }
        const data = (await response.json()) as { data?: Array<{ id?: string }> };
        const models = (data.data || [])
          .map((m) => m.id)
          .filter((id): id is string => Boolean(id))
          .slice(0, 40);

        res.json({
          ok: true,
          message: `Connected to Anthropic (${models.length} models found).`,
          models,
        });
        return;
      }

      // OpenAI-compatible /models check
      const headers: Record<string, string> = {};
      if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }
      if (providerId === 'openrouter') {
        headers['HTTP-Referer'] = process.env.APP_URL || 'http://localhost:3000';
        headers['X-Title'] = 'Relay AI Workspace';
      }

      const response = await fetch(`${urlCheck.url}/models`, {
        method: 'GET',
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeout);
      if (!response.ok) {
        const text = await response.text();
        res.status(response.status).json({
          ok: false,
          error: extractSafeErrorMessage(response.status, text, providerId),
        });
        return;
      }

      const data = (await response.json()) as {
        data?: Array<{ id?: string }>;
        models?: Array<{ id?: string; name?: string }>;
      };

      const rawModels = Array.isArray(data.data)
        ? data.data.map((m) => m.id)
        : Array.isArray(data.models)
          ? data.models.map((m) => m.id || m.name)
          : [];

      const models = rawModels
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
        .slice(0, 80);

      res.json({
        ok: true,
        message: `Connected successfully (${models.length} models listed).`,
        models,
      });
    } catch (err) {
      clearTimeout(timeout);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      res.status(502).json({
        ok: false,
        error: isAbort
          ? 'Connection timed out after 12 seconds.'
          : `Could not reach ${urlCheck.url}. Check the URL and network access.`,
      });
    }
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body || {}) as ChatRequestBody;
    const {
      providerId,
      model,
      messages,
      systemPrompt,
      baseUrl,
      thinkingLevel,
      temperature,
      maxTokens,
    } = body;

    if (!providerId || !model || !Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({ error: 'providerId, model, and at least one message are required.' });
      return;
    }

    const abortController = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    // SSE headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    // 1. Built-in Gemini via server-side @google/genai Interactions API
    if (providerId === 'gemini-workspace') {
      const ai = getGeminiClient();
      if (!ai) {
        sendSse(res, {
          type: 'error',
          error: 'Workspace Gemini API key is not configured. Check Settings > Secrets or connect another provider in API Keys.',
        });
        res.end();
        return;
      }

      const safeModel = ALLOWED_GEMINI_MODELS.has(model) ? model : 'gemini-helium';

      try {
        const turns = messages
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .map((m) => {
            const textWithFiles = formatTextWithFileAttachments(m.content, m.attachments);
            const blocks: Array<Record<string, unknown>> = [];

            if (m.role === 'user') {
              for (const att of m.attachments || []) {
                if (att.kind === 'image' && att.data) {
                  blocks.push({
                    type: 'image',
                    mime_type: att.mimeType || 'image/png',
                    data: att.data,
                  });
                }
              }
            }

            if (textWithFiles.trim().length > 0 || blocks.length === 0) {
              blocks.push({
                type: 'text',
                text: textWithFiles || ' ',
              });
            }

            return {
              type: m.role === 'user' ? 'user_input' : 'model_output',
              content: blocks,
            };
          });

        const payload: Record<string, unknown> = {
          model: safeModel,
          input: turns.length === 1 ? (turns[0].content as unknown) : turns,
          stream: true,
          store: false,
        };

        if (systemPrompt && systemPrompt.trim().length > 0) {
          payload.system_instruction = systemPrompt.trim();
        }

        if (thinkingLevel && ['minimal', 'low', 'medium', 'high'].includes(thinkingLevel)) {
          payload.generation_config = { thinking_level: thinkingLevel };
        }

        const stream = await ai.interactions.create(
          payload as unknown as Parameters<typeof ai.interactions.create>[0]
        );

        for await (const event of stream as AsyncIterable<{
          event_type?: string;
          delta?: {
            type?: string;
            text?: string;
            content?: Array<{ type?: string; text?: string }>;
          };
        }>) {
          if (abortController.signal.aborted) break;

          if (event.event_type === 'step.delta' && event.delta) {
            if (event.delta.type === 'text' && event.delta.text) {
              sendSse(res, { type: 'delta', text: event.delta.text });
            } else if (event.delta.type === 'thought_summary') {
              const thoughtText = Array.isArray(event.delta.content)
                ? event.delta.content
                    .filter((c) => c.type === 'text' && c.text)
                    .map((c) => c.text)
                    .join('')
                : event.delta.text || '';
              if (thoughtText) {
                sendSse(res, { type: 'thought', text: thoughtText });
              }
            }
          }
        }

        sendSse(res, { type: 'done' });
        res.end();
      } catch (err) {
        if (!abortController.signal.aborted) {
          sendSse(res, { type: 'error', error: getGeminiFriendlyError(err) });
        }
        res.end();
      }
      return;
    }

    // 2. External BYOK providers (user key passed strictly per-request via header, never stored)
    const apiKey = String(req.headers['x-provider-api-key'] || '').trim();
    const rawBase =
      providerId === 'custom'
        ? baseUrl || ''
        : PROVIDER_BASE_URLS[providerId];

    const urlCheck = validateExternalUrl(rawBase);
    if (!urlCheck.ok) {
      sendSse(res, { type: 'error', error: urlCheck.error });
      res.end();
      return;
    }

    if (providerId !== 'custom' && !apiKey) {
      sendSse(res, {
        type: 'error',
        error: `No API key configured for ${providerId}. Open API Keys to connect your key.`,
      });
      res.end();
      return;
    }

    // 2a. Anthropic Messages API streaming
    if (providerId === 'anthropic') {
      try {
        const anthropicMessages = messages
          .filter((m) => m.role === 'user' || m.role === 'assistant')
          .map((m) => {
            const textWithFiles = formatTextWithFileAttachments(m.content, m.attachments);
            const imageAtts = (m.attachments || []).filter((a) => a.kind === 'image' && a.data);

            if (m.role === 'user' && imageAtts.length > 0) {
              const content: Array<Record<string, unknown>> = imageAtts.map((img) => ({
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: img.mimeType || 'image/png',
                  data: img.data,
                },
              }));
              if (textWithFiles.trim()) {
                content.push({ type: 'text', text: textWithFiles });
              }
              return { role: 'user', content };
            }
            return { role: m.role, content: textWithFiles || ' ' };
          });

        const requestPayload: Record<string, unknown> = {
          model,
          messages: anthropicMessages,
          max_tokens: typeof maxTokens === 'number' && maxTokens > 0 ? maxTokens : 4096,
          stream: true,
        };
        if (systemPrompt && systemPrompt.trim()) {
          requestPayload.system = systemPrompt.trim();
        }
        if (typeof temperature === 'number') {
          requestPayload.temperature = Math.min(1, Math.max(0, temperature));
        }

        const upstream = await fetch(`${urlCheck.url}/messages`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
          },
          body: JSON.stringify(requestPayload),
          signal: abortController.signal,
        });

        if (!upstream.ok || !upstream.body) {
          const errText = await upstream.text();
          sendSse(res, {
            type: 'error',
            error: extractSafeErrorMessage(upstream.status, errText, 'Anthropic'),
          });
          res.end();
          return;
        }

        const reader = upstream.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith('data:')) continue;
            const dataStr = line.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;
            try {
              const evt = JSON.parse(dataStr) as {
                type?: string;
                delta?: { type?: string; text?: string; thinking?: string };
                error?: { message?: string };
              };
              if (evt.type === 'content_block_delta') {
                if (evt.delta?.type === 'text_delta' && evt.delta.text) {
                  sendSse(res, { type: 'delta', text: evt.delta.text });
                } else if (evt.delta?.type === 'thinking_delta' && evt.delta.thinking) {
                  sendSse(res, { type: 'thought', text: evt.delta.thinking });
                }
              } else if (evt.type === 'error' && evt.error?.message) {
                sendSse(res, { type: 'error', error: evt.error.message });
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }

        sendSse(res, { type: 'done' });
        res.end();
      } catch (err) {
        if (!abortController.signal.aborted) {
          sendSse(res, {
            type: 'error',
            error: err instanceof Error ? err.message : 'Anthropic stream failed.',
          });
        }
        res.end();
      }
      return;
    }

    // 2b. OpenAI-compatible Chat Completions streaming (OpenAI, OpenRouter, Groq, DeepSeek, Mistral, Ollama/Custom)
    try {
      const openAiMessages: Array<Record<string, unknown>> = [];
      if (systemPrompt && systemPrompt.trim()) {
        openAiMessages.push({ role: 'system', content: systemPrompt.trim() });
      }

      for (const m of messages) {
        if (m.role !== 'user' && m.role !== 'assistant') continue;
        const textWithFiles = formatTextWithFileAttachments(m.content, m.attachments);
        const imageAtts = (m.attachments || []).filter((a) => a.kind === 'image' && a.data);

        if (m.role === 'user' && imageAtts.length > 0) {
          const parts: Array<Record<string, unknown>> = [];
          if (textWithFiles.trim()) {
            parts.push({ type: 'text', text: textWithFiles });
          }
          for (const img of imageAtts) {
            parts.push({
              type: 'image_url',
              image_url: { url: `data:${img.mimeType || 'image/png'};base64,${img.data}` },
            });
          }
          openAiMessages.push({ role: 'user', content: parts });
        } else {
          openAiMessages.push({ role: m.role, content: textWithFiles || ' ' });
        }
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
      }
      if (providerId === 'openrouter') {
        headers['HTTP-Referer'] = process.env.APP_URL || 'http://localhost:3000';
        headers['X-Title'] = 'Relay AI Workspace';
      }

      const requestPayload: Record<string, unknown> = {
        model,
        messages: openAiMessages,
        stream: true,
      };
      if (typeof temperature === 'number' && !model.startsWith('o1') && !model.startsWith('o3')) {
        requestPayload.temperature = Math.min(2, Math.max(0, temperature));
      }
      if (typeof maxTokens === 'number' && maxTokens > 0) {
        requestPayload.max_tokens = maxTokens;
      }

      const upstream = await fetch(`${urlCheck.url}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestPayload),
        signal: abortController.signal,
      });

      if (!upstream.ok || !upstream.body) {
        const errText = await upstream.text();
        sendSse(res, {
          type: 'error',
          error: extractSafeErrorMessage(upstream.status, errText, providerId),
        });
        res.end();
        return;
      }

      const reader = upstream.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const dataStr = line.slice(5).trim();
          if (!dataStr || dataStr === '[DONE]') continue;
          try {
            const evt = JSON.parse(dataStr) as {
              choices?: Array<{
                delta?: {
                  content?: string;
                  reasoning_content?: string;
                  reasoning?: string;
                };
              }>;
              error?: { message?: string };
            };
            if (evt.error?.message) {
              sendSse(res, { type: 'error', error: evt.error.message });
              continue;
            }
            const delta = evt.choices?.[0]?.delta;
            if (delta?.reasoning_content) {
              sendSse(res, { type: 'thought', text: delta.reasoning_content });
            } else if (delta?.reasoning) {
              sendSse(res, { type: 'thought', text: delta.reasoning });
            }
            if (delta?.content) {
              sendSse(res, { type: 'delta', text: delta.content });
            }
          } catch {
            // ignore non-JSON SSE lines
          }
        }
      }

      sendSse(res, { type: 'done' });
      res.end();
    } catch (err) {
      if (!abortController.signal.aborted) {
        sendSse(res, {
          type: 'error',
          error:
            err instanceof Error
              ? `Connection failed: ${err.message}`
              : 'Failed to reach upstream provider.',
        });
      }
      res.end();
    }
  });

  // Mount Vite middleware in dev, or serve dist static build in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Relay server listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
