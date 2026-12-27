import { STOPWORDS, normalizeQuestion, normalizeWord, tokenize } from './normalizer.js';
import { normalizeRelationObject } from './relations.js';
import { buildExpressions, matchExpressionsInWords } from './expressions.js';
import { matchCandidates, normalizeComparable, stringSimilarity } from './similarity.js';

export const GENERAL_PORTUGUESE_WORDS = Object.freeze([
  'conectar', 'conexão', 'conectado', 'desconectar', 'configurar', 'configuração',
  'cadastro', 'cadastrar', 'usuário', 'senha', 'arquivo', 'relatório', 'pedido',
  'pagamento', 'pagar', 'conta', 'entrar', 'sair', 'acessar', 'acesso', 'instalar',
  'instalação', 'atualizar', 'atualização', 'erro', 'ajuda', 'suporte', 'página',
  'botão', 'tela', 'passo', 'link', 'documento', 'pergunta', 'resposta', 'sistema',
  'produto', 'termo', 'modelo', 'conteúdo', 'informação', 'dados', 'mensagem',
  'aviso', 'tempo', 'hora', 'dia', 'semana', 'mês', 'ano', 'valor', 'preço', 'plano',
  'teste', 'exemplo', 'tutorial', 'guia', 'manual', 'início', 'começar', 'começo',
  'finalizar', 'final', 'abrir', 'fechar', 'clicar', 'selecionar', 'escolher',
  'enviar', 'receber', 'salvar', 'excluir', 'apagar', 'editar', 'criar', 'novo',
  'nova', 'primeiro', 'segundo', 'próximo', 'anterior', 'funcionar', 'funciona',
  'funcionamento', 'processo', 'etapa', 'modo', 'forma', 'tipo', 'nível', 'simples',
  'avançado', 'técnico', 'técnica', 'dúvida', 'problema', 'solução', 'resolver',
  'corrigir', 'mudar', 'alterar', 'trocar', 'definir', 'ativar', 'desativar',
  'permitir', 'bloquear', 'liberar', 'verificar', 'confirmar', 'cancelar', 'aguardar',
  'esperar', 'tentar', 'novamente', 'aplicativo', 'app', 'site', 'celular', 'telefone',
  'email', 'endereço', 'nome', 'número', 'código', 'chave', 'token', 'servidor',
  'banco', 'dados', 'api', 'webhook', 'sdk', 'integrar', 'integração', 'autenticar',
  'autenticação', 'permissão', 'permissões', 'segurança', 'privacidade', 'termos',
  'condições', 'política', 'cancelamento', 'reembolso', 'fatura', 'cobrança', 'plano',
  'assinatura', 'renovação', 'vencimento', 'prazo', 'entrega', 'rastreio', 'segunda',
  'via', 'boleto', 'cartão', 'pix', 'transferência', 'comprovante', 'nota', 'fiscal',
  'empresa', 'cliente', 'fornecedor', 'parceiro', 'equipe', 'grupo', 'membro',
  'administrador', 'admin', 'painel', 'dashboard', 'menu', 'barra', 'lateral',
  'campo', 'formulário', 'preencher', 'digitar', 'copiar', 'colar', 'baixar',
  'download', 'upload', 'enviar', 'anexo', 'imagem', 'foto', 'vídeo', 'áudio',
  'texto', 'palavra', 'frase', 'linha', 'coluna', 'tabela', 'lista', 'item', 'itens',
  'caixa', 'marcar', 'desmarcar', 'opção', 'opções', 'escolha', 'resultado', 'buscar',
  'busca', 'pesquisar', 'pesquisa', 'filtrar', 'filtro', 'ordenar', 'ordem', 'voltar',
  'avançar', 'continuar', 'sair', 'redefinir', 'recuperar', 'esquecido', 'lembrar',
  'alterar', 'trocar', 'remover', 'adicionar', 'incluir', 'inserir', 'registrar',
  'registro', 'histórico', 'status', 'situação', 'estado', 'data', 'período',
  'início', 'fim', 'total', 'parcial', 'completo', 'completa', 'automático',
  'automática', 'manual', 'rápido', 'simples', 'fácil', 'difícil', 'importante'
]);

function normalizeTermEntry(entry) {
  if (typeof entry === 'string') {
    return { term: entry.trim(), synonyms: [] };
  }
  if (entry && typeof entry === 'object') {
    const term = String(entry.term ?? entry.name ?? entry.product ?? '').trim();
    const synonyms = []
      .concat(entry.synonyms ?? entry.sinonimos ?? entry.aliases ?? [])
      .filter((value) => value !== undefined && value !== null);
    return { term, synonyms };
  }
  return { term: '', synonyms: [] };
}

export function buildLexicon({
  terms,
  synonyms,
  extraWords = [],
  relations = [],
  expressions = []
} = {}) {
  const entries = new Map();
  const synonymsMap = new Map();
  const phrases = [];

  const addEntry = ({
    term,
    source,
    layer = 'similarity',
    canonical,
    relationType,
    confidence,
    directAuthorized,
    matchWeight
  }) => {
    if (!term) return;
    const normalized = normalizeComparable(term);
    if (!normalized) return;
    const existing = entries.get(normalized);
    if (!existing || source === 'owner') {
      entries.set(normalized, {
        term,
        normalized,
        canonical: canonical ?? term,
        source,
        layer,
        ...(relationType ? { relationType } : {}),
        ...(confidence !== undefined ? { confidence } : {}),
        ...(directAuthorized !== undefined ? { directAuthorized } : {}),
        ...(matchWeight !== undefined ? { matchWeight } : {})
      });
    }
  };

  const addSynonym = (rawSynonym, canonicalTerm) => {
    if (!rawSynonym || !canonicalTerm) return;
    const relation = normalizeRelationObject(rawSynonym, {
      defaultType: 'equivalent',
      defaultConfidence: 1,
      untypedWeight: 0.98
    });
    if (!relation) return;
    const synonym = relation.text;
    const normalizedSynonym = normalizeComparable(synonym);
    if (!normalizedSynonym) return;
    const canonicalNorm = normalizeComparable(canonicalTerm);
    const metadata = {
      relationType: relation.relationType,
      confidence: relation.confidence,
      directAuthorized: relation.directAuthorized,
      matchWeight: relation.weight
    };
    synonymsMap.set(normalizedSynonym, {
      term: canonicalTerm,
      normalized: canonicalNorm,
      source: 'owner',
      layer: 'synonym',
      synonym,
      ...metadata
    });
    if (/\s/.test(synonym.trim())) {
      phrases.push({
        normalized: normalizeQuestion(synonym),
        term: canonicalTerm,
        canonical: canonicalTerm,
        source: 'owner',
        layer: 'synonym',
        phrase: false,
        ...metadata
      });
    }
    addEntry({
      term: synonym,
      source: 'owner',
      layer: 'synonym',
      canonical: canonicalTerm,
      ...metadata
    });
  };

  const termList = Array.isArray(terms)
    ? terms
    : terms && typeof terms === 'object'
      ? [
          ...(Array.isArray(terms.product) ? terms.product : []),
          ...(Array.isArray(terms.items) ? terms.items : []),
          ...(Array.isArray(terms.list) ? terms.list : [])
        ]
      : [];

  for (const rawEntry of termList) {
    const entry = normalizeTermEntry(rawEntry);
    if (!entry.term) continue;
    addEntry({ term: entry.term, source: 'owner', layer: 'exact', canonical: entry.term });
    if (/\s/.test(entry.term.trim())) {
      phrases.push({
        normalized: normalizeQuestion(entry.term),
        term: entry.term,
        canonical: entry.term,
        source: 'owner',
        layer: 'exact'
      });
    }
    for (const synonym of entry.synonyms) {
      addSynonym(synonym, entry.term);
    }
  }

  const synonymSources = [
    synonyms,
    terms && typeof terms === 'object' && !Array.isArray(terms) ? terms.synonyms : undefined
  ];
  for (const source of synonymSources) {
    if (!source || typeof source !== 'object') continue;
    for (const [key, values] of Object.entries(source)) {
      const canonical = key.trim();
      const list = Array.isArray(values) ? values : [values];
      for (const synonym of list) {
        const before = synonymsMap.size;
        addSynonym(synonym, canonical);
        if (synonymsMap.size > before) {
          addEntry({ term: canonical, source: 'owner', layer: 'exact', canonical });
        }
      }
    }
  }

  const relationSources = [
    relations,
    Array.isArray(terms) ? undefined : terms?.relations
  ];
  for (const source of relationSources) {
    if (!Array.isArray(source)) continue;
    for (const raw of source) {
      if (!raw || typeof raw !== 'object') continue;
      const relationTerm = raw.term ?? raw.source ?? raw.from ?? raw.synonym ?? raw.alias;
      const canonical =
        raw.canonical ?? raw.target ?? raw.to ?? raw.equivalentTo ?? raw.equivalente;
      if (!relationTerm || !canonical) continue;
      addSynonym({ ...raw, term: relationTerm }, String(canonical).trim());
      addEntry({
        term: String(canonical).trim(),
        source: 'owner',
        layer: 'exact',
        canonical: String(canonical).trim()
      });
    }
  }

  for (const word of GENERAL_PORTUGUESE_WORDS) {
    const trimmed = String(word ?? '').trim();
    if (!trimmed) continue;
    addEntry({ term: trimmed, source: 'general', layer: 'similarity', canonical: trimmed });
  }

  for (const word of extraWords) {
    const trimmed = String(word ?? '').trim();
    if (!trimmed) continue;
    addEntry({ term: trimmed, source: 'general', layer: 'similarity', canonical: trimmed });
  }

  phrases.sort((a, b) => b.normalized.length - a.normalized.length);
  const expressionIndex = buildExpressions({ expressions, terms });

  return {
    entries,
    synonymsMap,
    phrases,
    candidates: [...entries.values()],
    ownerCandidates: [...entries.values()].filter((entry) => entry.source === 'owner'),
    expressions: expressionIndex
  };
}

function applyPhrases(normalizedQuestion, lexicon) {
  let text = ` ${normalizedQuestion} `;
  const resolutions = [];
  for (const phrase of lexicon.phrases) {
    if (!phrase.normalized) continue;
    const needle = ` ${phrase.normalized} `;
    if (text.includes(needle)) {
      text = text.split(needle).join(` ${normalizeComparable(phrase.canonical)} `);
      resolutions.push({
        original: phrase.normalized,
        layer: phrase.layer,
        term: phrase.term,
        canonical: phrase.canonical,
        score: 1,
        phrase: true,
        ...(phrase.relationType ? { relationType: phrase.relationType } : {}),
        ...(phrase.confidence !== undefined ? { confidence: phrase.confidence } : {}),
        ...(phrase.directAuthorized !== undefined
          ? { directAuthorized: phrase.directAuthorized }
          : {}),
        ...(phrase.matchWeight !== undefined ? { matchWeight: phrase.matchWeight } : {})
      });
    }
  }
  return { text: text.trim().replace(/\s+/g, ' '), resolutions };
}

export function resolveQuestion(question, lexicon, { knownTokens, expressions } = {}) {
  const normalized = normalizeQuestion(question);
  const { text: phraseText, resolutions: phraseResolutions } = applyPhrases(normalized, lexicon);
  const rawWords = tokenize(phraseText, { keepStopwords: true, expand: false });
  const expressionIndex = expressions ?? lexicon?.expressions ?? null;
  const collapsed = matchExpressionsInWords(rawWords, expressionIndex);
  const sequence = [];
  for (const item of collapsed) {
    if (item.type === 'expression') {
      sequence.push(item);
      for (const word of item.expression.words) {
        sequence.push({ type: 'word', value: word });
      }
    } else {
      sequence.push(item);
    }
  }
  const contentItems = sequence.filter(
    (item) => item.type === 'expression' || !STOPWORDS.has(item.value)
  );
  const allTokens = collapsed.map((item) =>
    item.type === 'expression' ? item.expression.key : item.value
  );
  const known = knownTokens instanceof Set ? knownTokens : new Set(knownTokens ?? []);

  const resolutions = [...phraseResolutions];
  const ambiguities = [];
  const tokens = [];
  const tokenDetails = [];
  const layersUsed = new Set(phraseResolutions.map((resolution) => resolution.layer));

  for (const item of contentItems) {
    if (item.type === 'expression') {
      const expression = item.expression;
      tokens.push(expression.key);
      resolutions.push({
        original: expression.text,
        layer: 'expression',
        term: expression.text,
        canonical: expression.key,
        key: expression.key,
        score: 1,
        relationType: 'expression',
        confidence: expression.confidence,
        directAuthorized: true,
        matchWeight: 1,
        expression: true,
        wordCount: expression.words.length
      });
      tokenDetails.push({
        token: expression.key,
        original: expression.text,
        layer: 'expression',
        score: 1,
        expression: true,
        relationType: 'expression',
        confidence: expression.confidence,
        directAuthorized: true,
        wordCount: expression.words.length
      });
      layersUsed.add('expression');
      continue;
    }

    const token = item.value;
    const normalizedToken = normalizeComparable(token);
    if (!normalizedToken) continue;
    const exactEntry = lexicon.entries.get(normalizedToken);
    if (exactEntry) {
      const canonicalToken = normalizeComparable(exactEntry.canonical);
      tokens.push(canonicalToken);
      const layer = exactEntry.layer === 'synonym' ? 'synonym' : 'exact';
      const relationType =
        exactEntry.relationType ?? (layer === 'synonym' ? 'equivalent' : undefined);
      const confidence = exactEntry.confidence ?? 1;
      const directAuthorized =
        exactEntry.directAuthorized ?? layer !== 'synonym';
      const matchWeight =
        layer === 'synonym'
          ? exactEntry.matchWeight ?? 0.98
          : 1;
      resolutions.push({
        original: token,
        layer,
        term: exactEntry.term,
        canonical: exactEntry.canonical,
        score: 1,
        ...(relationType ? { relationType } : {}),
        ...(layer === 'synonym' ? { confidence, directAuthorized, matchWeight } : {})
      });
      tokenDetails.push({
        token: canonicalToken,
        original: token,
        layer,
        score: 1,
        ...(relationType ? { relationType } : {}),
        ...(layer === 'synonym' ? { confidence, directAuthorized, matchWeight } : {})
      });
      layersUsed.add(layer);
      continue;
    }

    const synonymEntry = lexicon.synonymsMap.get(normalizedToken);
    if (synonymEntry) {
      const canonicalToken = normalizeComparable(synonymEntry.canonical);
      tokens.push(canonicalToken);
      const relationType = synonymEntry.relationType ?? 'equivalent';
      const confidence = synonymEntry.confidence ?? 1;
      const directAuthorized = synonymEntry.directAuthorized ?? true;
      const matchWeight = synonymEntry.matchWeight ?? 0.98;
      resolutions.push({
        original: token,
        layer: 'synonym',
        term: synonymEntry.term,
        canonical: synonymEntry.canonical,
        score: 1,
        synonym: synonymEntry.synonym,
        relationType,
        confidence,
        directAuthorized,
        matchWeight
      });
      tokenDetails.push({
        token: canonicalToken,
        original: token,
        layer: 'synonym',
        score: 1,
        relationType,
        confidence,
        directAuthorized,
        matchWeight
      });
      layersUsed.add('synonym');
      continue;
    }

    if (known.has(normalizedToken)) {
      tokens.push(normalizedToken);
      resolutions.push({
        original: token,
        layer: 'exact',
        term: token,
        canonical: token,
        score: 1
      });
      tokenDetails.push({ token: normalizedToken, original: token, layer: 'exact', score: 1 });
      layersUsed.add('exact');
      continue;
    }

    const match = matchCandidates(token, lexicon.candidates);
    if (match.tie) {
      ambiguities.push({
        token,
        options: match.options.map((option) => option.term),
        candidates: match.options
      });
      tokens.push(token);
      resolutions.push({
        original: token,
        layer: 'similarity',
        tie: true,
        options: match.options.map((option) => option.term),
        score: match.best?.score ?? 0
      });
      tokenDetails.push({ token, original: token, layer: 'similarity', score: match.best?.score ?? 0, tie: true });
      layersUsed.add('similarity');
      continue;
    }

    if (match.best) {
      const canonicalToken = normalizeComparable(match.best.canonical);
      tokens.push(canonicalToken);
      resolutions.push({
        original: token,
        layer: 'similarity',
        term: match.best.term,
        canonical: match.best.canonical,
        score: match.best.score,
        relationType: 'spelling_variant',
        confidence: match.best.score,
        directAuthorized: true
      });
      tokenDetails.push({
        token: canonicalToken,
        original: token,
        layer: 'similarity',
        score: match.best.score,
        relationType: 'spelling_variant',
        confidence: match.best.score,
        directAuthorized: true
      });
      layersUsed.add('similarity');
      continue;
    }

    tokens.push(normalizedToken);
    resolutions.push({
      original: token,
      layer: 'none',
      canonical: token,
      score: 0
    });
    tokenDetails.push({ token: normalizedToken, original: token, layer: 'none', score: 0 });
  }

  return {
    normalized,
    normalizedWithPhrases: phraseText,
    allTokens,
    tokens: tokens.filter(Boolean),
    tokenDetails: tokenDetails.filter((detail) => detail.token),
    resolutions,
    ambiguities,
    layersUsed: [...layersUsed],
    expressions: expressionsList(expressionIndex)
  };
}

function expressionsList(expressionIndex) {
  return (expressionIndex?.list ?? []).map((entry) => ({
    text: entry.text,
    normalized: entry.normalized,
    key: entry.key,
    source: entry.source,
    confidence: entry.confidence
  }));
}

export function findSimilarWordsForTokens(tokens, lexicon, { limit = 3, threshold = 0.5 } = {}) {
  const options = [];
  const seen = new Set();
  for (const token of tokens) {
    const normalizedToken = normalizeComparable(token);
    if (!normalizedToken || normalizedToken.length < 3) continue;
    const scored = [];
    for (const candidate of lexicon.candidates) {
      if (!candidate.normalized) continue;
      if (candidate.normalized === normalizedToken) continue;
      const maxLen = Math.max(candidate.normalized.length, normalizedToken.length);
      const lengthDelta = Math.abs(candidate.normalized.length - normalizedToken.length);
      if (lengthDelta > Math.max(2, Math.ceil(maxLen * 0.4))) continue;
      const score = stringSimilarity(normalizedToken, candidate.normalized);
      if (score >= threshold) scored.push({ ...candidate, score });
    }
    scored.sort((a, b) => b.score - a.score);
    for (const item of scored) {
      if (seen.has(item.normalized)) continue;
      seen.add(item.normalized);
      options.push(item);
      if (options.length >= limit) return options;
    }
  }
  return options;
}
