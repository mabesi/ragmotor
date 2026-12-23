import { classifyProviderError, ERROR_TYPES, RagMotorError } from '../errors.js';

function joinUrl(baseUrl, path) {
  const base = String(baseUrl ?? '').replace(/\/+$/, '');
  const suffix = String(path ?? '').replace(/^\/+/, '');
  return `${base}/${suffix}`;
}

function getHeader(headers, name) {
  if (!headers) return undefined;
  if (typeof headers.get === 'function') return headers.get(name) ?? undefined;
  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower) return value;
  }
  return undefined;
}

async function readResponseBody(response) {
  const contentType = response.headers?.get?.('content-type') ?? '';
  try {
    if (contentType.includes('application/json')) {
      return await response.json();
    }
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  } catch {
    return '';
  }
}

async function fetchWithTimeout(fetchImpl, url, options, timeoutMs) {
  if (!timeoutMs || typeof AbortController === 'undefined') {
    return fetchImpl(url, options);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function requestJSON({ fetchImpl, url, options, apiKey }) {
  let response;
  try {
    response = await fetchWithTimeout(fetchImpl, url, options, options.timeoutMs);
  } catch (cause) {
    throw classifyProviderError({
      message: cause?.message ?? 'fetch failed',
      cause,
      apiKey
    });
  }

  const body = await readResponseBody(response);
  if (!response.ok) {
    const status = response.status;
    const headers = response.headers;
    const bodyMessage =
      typeof body === 'string' ? body : body?.error?.message ?? body?.message ?? '';
    throw classifyProviderError({
      status,
      headers,
      body,
      message: bodyMessage,
      apiKey
    });
  }
  return body;
}

function extractOpenAIContent(json) {
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text ?? part?.content ?? ''))
      .join('');
  }
  if (typeof json?.choices?.[0]?.text === 'string') return json.choices[0].text;
  if (typeof json?.output_text === 'string') return json.output_text;
  return '';
}

function openAICompatibleAdapter({ name, defaultBaseUrl }) {
  return {
    name,
    defaultBaseUrl,
    async complete({ model, apiKey, system, messages, baseUrl, fetchImpl, timeoutMs, maxTokens, temperature, headers }) {
      if (!apiKey || typeof apiKey !== 'string') {
        throw new RagMotorError({
          type: ERROR_TYPES.CONFIGURATION,
          message: 'Chave do modelo ausente.',
          retryable: false,
          ownerProblem: true
        });
      }
      if (!model) {
        throw new RagMotorError({
          type: ERROR_TYPES.CONFIGURATION,
          message: 'Identificacao do modelo ausente.',
          retryable: false,
          ownerProblem: true
        });
      }
      const url = joinUrl(baseUrl || defaultBaseUrl, '/chat/completions');
      const body = {
        model,
        messages: [
          { role: 'system', content: system },
          ...messages.map((message) => ({
            role: message.role === 'assistant' ? 'assistant' : 'user',
            content: message.content
          }))
        ]
      };
      if (maxTokens !== undefined) body.max_tokens = maxTokens;
      if (temperature !== undefined) body.temperature = temperature;

      const json = await requestJSON({
        fetchImpl,
        url,
        apiKey,
        options: {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            authorization: `Bearer ${apiKey}`,
            ...(headers ?? {})
          },
          body: JSON.stringify(body),
          timeoutMs
        }
      });
      return {
        text: extractOpenAIContent(json),
        usage: json?.usage,
        raw: json
      };
    }
  };
}

const openaiAdapter = openAICompatibleAdapter({
  name: 'openai',
  defaultBaseUrl: 'https://api.openai.com/v1'
});

const openCodeGoAdapter = openAICompatibleAdapter({
  name: 'opencode-go',
  defaultBaseUrl: 'https://opencode.ai/zen/go/v1'
});

const openRouterAdapter = openAICompatibleAdapter({
  name: 'openrouter',
  defaultBaseUrl: 'https://openrouter.ai/api/v1'
});

const groqAdapter = openAICompatibleAdapter({
  name: 'groq',
  defaultBaseUrl: 'https://api.groq.com/openai/v1'
});

const mistralAdapter = openAICompatibleAdapter({
  name: 'mistral',
  defaultBaseUrl: 'https://api.mistral.ai/v1'
});

const anthropicAdapter = {
  name: 'anthropic',
  defaultBaseUrl: 'https://api.anthropic.com',
  async complete({ model, apiKey, system, messages, baseUrl, fetchImpl, timeoutMs, maxTokens, temperature, headers }) {
    if (!apiKey || typeof apiKey !== 'string') {
      throw new RagMotorError({
        type: ERROR_TYPES.CONFIGURATION,
        message: 'Chave do modelo ausente.',
        retryable: false,
        ownerProblem: true
      });
    }
    if (!model) {
      throw new RagMotorError({
        type: ERROR_TYPES.CONFIGURATION,
        message: 'Identificacao do modelo ausente.',
        retryable: false,
        ownerProblem: true
      });
    }
    const url = joinUrl(baseUrl || this.defaultBaseUrl, '/v1/messages');
    const body = {
      model,
      max_tokens: maxTokens ?? 1024,
      system,
      messages: messages.map((message) => ({
        role: message.role === 'assistant' ? 'assistant' : 'user',
        content: message.content
      }))
    };
    if (temperature !== undefined) body.temperature = temperature;

    const json = await requestJSON({
      fetchImpl,
      url,
      apiKey,
      options: {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          ...(headers ?? {})
        },
        body: JSON.stringify(body),
        timeoutMs
      }
    });
    const text = Array.isArray(json?.content)
      ? json.content
          .filter((block) => block?.type === 'text' || typeof block?.text === 'string')
          .map((block) => block.text ?? '')
          .join('')
      : '';
    return { text, usage: json?.usage, raw: json };
  }
};

function googleAdapterFactory(name) {
  return {
    name,
    defaultBaseUrl: 'https://generativelanguage.googleapis.com',
    async complete({ model, apiKey, system, messages, baseUrl, fetchImpl, timeoutMs, maxTokens, temperature, headers }) {
      if (!apiKey || typeof apiKey !== 'string') {
        throw new RagMotorError({
          type: ERROR_TYPES.CONFIGURATION,
          message: 'Chave do modelo ausente.',
          retryable: false,
          ownerProblem: true
        });
      }
      if (!model) {
        throw new RagMotorError({
          type: ERROR_TYPES.CONFIGURATION,
          message: 'Identificacao do modelo ausente.',
          retryable: false,
          ownerProblem: true
        });
      }
      const base = String(baseUrl || this.defaultBaseUrl).replace(/\/+$/, '');
      const url = `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body = {
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        contents: messages.map((message) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: message.content }]
        }))
      };
      if (maxTokens !== undefined) body.generationConfig = { ...(body.generationConfig ?? {}), maxOutputTokens: maxTokens };
      if (temperature !== undefined) {
        body.generationConfig = { ...(body.generationConfig ?? {}), temperature };
      }

      const json = await requestJSON({
        fetchImpl,
        url,
        apiKey,
        options: {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            ...(headers ?? {})
          },
          body: JSON.stringify(body),
          timeoutMs
        }
      });
      const text = Array.isArray(json?.candidates?.[0]?.content?.parts)
        ? json.candidates[0].content.parts.map((part) => part?.text ?? '').join('')
        : '';
      return { text, usage: json?.usageMetadata, raw: json };
    }
  };
}

const googleAdapter = googleAdapterFactory('google');
const geminiAdapter = googleAdapterFactory('gemini');

const ADAPTERS = new Map([
  ['openai', openaiAdapter],
  ['opencode-go', openCodeGoAdapter],
  ['opencodego', openCodeGoAdapter],
  ['opencode', openCodeGoAdapter],
  ['anthropic', anthropicAdapter],
  ['google', googleAdapter],
  ['gemini', geminiAdapter],
  ['openrouter', openRouterAdapter],
  ['groq', groqAdapter],
  ['mistral', mistralAdapter]
]);

export function getAdapter(provider) {
  const key = String(provider ?? 'openai').toLowerCase();
  const adapter = ADAPTERS.get(key);
  if (!adapter) {
    throw new RagMotorError({
      type: ERROR_TYPES.CONFIGURATION,
      message: `Provedor de modelo desconhecido: ${provider}`,
      retryable: false,
      ownerProblem: true
    });
  }
  return adapter;
}

export function listProviders() {
  return [...new Set([...ADAPTERS.values()].map((adapter) => adapter.name))];
}

export function createModelClient(modelConfig = {}, { fetchImpl, customAdapter } = {}) {
  const provider = modelConfig.provider ?? modelConfig.provedor ?? 'openai';
  const model = modelConfig.model ?? modelConfig.modelo ?? '';
  const apiKey = modelConfig.apiKey ?? modelConfig.key ?? modelConfig.chave ?? '';
  const baseUrl = modelConfig.baseUrl ?? modelConfig.url ?? undefined;
  const timeoutMs = modelConfig.timeoutMs ?? 30000;
  const maxTokens = modelConfig.maxTokens;
  const temperature = modelConfig.temperature;
  const headers = modelConfig.headers;

  const adapter = customAdapter ?? modelConfig.adapter ?? getAdapter(provider);
  const resolvedAdapter =
    typeof adapter === 'function'
      ? { name: provider, complete: adapter }
      : adapter;

  return {
    provider,
    model,
    baseUrl,
    timeoutMs,
    async complete({ system, messages }) {
      if (!resolvedAdapter || typeof resolvedAdapter.complete !== 'function') {
        throw new RagMotorError({
          type: ERROR_TYPES.CONFIGURATION,
          message: 'Adaptador de provedor invalido.',
          retryable: false,
          ownerProblem: true
        });
      }
      if (!apiKey || typeof apiKey !== 'string') {
        throw new RagMotorError({
          type: ERROR_TYPES.CONFIGURATION,
          message: 'Chave do modelo ausente.',
          retryable: false,
          ownerProblem: true
        });
      }
      if (!model) {
        throw new RagMotorError({
          type: ERROR_TYPES.CONFIGURATION,
          message: 'Identificacao do modelo ausente.',
          retryable: false,
          ownerProblem: true
        });
      }
      const result = await resolvedAdapter.complete({
        model,
        apiKey,
        system,
        messages,
        baseUrl,
        fetchImpl: fetchImpl ?? modelConfig.fetch ?? globalThis.fetch,
        timeoutMs,
        maxTokens,
        temperature,
        headers
      });
      return result;
    }
  };
}

export { ERROR_TYPES };
