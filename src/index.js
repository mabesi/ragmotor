export { createRagMotor } from './engine.js';
export { RagMotorError, ERROR_TYPES, classifyProviderError, parseRetryAfter } from './errors.js';
export { getAdapter, listProviders, createModelClient } from './model/adapters.js';
export {
  sanitizeText,
  containsAbsolutePromise,
  softenAbsolutePromises,
  containsProviderOrQuotaMention,
  findBackstageLeaks,
  containsBackstageMention,
  removeBackstageSentences
} from './sanitize.js';
export {
  getContextInteractions,
  normalizeDeeperMaterial,
  extractPreviousOffers,
  buildUpdatedContextSummary
} from './context.js';
export { splitMessageParts, formatMessageParts, splitSentencesIntoParts, countWords } from './message.js';
export { normalizeText, normalizeQuestion, tokenize } from './normalizer.js';
export { stringSimilarity, damerauLevenshtein, phoneticKey } from './similarity.js';
export { buildLexicon, resolveQuestion, GENERAL_PORTUGUESE_WORDS } from './lexicon.js';
export { chunkDocument, chunkDocuments } from './chunker.js';
export { prepareBase } from './base.js';
export { searchBase, searchNearbyQuestions } from './search.js';
export {
  detectLevel,
  assembleModelRequest,
  parseModelResponse,
  repairTruncatedModelText
} from './model/prompt.js';
export { detectTermInconsistencies } from './terms.js';
export { stemPortuguese, buildProtectedTermSet } from './retrieval/stemmer.js';
export { analyzeToken, analyzeTextTokens, analyzeQuery } from './retrieval/analyzer.js';
export {
  buildRetrievalIndex,
  searchIndex,
  analyzeQueryTokensToTerms,
  DEFAULT_FIELD_WEIGHTS,
  BM25_PARAMS,
  MATCH_WEIGHTS,
  smoothedIdf
} from './retrieval/index.js';
export { DEFAULT_RETRIEVAL_CONFIG, validateRetrievalConfig } from './retrieval/config.js';
export { DIAGNOSTIC_REASON_CODES } from './reasons.js';
export {
  DIRECT_RELATION_TYPES,
  RETRIEVAL_ONLY_RELATION_TYPES,
  RELATION_TYPES,
  normalizeRelationType,
  normalizeRelationConfidence,
  isDirectRelationType,
  isRetrievalOnlyRelationType,
  relationBaseWeight,
  relationWeight,
  normalizeRelationObject
} from './relations.js';
export { buildExpressions, matchExpressionsInWords } from './expressions.js';
