export const ERROR_TYPES = Object.freeze({
  QUOTA: 'quota',
  TEMPORARY: 'temporary',
  CONFIGURATION: 'configuration'
});

export class RagMotorError extends Error {
  constructor({ type, message, retryable = false, ownerProblem = false, retryAfterSeconds }) {
    super(message);
    this.name = 'RagMotorError';
    this.type = type;
    this.retryable = retryable;
    this.ownerProblem = ownerProblem;
    if (retryAfterSeconds !== undefined && retryAfterSeconds !== null) {
      this.retryAfterSeconds = retryAfterSeconds;
    }
  }

  toJSON() {
    const payload = {
      type: this.type,
      message: this.message,
      retryable: this.retryable,
      ownerProblem: this.ownerProblem
    };
    if (this.retryAfterSeconds !== undefined) {
      payload.retryAfterSeconds = this.retryAfterSeconds;
    }
    return payload;
  }
}

export function redactSecret(value, secret) {
  if (typeof value !== 'string') return value;
  if (!secret || typeof secret !== 'string') return value;
  return value.split(secret).join('[redacted]');
}

export function parseRetryAfter(headers, body, message) {
  const headerValue =
    headers && typeof headers.get === 'function'
      ? headers.get('retry-after')
      : headers && (headers['retry-after'] ?? headers['Retry-After']);

  if (headerValue !== undefined && headerValue !== null && String(headerValue).trim() !== '') {
    const raw = String(headerValue).trim();
    if (/^\d+(?:\.\d+)?$/.test(raw)) {
      return Math.ceil(Number(raw));
    }
    const date = Date.parse(raw);
    if (!Number.isNaN(date)) {
      const seconds = Math.ceil((date - Date.now()) / 1000);
      return seconds > 0 ? seconds : 0;
    }
  }

  const candidates = [
    body?.retry_after,
    body?.retryAfter,
    body?.error?.retry_after,
    body?.error?.retryAfter,
    body?.error?.details?.retry_after
  ];
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null && Number.isFinite(Number(candidate))) {
      return Math.max(0, Math.ceil(Number(candidate)));
    }
  }

  if (typeof message === 'string') {
    const match = message.match(
      /(?:try again in|tente novamente em|retry after|aguarde)\s*(\d+(?:\.\d+)?)\s*(ms|s|seg|segundos?|seconds?|min|minutos?|minutes?)?/i
    );
    if (match) {
      const amount = Number(match[1]);
      const unit = (match[2] || 's').toLowerCase();
      if (unit === 'ms') return Math.max(0, Math.ceil(amount / 1000));
      if (unit.startsWith('min')) return Math.max(0, Math.ceil(amount * 60));
      return Math.max(0, Math.ceil(amount));
    }
  }

  return undefined;
}

function readBodyMessage(body) {
  if (!body) return '';
  if (typeof body === 'string') return body;
  return (
    body.error?.message ||
    body.message ||
    body.error_description ||
    body.error?.type ||
    ''
  );
}

export function classifyProviderError({ status, headers, body, message, apiKey, cause } = {}) {
  const rawMessage = [message, readBodyMessage(body), cause?.message].filter(Boolean).join(' ');
  const safeMessage = redactSecret(rawMessage, apiKey).slice(0, 500);
  const lower = safeMessage.toLowerCase();
  const retryAfterSeconds = parseRetryAfter(headers, body, safeMessage);

  const quotaPattern =
    /(rate.?limit|quota|too many requests|insufficient_quota|usage limit|limit reached|limite atingido|cota|excedeu|billing hard limit)/i;
  const configPattern =
    /(invalid api key|invalid_api_key|incorrect api key|unauthorized|authentication|not authorized|permission denied|invalid key|chave invalida|api key|model not found|does not exist|unknown model|missing api key|no api key)/i;
  const temporaryPattern =
    /(timeout|timed out|econnreset|econnrefused|enotfound|fetch failed|network|socket|temporar|overloaded|service unavailable|bad gateway|gateway timeout)/i;

  if (status === 429 || quotaPattern.test(lower)) {
    const error = new RagMotorError({
      type: ERROR_TYPES.QUOTA,
      message: safeMessage || 'Cota ou limite do provedor atingido.',
      retryable: true,
      ownerProblem: false,
      retryAfterSeconds
    });
    return error;
  }

  if (
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 400 ||
    status === 422 ||
    configPattern.test(lower)
  ) {
    return new RagMotorError({
      type: ERROR_TYPES.CONFIGURATION,
      message: safeMessage || 'Configuracao do modelo invalida.',
      retryable: false,
      ownerProblem: true
    });
  }

  if (status >= 500 || temporaryPattern.test(lower) || cause) {
    return new RagMotorError({
      type: ERROR_TYPES.TEMPORARY,
      message: safeMessage || 'Falha temporaria do modelo.',
      retryable: true,
      ownerProblem: false,
      retryAfterSeconds
    });
  }

  return new RagMotorError({
    type: ERROR_TYPES.TEMPORARY,
    message: safeMessage || 'Falha temporaria do modelo.',
    retryable: true,
    ownerProblem: false,
    retryAfterSeconds
  });
}
