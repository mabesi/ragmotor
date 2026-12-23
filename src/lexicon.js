import { normalizeQuestion, normalizeWord, tokenize } from './normalizer.js';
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
      .filter((value) => typeof value === 'string' && value.trim() !== '')
      .map((value) => value.trim());
    return { term, synonyms };
  }
  return { term: '', synonyms: [] };
}

export function buildLexicon({ terms, synonyms, extraWords = [] } = {}) {
  const entries = new Map();
  const synonymsMap = new Map();
  const phrases = [];

  const addEntry = ({ term, source, layer = 'similarity', canonical }) => {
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
        layer
      });
    }
  };

  const addSynonym = (synonym, canonicalTerm) => {
    if (!synonym || !canonicalTerm) return;
    const normalizedSynonym = normalizeComparable(synonym);
    if (!normalizedSynonym) return;
    const canonicalNorm = normalizeComparable(canonicalTerm);
    synonymsMap.set(normalizedSynonym, {
      term: canonicalTerm,
      normalized: canonicalNorm,
      source: 'owner',
      layer: 'synonym',
      synonym
    });
    if (/\s/.test(synonym.trim())) {
      phrases.push({
        normalized: normalizeQuestion(synonym),
        term: canonicalTerm,
        canonical: canonicalTerm,
        source: 'owner',
        layer: 'synonym'
      });
    }
    addEntry({ term: synonym, source: 'owner', layer: 'synonym', canonical: canonicalTerm });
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
        if (typeof synonym === 'string' && synonym.trim()) {
          addSynonym(synonym.trim(), canonical);
          addEntry({ term: canonical, source: 'owner', layer: 'exact', canonical });
        }
      }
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

  return {
    entries,
    synonymsMap,
    phrases,
    candidates: [...entries.values()],
    ownerCandidates: [...entries.values()].filter((entry) => entry.source === 'owner')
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
        phrase: true
      });
    }
  }
  return { text: text.trim().replace(/\s+/g, ' '), resolutions };
}

export function resolveQuestion(question, lexicon, { knownTokens } = {}) {
  const normalized = normalizeQuestion(question);
  const { text: phraseText, resolutions: phraseResolutions } = applyPhrases(normalized, lexicon);
  const allTokens = tokenize(phraseText, { keepStopwords: true, expand: false });
  const content = tokenize(phraseText, { keepStopwords: false, expand: false });
  const known = knownTokens instanceof Set ? knownTokens : new Set(knownTokens ?? []);

  const resolutions = [...phraseResolutions];
  const ambiguities = [];
  const tokens = [];
  const tokenDetails = [];
  const layersUsed = new Set(phraseResolutions.map((resolution) => resolution.layer));

  for (const token of content) {
    const normalizedToken = normalizeComparable(token);
    const exactEntry = lexicon.entries.get(normalizedToken);
    if (exactEntry) {
      const canonicalToken = normalizeComparable(exactEntry.canonical);
      tokens.push(canonicalToken);
      const layer = exactEntry.layer === 'synonym' ? 'synonym' : 'exact';
      resolutions.push({
        original: token,
        layer,
        term: exactEntry.term,
        canonical: exactEntry.canonical,
        score: 1
      });
      tokenDetails.push({ token: canonicalToken, original: token, layer, score: 1 });
      layersUsed.add(layer);
      continue;
    }

    const synonymEntry = lexicon.synonymsMap.get(normalizedToken);
    if (synonymEntry) {
      const canonicalToken = normalizeComparable(synonymEntry.canonical);
      tokens.push(canonicalToken);
      resolutions.push({
        original: token,
        layer: 'synonym',
        term: synonymEntry.term,
        canonical: synonymEntry.canonical,
        score: 1,
        synonym: synonymEntry.synonym
      });
      tokenDetails.push({ token: canonicalToken, original: token, layer: 'synonym', score: 1 });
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
        score: match.best.score
      });
      tokenDetails.push({
        token: canonicalToken,
        original: token,
        layer: 'similarity',
        score: match.best.score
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
    layersUsed: [...layersUsed]
  };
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
