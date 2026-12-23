import { tokenize } from '../normalizer.js';

const ADVANCED_TERMS = new Set([
  'api', 'webhook', 'sdk', 'token', 'autenticacao', 'oauth', 'endpoint', 'json',
  'servidor', 'deploy', 'integracao', 'integrar', 'configuracao', 'codigo', 'log',
  'logs', 'banco', 'dados', 'schema', 'migracao', 'infraestrutura', 'seguranca',
  'criptografia', 'criptografado', 'criptografada', 'criptografados', 'criptografadas',
  'criptografico', 'criptografica', 'permissao', 'permissoes', 'arquitetura', 'protocolo',
  'http', 'https', 'websocket', 'database', 'backend', 'frontend', 'docker', 'kubernetes',
  'tls', 'ssl', 'aes', 'jwt', 'saml', 'openid', 'rbac', 'mcp', 'sse', 'revogacao',
  'revogar', 'revogado', 'revogada', 'escopo', 'escopos', 'certificado', 'certificados',
  'hash', 'assinatura', 'latencia', 'throughput', 'ponta', 'end', 'criptografia'
]);

const INTERMEDIATE_TERMS = new Set([
  'configurar', 'instalar', 'instalacao', 'cadastro', 'cadastrar', 'relatorio',
  'plano', 'assinatura', 'pagamento', 'boleto', 'pix', 'cartao', 'fatura',
  'permissao', 'permissoes', 'painel', 'dashboard', 'formulario', 'filtro',
  'relatorios', 'integracao', 'importar', 'exportar', 'backup', 'atualizar'
]);

const ANAPHORA_TOKENS = new Set([
  'isso', 'isto', 'aquilo', 'ele', 'ela', 'eles', 'elas', 'esse', 'essa', 'esses',
  'essas', 'este', 'esta', 'estes', 'estas', 'aquele', 'aquela', 'aqueles',
  'aquelas', 'anterior', 'acima', 'tambem', 'igual', 'agora', 'entao', 'depois',
  'antes', 'mesmo', 'outro', 'outra', 'la', 'ali', 'aqui', 'dele', 'dela', 'deles',
  'delas', 'nele', 'nela', 'nisso', 'nisto', 'disso', 'disto'
]);

export function detectLevel(question, context, topicHint = '') {
  const tokens = tokenize(question, { keepStopwords: true });
  const content = tokenize(question);
  const topicTokens = tokenize(topicHint);
  const signalTokens = [...content, ...topicTokens];
  const joined = tokens.join(' ');

  if (signalTokens.some((token) => ADVANCED_TERMS.has(token))) return 'avancado';
  if (signalTokens.some((token) => INTERMEDIATE_TERMS.has(token))) return 'intermediario';
  if (context?.summary?.level && content.length <= 2) {
    const provided = String(context.summary.level).toLowerCase();
    if (['simples', 'intermediario', 'avancado', 'tecnico'].includes(provided)) {
      return provided;
    }
  }
  if (content.length >= 12 && /(como|por que|porque|qual|quais|explique|explica|diferenca)/.test(joined)) {
    return 'intermediario';
  }
  return 'simples';
}

export function shouldIncludeContext(question, context) {
  if (!context) return false;
  const interactions = Array.isArray(context.interactions)
    ? context.interactions
    : Array.isArray(context.recent)
      ? context.recent
      : [];
  if (interactions.length === 0) return false;

  const rawTokens = tokenize(question, { keepStopwords: true });
  if (rawTokens.length <= 3) return true;
  if (rawTokens.some((token) => ANAPHORA_TOKENS.has(token))) return true;
  if (/^\s*(e|mas|entao|agora|depois)\b/i.test(String(question ?? ''))) return true;
  return false;
}

function normalizeInteraction(interaction) {
  if (typeof interaction === 'string') return { role: 'user', text: interaction };
  if (!interaction || typeof interaction !== 'object') return null;
  if (interaction.question || interaction.answer) {
    return {
      question: String(interaction.question ?? '').trim(),
      answer: String(interaction.answer ?? '').trim()
    };
  }
  const role = String(interaction.role ?? interaction.from ?? 'user').toLowerCase();
  const text = String(interaction.text ?? interaction.content ?? interaction.message ?? '').trim();
  if (!text) return null;
  return { role, text };
}

function formatContext(context) {
  if (!context) return '';
  const lines = [];
  const summary = context.summary;
  if (summary) {
    if (typeof summary === 'string') {
      lines.push(`Resumo de nivel e tema: ${summary}`);
    } else if (typeof summary === 'object') {
      const level = summary.level ? `nivel=${summary.level}` : '';
      const topic = summary.topic ? `tema=${summary.topic}` : '';
      const text = [level, topic].filter(Boolean).join(', ');
      if (text) lines.push(`Resumo de nivel e tema: ${text}`);
    }
  }
  const interactions = Array.isArray(context.interactions)
    ? context.interactions
    : Array.isArray(context.recent)
      ? context.recent
      : [];
  for (const raw of interactions.slice(-4)) {
    const interaction = normalizeInteraction(raw);
    if (!interaction) continue;
    if (interaction.question || interaction.answer) {
      if (interaction.question) lines.push(`Visitante: ${interaction.question}`);
      if (interaction.answer) lines.push(`Assistente: ${interaction.answer}`);
    } else {
      const speaker = interaction.role === 'assistant' || interaction.role === 'model' ? 'Assistente' : 'Visitante';
      lines.push(`${speaker}: ${interaction.text}`);
    }
  }
  return lines.join('\n');
}

function formatEvidence(evidence) {
  return evidence
    .map((entry) => {
      const label = entry.type === 'qa' ? 'Pergunta' : 'Documento';
      return `[${entry.type}:${entry.id}] ${label}: ${entry.title}\n${entry.text}`;
    })
    .join('\n\n');
}

function formatBaseContext(candidates, base) {
  const sections = [];
  const seen = new Set();
  const add = (key, text) => {
    if (seen.has(key)) return;
    seen.add(key);
    sections.push(text);
  };

  for (const candidate of candidates.slice(0, 8)) {
    if (candidate.type === 'qa') {
      const item = candidate.item;
      add(`qa:${item.id}`, `[qa:${item.id}] Pergunta: ${item.question}\nResposta: ${item.answer}`);
    } else {
      const chunk = candidate.item;
      add(
        `chunk:${chunk.id}`,
        `[chunk:${chunk.id}] Documento: ${chunk.title}${chunk.theme ? ` (tema: ${chunk.theme})` : ''}\n${chunk.text}`
      );
    }
  }

  if (sections.length === 0) {
    for (const item of base.qa.slice(0, 4)) {
      add(`qa:${item.id}`, `[qa:${item.id}] Pergunta: ${item.question}\nResposta: ${item.answer}`);
    }
    for (const chunk of base.chunks.slice(0, 4)) {
      add(`chunk:${chunk.id}`, `[chunk:${chunk.id}] Documento: ${chunk.title}\n${chunk.text}`);
    }
  }
  return sections.join('\n\n');
}

function formatLinks(base, candidates, evidence) {
  const links = [];
  const itemIds = new Set((evidence ?? []).map((entry) => `${entry.type}:${entry.id}`));
  const sourceItems = [];
  for (const candidate of candidates ?? []) {
    if (itemIds.size === 0 || itemIds.has(`${candidate.type}:${candidate.item.id}`)) {
      sourceItems.push(candidate.item);
    }
  }
  if (sourceItems.length === 0 && itemIds.size === 0) {
    sourceItems.push(...base.qa, ...base.chunks);
  }
  for (const item of sourceItems) {
    for (const link of item.links ?? []) {
      if (!links.some((existing) => existing.address === link.address && existing.name === link.name)) {
        links.push(link);
      }
    }
  }
  return links;
}

export function assembleModelRequest({
  question,
  level,
  context,
  candidates,
  evidence,
  base,
  terms,
  termContext,
  writingRules,
  config
}) {
  const includeContext = shouldIncludeContext(question, context);
  const contextText = includeContext ? formatContext(context) : '';
  const summaryOnly =
    !includeContext && context?.summary
      ? typeof context.summary === 'string'
        ? context.summary
        : [context.summary.level && `nivel=${context.summary.level}`, context.summary.topic && `tema=${context.summary.topic}`]
            .filter(Boolean)
            .join(', ')
      : '';

  const baseContext = Array.isArray(evidence)
    ? formatEvidence(evidence)
    : formatBaseContext(candidates, base);
  const linkList = formatLinks(base, candidates, evidence);
  const ownerTerms = Array.isArray(terms)
    ? terms
        .map((entry) => (typeof entry === 'string' ? entry : `${entry.term}${entry.synonyms?.length ? ` (${entry.synonyms.join(', ')})` : ''}`))
        .join('; ')
    : terms && typeof terms === 'object' && Array.isArray(terms.product)
      ? terms.product
          .map((entry) => (typeof entry === 'string' ? entry : entry.term))
          .filter(Boolean)
          .join('; ')
      : '';
  const rules = Array.isArray(writingRules)
    ? writingRules.join('\n')
    : typeof writingRules === 'string'
      ? writingRules
      : '';

  const levelGuidance = {
    simples: 'Use linguagem simples, uma analogia concreta e curta, e termine com um proximo passo pratico. Evite jargoes.',
    intermediario: 'Use linguagem clara com precisao moderada; explique termos tecnicos brevemente, sem excesso de analogias.',
    avancado: 'Use precisao tecnica e terminologia correta; nao use enquadramento de iniciante nem analogias basicas (nao diga que uma chave e uma senha); va direto ao ponto e destaque condicoes e limites.',
    tecnico: 'Use precisao tecnica e terminologia correta; nao use enquadramento de iniciante nem analogias basicas (nao diga que uma chave e uma senha); va direto ao ponto e destaque condicoes e limites.'
  };

  const system = [
    'Voce e um assistente que responde perguntas usando SOMENTE a base de conhecimento fornecida pelo sistema.',
    'Regras obrigatorias:',
    '- Responda somente com o que esta na base. Nao invente, nao complete com conhecimento externo e nao afirme alem da base.',
    '- Nao use absolutos nem garantias (evite "sempre", "nunca", "com certeza", "garantido").',
    '- Cite tela, botao ou passo somente se estiver literalmente na base. Se nao estiver, descreva a acao sem inventar nome.',
    '- Traduza termo tecnico na hora com analogia simples no nivel simples/intermediario; no nivel avancado/tecnico use o termo correto com precisao, sem analogia basica.',
    '- Ao citar um link, use o nome da pagina em markdown [Nome da pagina](endereco), nunca uma rota crua no texto.',
    '- Nao devolva marcacao crua, codigo de bastidor ou formato quebrado.',
    '- Termine a resposta com uma frase completa.',
    '- Use somente a evidencia fornecida. Quando a evidencia distinguir situacao existente de situacao planejada/futura, separe claramente o que ja existe do que esta planejado.',
    '- Retorne exatamente SEM_RESPOSTA somente quando a evidencia realmente nao responder a pergunta; se houver evidencia relevante, responda o que ela sustenta.',
    `- Nivel da resposta: ${level}. ${levelGuidance[level] ?? levelGuidance.simples}`,
    '- Se a base nao contiver resposta suficiente, responda exatamente: SEM_RESPOSTA',
    ownerTerms ? `Termos do produto (nao altere a grafia): ${ownerTerms}` : '',
    termContext ? `Contexto de termos fornecido pelo dono: ${termContext}` : '',
    rules ? `Regras de redacao do dono:\n${rules}` : '',
    linkList.length > 0
      ? `Links conhecidos da base: ${linkList.map((link) => `${link.name} (${link.address})`).join('; ')}`
      : '',
    contextText ? `Contexto anterior (fornecido por quem exibe, nao armazenado):\n${contextText}` : '',
    summaryOnly ? `Resumo curto de nivel e tema: ${summaryOnly}` : '',
    'Base de conhecimento:',
    baseContext
  ]
    .filter(Boolean)
    .join('\n');

  const messages = [{ role: 'user', content: question }];
  return { system, messages, level, includeContext };
}

export function parseModelResponse(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return { noAnswer: true, text: '' };
  if (/^\s*\[?\s*SEM_RESPOSTA\s*\]?\s*$/i.test(text) || /^\s*__NO_ANSWER__\s*$/i.test(text)) {
    return { noAnswer: true, text: '' };
  }
  return { noAnswer: false, text };
}

function endsCompleteSentence(text) {
  return /[.!?…](?:["')\]]+)?\s*$/.test(text);
}

export function repairTruncatedModelText(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return { status: 'incomplete', text: '' };
  if (endsCompleteSentence(text)) return { status: 'complete', text };

  let lastBoundaryEnd = -1;
  const boundaryPattern = /[.!?…](?:["')\]]+)?(?=\s|$)/g;
  let match;
  while ((match = boundaryPattern.exec(text)) !== null) {
    const end = match.index + match[0].length;
    if (end < text.length) lastBoundaryEnd = Math.max(lastBoundaryEnd, end);
  }
  if (lastBoundaryEnd > 0) {
    const trimmed = text.slice(0, lastBoundaryEnd).trim();
    if (trimmed && endsCompleteSentence(trimmed)) {
      return { status: 'repaired', text: trimmed };
    }
  }
  return { status: 'incomplete', text: '' };
}
