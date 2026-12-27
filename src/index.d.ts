export type ErrorType = 'quota' | 'temporary' | 'configuration';

export type RelationType =
  | 'equivalent'
  | 'morphological'
  | 'abbreviation'
  | 'spelling_variant'
  | 'related'
  | 'broader'
  | 'narrower'
  | 'opposite';

export interface RelationEntryInput {
  term?: string;
  text?: string;
  synonym?: string;
  alias?: string;
  value?: string;
  question?: string;
  pergunta?: string;
  type?: RelationType | string;
  relation?: RelationType | string;
  relationType?: RelationType | string;
  confidence?: number;
  score?: number;
  weight?: number;
}

export type AliasInput = string | RelationEntryInput;

export interface ExpressionInput {
  text?: string;
  expression?: string;
  phrase?: string;
  term?: string;
  value?: string;
}

export type DiagnosticReasonCode =
  | 'NO_CANDIDATES'
  | 'LOW_QUERY_COVERAGE'
  | 'NO_DISCRIMINATIVE_TERM'
  | 'WEAK_FUZZY_MATCH'
  | 'MARGIN_NOT_MET'
  | 'AMBIGUOUS_CONCEPT'
  | 'MULTIPART_INCOMPLETE'
  | 'BODY_ONLY_MATCH'
  | 'INSUFFICIENT_EVIDENCE'
  | 'UNSUPPORTED_QUESTION'
  | 'COMPOSITION_FAILED'
  | 'RELATION_NOT_DIRECT'
  | 'ANSWER_ONLY_MATCH'
  | 'OUTPUT_GATE_REJECTED';


export interface RagMotorErrorPayload {
  type: ErrorType;
  message: string;
  retryable: boolean;
  ownerProblem: boolean;
  retryAfterSeconds?: number;
}

export class RagMotorError extends Error {
  type: ErrorType;
  retryable: boolean;
  ownerProblem: boolean;
  retryAfterSeconds?: number;
  constructor(options: {
    type: ErrorType;
    message: string;
    retryable?: boolean;
    ownerProblem?: boolean;
    retryAfterSeconds?: number;
  });
  toJSON(): RagMotorErrorPayload;
}

export const ERROR_TYPES: Readonly<{
  QUOTA: 'quota';
  TEMPORARY: 'temporary';
  CONFIGURATION: 'configuration';
}>;

export interface Link {
  name: string;
  address: string;
}

export interface QAItemInput {
  id?: string;
  question?: string;
  pergunta?: string;
  q?: string;
  title?: string;
  aliases?: AliasInput[];
  alternativeQuestions?: AliasInput[];
  perguntasAlternativas?: AliasInput[];
  keywords?: string[];
  palavrasChave?: string[];
  answer?: string;
  resposta?: string;
  a?: string;
  text?: string;
  content?: string;
  topic?: string;
  tema?: string;
  subject?: string;
  links?: Link[];
  vinculos?: Link[];
}

export interface ChunkInput {
  id?: string;
  title?: string;
  titulo?: string;
  theme?: string;
  tema?: string;
  topic?: string;
  text?: string;
  content?: string;
  aliases?: AliasInput[];
  alternativeQuestions?: AliasInput[];
  perguntasAlternativas?: AliasInput[];
  keywords?: string[];
  palavrasChave?: string[];
  links?: Link[];
}

export interface DocumentInput {
  id?: string;
  title?: string;
  titulo?: string;
  name?: string;
  text?: string;
  content?: string;
  body?: string;
  conteudo?: string;
  aliases?: AliasInput[];
  alternativeQuestions?: AliasInput[];
  perguntasAlternativas?: AliasInput[];
  keywords?: string[];
  palavrasChave?: string[];
  links?: Link[];
  chunks?: Array<ChunkInput | string>;
  trechos?: Array<ChunkInput | string>;
}

export interface BaseInput {
  qa?: QAItemInput[];
  questions?: QAItemInput[];
  perguntas?: QAItemInput[];
  faq?: QAItemInput[];
  items?: Array<QAItemInput | DocumentInput>;
  documents?: DocumentInput[];
  docs?: DocumentInput[];
  documentos?: DocumentInput[];
  chunks?: ChunkInput[];
  trechos?: ChunkInput[];
}

export interface QAItem {
  id: string;
  question: string;
  questionTokens: string[];
  questionNorm: string;
  questionNormFull: string;
  answer: string;
  answerTokens: string[];
  answerNorm: string;
  answerNormFull: string;
  aliases: string[];
  aliasNorms: string[];
  aliasMeta: Array<{
    text: string;
    normalized: string;
    relationType: RelationType;
    confidence: number;
    directAuthorized: boolean;
    weight: number;
    typed: boolean;
  }>;
  directAliasNorms: string[];
  keywords: string[];
  topic: string;
  links: Link[];
}

export interface ChunkItem {
  id: string;
  title: string;
  theme: string;
  sourceTitle: string;
  text: string;
  textTokens: string[];
  textNorm: string;
  textNormFull: string;
  titleTokens: string[];
  titleNorm: string;
  aliases: string[];
  aliasNorms: string[];
  aliasMeta: Array<{
    text: string;
    normalized: string;
    relationType: RelationType;
    confidence: number;
    directAuthorized: boolean;
    weight: number;
    typed: boolean;
  }>;
  directAliasNorms: string[];
  keywords: string[];
  links: Link[];
}

export interface PreparedBase {
  qa: QAItem[];
  chunks: ChunkItem[];
  topics: string[];
  expressions?: unknown;
  index?: RetrievalIndex;
}

export interface TermEntry {
  term: string;
  synonyms?: Array<string | RelationEntryInput>;
}

export interface TermsInput {
  product?: Array<string | TermEntry>;
  items?: Array<string | TermEntry>;
  list?: Array<string | TermEntry>;
  synonyms?: Record<string, string | RelationEntryInput | Array<string | RelationEntryInput>>;
  relations?: Array<Record<string, unknown>>;
  expressions?: Array<string | ExpressionInput>;
  context?: string;
  writingRules?: string | string[];
}

export interface ConversationInteraction {
  role?: string;
  text?: string;
  content?: string;
  question?: string;
  answer?: string;
}

export interface ContextTopicChange {
  from: string;
  to: string;
}

export interface ConversationSummary {
  level?: string;
  topic?: string;
  previousTopic?: string;
  topicChanged?: boolean;
  topicChanges?: ContextTopicChange[];
  recentTopics?: string[];
  lastSuggestions?: string[];
  lastContact?: { name?: string | null; address?: string | null } | null;
  text?: string;
  summary?: string;
  interactionCount?: number;
}

export interface AskContext {
  interactions?: Array<string | ConversationInteraction>;
  recent?: Array<string | ConversationInteraction>;
  summary?: string | ConversationSummary;
  topic?: string;
  text?: string;
}

export interface DeeperMaterialLink {
  name?: string;
  label?: string;
  address?: string;
  url?: string;
  href?: string;
}

export interface DeeperMaterialInput {
  text?: string;
  description?: string;
  name?: string;
  address?: string;
  url?: string;
  links?: DeeperMaterialLink[];
}

export interface AskOptions {
  context?: AskContext;
  noAnswerText?: string;
  noAnswerMessage?: string;
}

export interface EvidenceInfo {
  hasEvidence: boolean;
  strength: 'none' | 'weak' | 'strong';
  candidateCount: number;
  weightedCoverage: number;
}

export interface RetrievalConfig {
  directWeightedCoverage?: number;
  directMarginRatio?: number;
  directMarginDelta?: number;
  chunkWeightedCoverage?: number;
  combinedWeightedCoverage?: number;
  maxCandidates?: number;
  debug?: boolean;
  minEvidenceFloor?: number;
  evidenceMinCoverage?: number;
  maxEvidenceChars?: number;
  weakEvidenceCoverage?: number;
}

export interface ResolvedRetrievalConfig {
  directWeightedCoverage: number;
  directMarginRatio: number;
  directMarginDelta: number;
  chunkWeightedCoverage: number;
  combinedWeightedCoverage: number;
  maxCandidates: number;
  debug: boolean;
  minEvidenceFloor: number;
  evidenceMinCoverage: number;
  maxEvidenceChars: number;
  weakEvidenceCoverage: number;
}

export interface ModelConfig {
  provider?: string;
  model?: string;
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxTokens?: number;
  temperature?: number;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  adapter?:
    | {
        name?: string;
        complete(request: ModelCompletionRequest): Promise<ModelCompletionResult> | ModelCompletionResult;
      }
    | ((request: ModelCompletionRequest) => Promise<ModelCompletionResult> | ModelCompletionResult);
}

export interface ModelCompletionRequest {
  model: string;
  apiKey: string;
  system: string;
  messages: Array<{ role: string; content: string }>;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxTokens?: number;
  temperature?: number;
  headers?: Record<string, string>;
}

export interface ModelCompletionResult {
  text: string;
  usage?: unknown;
  raw?: unknown;
}

export interface RagMotorConfig {
  base?: BaseInput;
  terms?: TermsInput | Array<string | TermEntry>;
  synonyms?: Record<string, string | string[]>;
  extraWords?: string[];
  relations?: Array<Record<string, unknown>>;
  expressions?: Array<string | ExpressionInput>;
  termContext?: string;
  writingRules?: string | string[];
  contact?: string | { name?: string; address?: string; [key: string]: unknown };
  model?: ModelConfig;
  fetch?: typeof fetch;
  retrieval?: RetrievalConfig;
  deeperMaterial?: string | DeeperMaterialInput | DeeperMaterialLink | Array<string | DeeperMaterialInput | DeeperMaterialLink>;
  deeperMaterialLink?: string | DeeperMaterialInput | DeeperMaterialLink | Array<string | DeeperMaterialInput | DeeperMaterialLink>;
  deepDive?: string | DeeperMaterialInput | DeeperMaterialLink | Array<string | DeeperMaterialInput | DeeperMaterialLink>;
  advancedMaterial?: string | DeeperMaterialInput | DeeperMaterialLink | Array<string | DeeperMaterialInput | DeeperMaterialLink>;
  noAnswerText?: string;
  noAnswerMessage?: string;
  messages?: { noAnswer?: string };
}

export interface DiagnosticMatchedTerm {
  term: string;
  original?: string;
  kind: string;
  weight: number | null;
  idf?: number | null;
  fields?: string[];
  resolutionLayer?: string;
  relationType?: string | null;
  confidence?: number | null;
  directAuthorized?: boolean;
  expression?: boolean;
  expandedTerm?: string;
  weakFuzzyStem?: boolean;
}

export interface DiagnosticQuery {
  original: string;
  normalized: string;
  normalizedWithPhrases: string;
  tokens: string[];
  normalizedTokens: string[];
  resolvedTokens: string[];
  stems: string[];
  compoundExpressions: Array<{ text: string; unit: string; confidence: number }>;
  relations: Array<{
    original: string;
    canonical: string;
    relationType: string;
    confidence: number;
    directAuthorized: boolean;
  }>;
  expansionsUsed: string[];
  expansionDetails: Array<{
    original: string;
    expanded: string;
    layer: string;
    score: number;
  }>;
  unmatchedTokens: string[];
}

export interface DiagnosticCandidate {
  id: string;
  type: 'qa' | 'chunk';
  score: number | null;
  bm25Score: number | null;
  weightedCoverage: number | null;
  coverage?: number | null;
  strongFieldWeightedCoverage?: number | null;
  bodyWeightedCoverage?: number | null;
  phraseMatch?: boolean;
  fieldScores?: Record<string, number>;
  strategyScores?: Record<string, number>;
  relations?: Array<{
    term: string;
    canonical: string;
    relationType: string;
    confidence: number;
    directAuthorized: boolean;
  }>;
  expressions?: Array<{ text: string; unit: string }>;
  matchedTerms: DiagnosticMatchedTerm[];
}

export interface RejectedCandidateDiagnostic {
  id: string | null;
  type: string;
  reasonCode: DiagnosticReasonCode | string;
  score: number | null;
  weightedCoverage: number | null;
  strongFieldWeightedCoverage?: number | null;
  bodyWeightedCoverage?: number | null;
  margin?: {
    delta: number | null;
    ratio: number | null;
    pass: boolean;
    competitorId: string | null;
  } | null;
  details?: Record<string, unknown>;
  fieldScores?: Record<string, number>;
  strategyScores?: Record<string, number>;
  matchedTerms?: DiagnosticMatchedTerm[];
}

export interface DiagnosticQuestionPart {
  part: string;
  terms: string[];
  matchedTerms: string[];
  termCount: number;
  coverage: number;
}

export interface Diagnostics {
  route: 'direct' | 'combined' | 'model' | 'no-answer' | 'error';
  reasonCode: DiagnosticReasonCode | string | null;
  rejectionCodes: string[];
  query: DiagnosticQuery;
  details: Record<string, unknown> | null;
  topCandidateIds: string[];
  topCandidates: DiagnosticCandidate[];
  weightedCoverage: number | null;
  margin: {
    delta: number | null;
    ratio: number | null;
    pass: boolean;
    competitorId: string | null;
  } | null;
  matchedTermKinds: string[];
  rejectedCandidates: RejectedCandidateDiagnostic[];
  questionParts: DiagnosticQuestionPart[];
  combined: {
    attempted: boolean;
    succeeded: boolean;
    reasonCode: string | null;
    stage: string | null;
    pickIds: string[];
    coverage: number | null;
  } | null;
  composition: {
    attempted: boolean;
    succeeded: boolean;
    reasonCode: string | null;
    stage: string | null;
    pickIds: string[];
    coverage: number | null;
  } | null;
  localAnswerEvidence: {
    match?: string;
    reason?: string;
    selectedItemIds?: string[];
    decision?: Record<string, unknown>;
    evidence?: EvidenceInfo;
    selectedCandidates?: Array<Record<string, unknown>>;
  } | null;
  evidence?: EvidenceInfo;
}

export interface AnswerWarning {
  type: string;
  term?: string;
  variants?: string[];
  message: string;
}

export interface BaseAnswerResult {
  ok: true;
  semResposta: false;
  text: string;
  links: Link[];
  source: 'direct' | 'model';
  match?: 'qa' | 'chunk' | 'combined';
  items?: Array<{
    type: 'qa' | 'chunk';
    id: string;
    question?: string;
    topic?: string;
    title?: string;
    theme?: string;
    label?: string;
  }>;
  level?: string;
  parts?: string[];
  contextSummary?: ConversationSummary;
  summary?: ConversationSummary;
  warnings?: AnswerWarning[];
  diagnostics?: Diagnostics;
  evidence: EvidenceInfo;
}

export interface NoAnswerResult {
  ok: true;
  semResposta: true;
  needsClarification?: boolean;
  text: string;
  links: Link[];
  options: string[];
  suggestions: string[];
  topics: string[];
  nearbyQuestions: string[];
  contact: { name: string; address: string | null } | null;
  source: 'none';
  level?: string;
  parts?: string[];
  contextSummary?: ConversationSummary;
  summary?: ConversationSummary;
  warnings?: AnswerWarning[];
  diagnostics?: Diagnostics;
  evidence: EvidenceInfo;
}

export interface ErrorResult {
  ok: false;
  error: RagMotorErrorPayload;
  contextSummary?: ConversationSummary;
  summary?: ConversationSummary;
  warnings?: AnswerWarning[];
  diagnostics?: Diagnostics;
  evidence: EvidenceInfo;
}

export type AskResult = BaseAnswerResult | NoAnswerResult | ErrorResult;

export interface MotorStats {
  qaCount: number;
  chunkCount: number;
  topicCount: number;
  modelConfigured: boolean;
  indexedRecordCount: number;
  vocabularySize: number;
  aliasCount: number;
  keywordCount: number;
}

export interface RagMotor {
  ask(question: string, options?: AskOptions): Promise<AskResult>;
  updateBase(base: BaseInput): MotorStats;
  getTopics(): string[];
  getStats(): MotorStats;
}

export function createRagMotor(config?: RagMotorConfig): RagMotor;

export const DEFAULT_RETRIEVAL_CONFIG: Readonly<ResolvedRetrievalConfig>;
export function validateRetrievalConfig(input?: RetrievalConfig): ResolvedRetrievalConfig;

export interface AnalyzedToken {
  surface: string;
  stem: string;
  original?: string;
}

export interface QueryTerm {
  surface: string;
  stem: string;
  original: string;
  resolutionLayer: 'exact' | 'synonym' | 'similarity' | 'none' | string;
  resolutionScore: number;
  matchWeight: number;
}

export interface ResolvedQuestion {
  normalized: string;
  normalizedWithPhrases: string;
  allTokens: string[];
  tokens: string[];
  tokenDetails: Array<{
    token: string;
    original: string;
    layer: string;
    score: number;
    tie?: boolean;
  }>;
  resolutions: Array<Record<string, unknown>>;
  ambiguities: Array<{ token: string; options: string[]; candidates: unknown[] }>;
  layersUsed: string[];
}

export interface QueryAnalysis {
  normalized: string;
  normalizedWithPhrases: string;
  tokens: string[];
  terms: QueryTerm[];
  resolved: ResolvedQuestion;
}

export interface CandidateMatchedTerm {
  termIndex: number;
  term: string;
  original: string;
  kind: string;
  weight: number;
  idf: number;
  fields: string[];
  resolutionLayer: string;
  weakFuzzyStem: boolean;
  weakFuzzy: boolean;
}

export interface SearchCandidate {
  type: 'qa' | 'chunk';
  item: QAItem | ChunkItem;
  score: number;
  bm25Score: number;
  coverage: number;
  weightedCoverage: number;
  strongFieldMatched: boolean;
  strongFieldWeightedCoverage: number;
  weakFuzzyStem: boolean;
  weakFuzzy: boolean;
  bodyWeightedCoverage: number;
  totalQueryIdf: number;
  matchedTerms: CandidateMatchedTerm[];
  fieldScores: Record<string, number>;
  phraseMatch: boolean;
  phraseBonus: number;
  proximityBonus: number;
  contextBoost: number;
  topicBoost: number;
  questionScore?: number;
  answerScore?: number;
  questionCoverage?: number;
  answerCoverage?: number;
  questionSimilarity?: number;
  bodyScore?: number;
  titleScore?: number;
  bodyCoverage?: number;
  titleCoverage?: number;
}

export interface RetrievalIndex {
  records: Array<{
    index: number;
    id: string;
    type: 'qa' | 'chunk';
    item: QAItem | ChunkItem;
    fields: Record<string, {
      tokens: AnalyzedToken[];
      length: number;
      tfSurface: Map<string, number>;
      tfStem: Map<string, number>;
      text: string;
    }>;
    phraseTexts: Record<string, string>;
    fieldWeights: Record<string, number>;
  }>;
  recordCount: number;
  surfaceIndex: Map<string, Map<number, Map<string, number>>>;
  stemIndex: Map<string, Map<number, Map<string, number>>>;
  dfSurface: Map<string, Set<number>>;
  dfStem: Map<string, Set<number>>;
  averageFieldLengths: Record<string, number>;
  vocabulary: string[];
  aliasCount: number;
  keywordCount: number;
}

export function stemPortuguese(token: string, protectedTerms?: Set<string>): string;
export function buildProtectedTermSet(terms?: unknown, synonyms?: unknown): Set<string>;
export function analyzeToken(surface: string, options?: { protectedTerms?: Set<string> }): AnalyzedToken | null;
export function analyzeTextTokens(
  text: string,
  options?: { lexicon?: unknown; protectedTerms?: Set<string> }
): AnalyzedToken[];
export function analyzeQuery(
  question: string,
  lexicon: unknown,
  options?: { knownTokens?: Set<string>; protectedTerms?: Set<string> }
): QueryAnalysis;
export function buildRetrievalIndex(
  base: PreparedBase | BaseInput,
  options?: { lexicon?: unknown; protectedTerms?: Set<string> }
): RetrievalIndex;
export function searchIndex(
  index: RetrievalIndex,
  options?: {
    queryTerms?: QueryTerm[];
    queryPhrase?: string;
    context?: AskContext;
    protectedTerms?: Set<string>;
  }
): SearchCandidate[];
export function analyzeQueryTokensToTerms(
  queryTokens: string[],
  options?: { protectedTerms?: Set<string> }
): QueryTerm[];
export function smoothedIdf(df: number, recordCount: number): number;

export const DEFAULT_FIELD_WEIGHTS: Readonly<{
  qa: Readonly<{ question: number; aliases: number; keywords: number; topic: number; answer: number }>;
  chunk: Readonly<{ title: number; aliases: number; keywords: number; body: number }>;
}>;

export const BM25_PARAMS: Readonly<{
  k1: number;
  b: number;
  maxFuzzyExpansionsPerTerm: number;
  fuzzyExpansionThreshold: number;
}>;

export const MATCH_WEIGHTS: Readonly<{
  exact: number;
  synonym: number;
  stem: number;
  fuzzyMax: number;
}>;

export function normalizeText(text: string): string;
export function normalizeQuestion(text: string): string;
export function tokenize(
  text: string,
  options?: { keepStopwords?: boolean; expand?: boolean }
): string[];
export function stringSimilarity(a: string, b: string): number;
export function damerauLevenshtein(a: string, b: string): number;
export function phoneticKey(value: string): string;

export function buildLexicon(input?: {
  terms?: TermsInput | Array<string | TermEntry>;
  synonyms?: Record<string, string | string[]>;
  extraWords?: string[];
}): {
  entries: Map<string, { term: string; normalized: string; canonical: string; source: string; layer: string }>;
  synonymsMap: Map<string, { term: string; normalized: string; source: string; layer: string; synonym: string }>;
  phrases: Array<Record<string, unknown>>;
  candidates: Array<{ term: string; normalized: string; canonical: string; source: string; layer: string }>;
  ownerCandidates: Array<{ term: string; normalized: string; canonical: string; source: string; layer: string }>;
};
export function resolveQuestion(
  question: string,
  lexicon: unknown,
  options?: { knownTokens?: Set<string> }
): ResolvedQuestion;
export const GENERAL_PORTUGUESE_WORDS: readonly string[];

export function chunkDocument(doc: DocumentInput | string, documentIndex?: number): Array<{
  title: string;
  theme: string;
  text: string;
  links?: Link[];
  id?: string;
}>;
export function chunkDocuments(documents?: Array<DocumentInput | string>): Array<{
  title: string;
  theme: string;
  text: string;
  links?: Link[];
  id?: string;
}>;
export function prepareBase(base?: BaseInput, options?: { lexicon?: unknown; protectedTerms?: Set<string> }): PreparedBase;

export function searchBase(input: {
  query?: string;
  queryTokens?: string[];
  queryNorm?: string;
  queryTerms?: QueryTerm[];
  base: PreparedBase;
  context?: AskContext;
  lexicon?: unknown;
  protectedTerms?: Set<string>;
}): SearchCandidate[];
export function searchNearbyQuestions(
  queryTokens: string[],
  queryNorm: string,
  base: PreparedBase,
  limit?: number
): Array<{ question: string; answer: string; score: number }>;

export function sanitizeText(
  raw: string,
  options?: { links?: Link[]; knownLinks?: Link[]; internalIds?: string[]; internalTitles?: string[] }
): { text: string; links: Link[] };
export function containsAbsolutePromise(text: string): boolean;
export function softenAbsolutePromises(text: string): string;
export function containsProviderOrQuotaMention(text: string): boolean;
export function findBackstageLeaks(text: string, options?: { internalIds?: string[] }): string[];
export function containsBackstageMention(text: string, options?: { internalIds?: string[] }): boolean;
export function removeBackstageSentences(text: string, options?: { internalIds?: string[] }): string;
export function getContextInteractions(context?: AskContext): Array<{
  role?: string;
  text?: string;
  question?: string;
  answer?: string;
}>;
export function normalizeDeeperMaterial(input?: unknown): {
  text: string;
  links: Link[];
};
export function extractPreviousOffers(context?: AskContext): {
  suggestions: Set<string>;
  contactKeys: Set<string>;
  contactOffered: boolean;
};
export function buildUpdatedContextSummary(input: {
  question: string;
  level: string;
  context?: AskContext;
  base: PreparedBase;
  candidates?: SearchCandidate[];
  result?: AskResult;
}): ConversationSummary;
export function splitSentences(text: string): string[];
export function countWords(text: string): number;
export function splitSentencesIntoParts(
  sentences: string[],
  options?: { target?: number; min?: number; max?: number }
): string[];
export function splitMessageParts(text: string, options?: { target?: number; min?: number; max?: number }): string[];
export function formatMessageParts(
  text: string,
  options?: { target?: number; min?: number; max?: number }
): { parts: string[]; text: string };
export function detectTermInconsistencies(input: {
  terms?: TermsInput | Array<string | TermEntry>;
  synonyms?: Record<string, string | string[]>;
  termContext?: string;
  base: PreparedBase;
  context?: AskContext;
}): AnswerWarning[];
export function detectLevel(question: string, context?: AskContext, topicHint?: string): string;
export function assembleModelRequest(input: {
  question: string;
  level: string;
  context?: AskContext;
  candidates: SearchCandidate[];
  evidence?: Array<{ type: 'qa' | 'chunk'; id: string; title: string; text: string }>;
  base: PreparedBase;
  terms?: TermsInput | Array<string | TermEntry>;
  termContext?: string;
  writingRules?: string | string[];
  config?: RagMotorConfig;
}): { system: string; messages: Array<{ role: string; content: string }>; level: string; includeContext: boolean };
export function parseModelResponse(raw: unknown): { noAnswer: boolean; text: string };
export function repairTruncatedModelText(raw: unknown): {
  status: 'complete' | 'repaired' | 'incomplete';
  text: string;
};

export function classifyProviderError(input?: {
  status?: number;
  headers?: Headers | Record<string, string>;
  body?: unknown;
  message?: string;
  apiKey?: string;
  cause?: unknown;
}): RagMotorError;
export function parseRetryAfter(
  headers?: Headers | Record<string, string>,
  body?: unknown,
  message?: string
): number | undefined;

export function getAdapter(provider?: string): {
  name: string;
  defaultBaseUrl?: string;
  complete(request: ModelCompletionRequest): Promise<ModelCompletionResult>;
};
export function listProviders(): string[];
export function createModelClient(
  modelConfig?: ModelConfig,
  options?: { fetchImpl?: typeof fetch; customAdapter?: ModelConfig['adapter'] }
): {
  provider: string;
  model: string;
  baseUrl?: string;
  timeoutMs: number;
  complete(input: { system: string; messages: Array<{ role: string; content: string }> }): Promise<ModelCompletionResult>;
};

export const DIAGNOSTIC_REASON_CODES: Readonly<Record<string, string>>;
export const DIRECT_RELATION_TYPES: readonly RelationType[];
export const RETRIEVAL_ONLY_RELATION_TYPES: readonly RelationType[];
export const RELATION_TYPES: readonly RelationType[];
export function normalizeRelationType(value?: string, defaultType?: RelationType): RelationType;
export function normalizeRelationConfidence(value?: number, defaultConfidence?: number): number;
export function isDirectRelationType(type?: string): boolean;
export function isRetrievalOnlyRelationType(type?: string): boolean;
export function relationBaseWeight(type?: string): number;
export function relationWeight(type?: string, confidence?: number): number;
export function normalizeRelationObject(entry: unknown, options?: Record<string, unknown>): { text: string; relationType: RelationType; confidence: number; directAuthorized: boolean; weight: number; typed: boolean } | null;
export function buildExpressions(input?: { base?: unknown; expressions?: unknown; terms?: unknown }): { list: Array<Record<string, unknown>>; byNormalized: Map<string, Record<string, unknown>>; byFirstWord: Map<string, Array<Record<string, unknown>>> };
export function matchExpressionsInWords(words: string[], expressionIndex?: unknown): Array<Record<string, unknown>>;
export function splitQuestionPartsDetailed(rawQuestion: string, queryTerms?: QueryTerm[]): Array<{ text: string; termIndices: number[]; terms: string[] }>;
export function getQuestionPartCoverage(rawQuestion: string, queryTerms?: QueryTerm[], candidate?: SearchCandidate): DiagnosticQuestionPart[];
export function getQuestionPartCoverageForCandidates(rawQuestion: string, queryTerms?: QueryTerm[], candidates?: SearchCandidate[]): DiagnosticQuestionPart[];
