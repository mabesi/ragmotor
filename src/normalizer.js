export const ABBREVIATIONS = Object.freeze({
  vc: 'voce',
  vcs: 'voces',
  pq: 'porque',
  q: 'que',
  qq: 'qualquer',
  td: 'tudo',
  tb: 'tambem',
  tbm: 'tambem',
  tmb: 'tambem',
  msm: 'mesmo',
  mto: 'muito',
  mt: 'muito',
  blz: 'beleza',
  vlw: 'valeu',
  obg: 'obrigado',
  obgd: 'obrigado',
  qnd: 'quando',
  qdo: 'quando',
  qto: 'quanto',
  qta: 'quanta',
  qts: 'quantos',
  qtas: 'quantas',
  pqna: 'pequena',
  pqno: 'pequeno',
  hrs: 'horas',
  hr: 'hora',
  min: 'minutos',
  seg: 'segundos',
  dps: 'depois',
  dpois: 'depois',
  agr: 'agora',
  aq: 'aqui',
  ai: 'aqui',
  ta: 'esta',
  tah: 'esta',
  to: 'estou',
  tou: 'estou',
  eh: 'e',
  ne: 'nao',
  naum: 'nao',
  n: 'nao',
  c: 'com',
  p: 'para',
  pra: 'para',
  pro: 'para',
  qr: 'quer',
  qro: 'quero',
  qrms: 'queremos',
  pfv: 'por favor',
  pf: 'por favor',
  flw: 'falou',
  bj: 'beijo',
  abs: 'abraco',
  add: 'adicionar',
  msg: 'mensagem',
  msgm: 'mensagem',
  resp: 'resposta',
  info: 'informacao',
  infos: 'informacoes',
  conf: 'configuracao',
  config: 'configuracao',
  cad: 'cadastro',
  cadastrar: 'cadastrar',
  senh: 'senha',
  usu: 'usuario',
  user: 'usuario',
  pag: 'pagamento',
  pgt: 'pagamento',
  boleto: 'boleto',
  rel: 'relatorio',
  relatorio: 'relatorio',
  arq: 'arquivo',
  doc: 'documento',
  docs: 'documentos',
  ex: 'exemplo',
  num: 'numero',
  nro: 'numero',
  tel: 'telefone',
  cel: 'celular',
  end: 'endereco',
  qqcoisa: 'qualquer coisa'
});

export const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'pelo', 'pela', 'pelos', 'pelas', 'para',
  'com', 'sem', 'sob', 'sobre', 'entre', 'ate', 'e', 'ou', 'mas', 'porem', 'contudo',
  'que', 'qual', 'quais', 'quem', 'quando', 'onde', 'como', 'porque', 'porquê',
  'quanto', 'quantos', 'quantas', 'cujo', 'cuja', 'se', 'eu', 'tu', 'ele', 'ela',
  'nos', 'vos', 'eles', 'elas', 'me', 'te', 'lhe', 'lhes', 'nos', 'vos', 'meu',
  'minha', 'meus', 'minhas', 'teu', 'tua', 'teus', 'tuas', 'seu', 'sua', 'seus',
  'suas', 'nosso', 'nossa', 'nossos', 'nossas', 'este', 'esta', 'estes', 'estas',
  'isto', 'esse', 'essa', 'esses', 'essas', 'isso', 'aquele', 'aquela', 'aqueles',
  'aquelas', 'aquilo', 'ja', 'ainda', 'tambem', 'so', 'apenas', 'muito', 'mais',
  'menos', 'bem', 'mal', 'nao', 'sim', 'sim', 'ser', 'sou', 'es', 'e', 'somos',
  'sao', 'era', 'eram', 'foi', 'foram', 'seja', 'sera', 'serao', 'estar', 'estou',
  'esta', 'estamos', 'estao', 'estava', 'estavam', 'esteve', 'estiver', 'ter', 'tenho',
  'tem', 'temos', 'tem', 'tinha', 'tinham', 'teve', 'ter', 'haver', 'ha', 'havia',
  'fazer', 'faco', 'faz', 'fazemos', 'fazem', 'fez', 'poder', 'posso', 'pode',
  'podemos', 'podem', 'podia', 'poderiam', 'querer', 'quero', 'quer', 'queremos',
  'querem', 'queria', 'dever', 'devo', 'deve', 'devemos', 'devem', 'voce', 'voces',
  'aqui', 'ai', 'la', 'ali', 'entao', 'assim', 'tipo', 'coisa', 'algum', 'alguma',
  'alguns', 'algumas', 'nenhum', 'nenhuma', 'todo', 'toda', 'todos', 'todas', 'outro',
  'outra', 'outros', 'outras', 'mesmo', 'mesma', 'mesmos', 'mesmas', 'proprio',
  'propria', 'cada', 'varios', 'varias', 'tanto', 'tanta', 'tantos', 'tantas',
  'qualquer', 'quaisquer', 'cerca', 'depois', 'antes', 'durante', 'agora', 'hoje',
  'ontem', 'amanha', 'sempre', 'nunca', 'jamais', 'talvez', 'possivelmente', 'sim',
  'nao', 'obrigado', 'obrigada', 'por', 'favor', 'oi', 'ola', 'bom', 'boa', 'dia',
  'tarde', 'noite', 'tudo', 'nada', 'algo', 'alguem', 'ninguem', 'pessoa', 'gente',
  'valeu', 'beleza', 'falou', 'abraco', 'beijo', 'ver', 'explicar', 'explicacao',
  'saber', 'gostaria', 'gostariamos', 'preciso', 'precisamos', 'consigo', 'consegue',
  'conseguir', 'problema', 'poderia', 'poderiam', 'favor'
]);

export function stripAccents(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function normalizeWord(word) {
  const lowered = stripAccents(String(word ?? ''))
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]/g, '');
  if (!lowered) return '';
  return ABBREVIATIONS[lowered] ?? lowered;
}

export function expandAbbreviations(text) {
  return String(text ?? '')
    .replace(/\bp\//gi, ' para ')
    .replace(/\bc\//gi, ' com ')
    .replace(/\bpra\b/gi, ' para ')
    .replace(/\bpro\b/gi, ' para ');
}

export function normalizeText(text) {
  const expanded = expandAbbreviations(text);
  return stripAccents(expanded)
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeQuestion(text) {
  return normalizeText(text)
    .split(' ')
    .filter(Boolean)
    .map((token) => ABBREVIATIONS[token] ?? token)
    .join(' ');
}

export function tokenize(text, { keepStopwords = false, expand = true } = {}) {
  let source = String(text ?? '');
  if (expand) source = expandAbbreviations(source);
  const normalized = stripAccents(source)
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!normalized) return [];
  const tokens = normalized
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => ABBREVIATIONS[token] ?? token)
    .filter((token) => token.length > 0);
  if (keepStopwords) return tokens;
  return tokens.filter((token) => !STOPWORDS.has(token));
}

export function contentTokens(text) {
  return tokenize(text, { keepStopwords: false });
}

export function tokensMatch(a, b) {
  if (a === b) return true;
  if (!a || !b) return false;
  if (a.length > 4 && b.length > 4) {
    const aSingular = a.endsWith('s') ? a.slice(0, -1) : a;
    const bSingular = b.endsWith('s') ? b.slice(0, -1) : b;
    if (aSingular === bSingular) return true;
  }
  return false;
}

export function singularize(token) {
  if (typeof token !== 'string' || token.length <= 4) return token;
  return token.endsWith('s') ? token.slice(0, -1) : token;
}
