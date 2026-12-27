import { normalizeText, tokenize } from '../normalizer.js';
import { normalizeComparable, stringSimilarity, thresholdForLength } from '../similarity.js';
import { analyzeTextTokens, analyzeToken } from './analyzer.js';
import { buildExpressions } from '../expressions.js';

export const DEFAULT_FIELD_WEIGHTS = Object.freeze({
  qa: Object.freeze({ question: 5.0, aliases: 4.5, keywords: 3.5, topic: 2.0, answer: 1.0 }),
  chunk: Object.freeze({ title: 3.0, aliases: 4.0, keywords: 3.5, body: 1.0 })
});

export const BM25_PARAMS = Object.freeze({
  k1: 1.2,
  b: 0.75,
  maxFuzzyExpansionsPerTerm: 3,
  fuzzyExpansionThreshold: 0.78
});

export const MATCH_WEIGHTS = Object.freeze({
  exact: 1.0,
  synonym: 0.98,
  stem: 0.92,
  fuzzyMax: 0.85
});

export function smoothedIdf(df, recordCount) {
  if (!Number.isFinite(df) || df < 0) df = 0;
  if (!Number.isFinite(recordCount) || recordCount <= 0) recordCount = 1;
  return Math.max(0, Math.log(1 + (recordCount - df + 0.5) / (df + 0.5)));
}

function fieldTextsForRecord(type, item) {
  if (type === 'qa') {
    return {
      question: item.question ?? '',
      aliases: (item.aliases ?? []).join(' '),
      keywords: (item.keywords ?? []).join(' '),
      topic: item.topic ?? '',
      answer: item.answer ?? ''
    };
  }
  return {
    title: `${item.title ?? ''} ${item.theme ?? ''}`.trim(),
    aliases: (item.aliases ?? []).join(' '),
    keywords: (item.keywords ?? []).join(' '),
    body: item.text ?? ''
  };
}

function addPosting(indexMap, key, recordIndex, field, count) {
  if (!key) return;
  let postings = indexMap.get(key);
  if (!postings) {
    postings = new Map();
    indexMap.set(key, postings);
  }
  let recordPosting = postings.get(recordIndex);
  if (!recordPosting) {
    recordPosting = new Map();
    postings.set(recordIndex, recordPosting);
  }
  recordPosting.set(field, (recordPosting.get(field) ?? 0) + count);
}

function addDf(dfMap, key, recordIndex) {
  if (!key) return;
  let set = dfMap.get(key);
  if (!set) {
    set = new Set();
    dfMap.set(key, set);
  }
  set.add(recordIndex);
}

export function buildRetrievalIndex(base, { lexicon, protectedTerms, expressions } = {}) {
  const expressionIndex = expressions ?? base?.expressions ?? lexicon?.expressions ?? buildExpressions({ base });
  const records = [];
  const surfaceIndex = new Map();
  const stemIndex = new Map();
  const dfSurface = new Map();
  const dfStem = new Map();
  const fieldLengthSums = new Map();
  const fieldLengthCounts = new Map();
  let aliasCount = 0;
  let keywordCount = 0;

  const addRecord = (type, item) => {
    const recordIndex = records.length;
    const fieldTexts = fieldTextsForRecord(type, item);
    const fields = {};
    const phraseTexts = {};
    const aliasRelations = new Map();
    for (const meta of item.aliasMeta ?? []) {
      const tokens = analyzeTextTokens(meta.text, { lexicon, protectedTerms, expressions: expressionIndex });
      const relation = {
        relationType: meta.relationType ?? 'equivalent',
        confidence: meta.confidence ?? 1,
        directAuthorized: meta.directAuthorized !== false,
        weight: meta.weight ?? 1
      };
      for (const token of tokens) {
        for (const key of [token.surface, token.stem]) {
          if (!key) continue;
          const existing = aliasRelations.get(key);
          if (
            !existing ||
            (relation.directAuthorized && !existing.directAuthorized) ||
            (relation.directAuthorized === existing.directAuthorized &&
              relation.weight > existing.weight)
          ) {
            aliasRelations.set(key, relation);
          }
        }
      }
    }

    for (const [field, text] of Object.entries(fieldTexts)) {
      const tokens = analyzeTextTokens(text, { lexicon, protectedTerms, expressions: expressionIndex });
      const tfSurface = new Map();
      const tfStem = new Map();
      for (const token of tokens) {
        tfSurface.set(token.surface, (tfSurface.get(token.surface) ?? 0) + 1);
        tfStem.set(token.stem, (tfStem.get(token.stem) ?? 0) + 1);
      }
      fields[field] = {
        tokens,
        length: tokens.length,
        tfSurface,
        tfStem,
        text: normalizeText(text)
      };
      phraseTexts[field] = fields[field].text;

      fieldLengthSums.set(field, (fieldLengthSums.get(field) ?? 0) + tokens.length);
      fieldLengthCounts.set(field, (fieldLengthCounts.get(field) ?? 0) + 1);
    }

    if (type === 'qa') {
      aliasCount += item.aliases?.length ?? 0;
      keywordCount += item.keywords?.length ?? 0;
    } else {
      aliasCount += item.aliases?.length ?? 0;
      keywordCount += item.keywords?.length ?? 0;
    }

    const record = {
      index: recordIndex,
      id: item.id,
      type,
      item,
      fields,
      phraseTexts,
      aliasRelations,
      fieldWeights: DEFAULT_FIELD_WEIGHTS[type]
    };
    records.push(record);

    for (const [field, fieldData] of Object.entries(fields)) {
      for (const [surface, count] of fieldData.tfSurface.entries()) {
        addPosting(surfaceIndex, surface, recordIndex, field, count);
        addDf(dfSurface, surface, recordIndex);
      }
      for (const [stem, count] of fieldData.tfStem.entries()) {
        addPosting(stemIndex, stem, recordIndex, field, count);
        addDf(dfStem, stem, recordIndex);
      }
    }
  };

  for (const item of base.qa ?? []) addRecord('qa', item);
  for (const item of base.chunks ?? []) addRecord('chunk', item);

  const averageFieldLengths = {};
  for (const [field, sum] of fieldLengthSums.entries()) {
    const count = fieldLengthCounts.get(field) ?? 1;
    averageFieldLengths[field] = count > 0 ? sum / count : 0;
  }

  return {
    records,
    recordCount: records.length,
    surfaceIndex,
    stemIndex,
    dfSurface,
    dfStem,
    averageFieldLengths,
    vocabulary: [...surfaceIndex.keys()],
    aliasCount,
    keywordCount
  };
}

function contextTokenInfo(context, protectedTerms) {
  if (!context) return { tokens: new Map(), totalWeight: 0, topicTokens: new Set() };
  const interactions = Array.isArray(context.interactions)
    ? context.interactions.slice(-8)
    : Array.isArray(context.recent)
      ? context.recent.slice(-8)
      : [];
  const tokens = new Map();
  const addToken = (token, weight) => {
    const analyzed = analyzeToken(token, { protectedTerms });
    if (!analyzed) return;
    for (const key of [analyzed.surface, analyzed.stem]) {
      if (!key) continue;
      tokens.set(key, Math.max(tokens.get(key) ?? 0, weight));
    }
  };
  const addText = (text, weight) => {
    for (const token of tokenize(text)) addToken(token, weight);
  };

  interactions.forEach((interaction, index) => {
    const weight = (index + 1) ** 6;
    if (typeof interaction === 'string') {
      addText(interaction, weight);
    } else if (interaction && typeof interaction === 'object') {
      addText(
        [
          interaction.question ?? '',
          interaction.answer ?? '',
          interaction.text ?? '',
          interaction.content ?? ''
        ].join(' '),
        weight
      );
    }
  });
  if (typeof context.text === 'string') addText(context.text, 36);
  if (typeof context.summary === 'string') {
    addText(context.summary, 64);
  } else if (context.summary && typeof context.summary === 'object') {
    addText(
      [
        context.summary.topic ?? '',
        context.summary.text ?? '',
        context.summary.summary ?? '',
        context.summary.previousTopic ?? ''
      ].join(' '),
      64
    );
    if (Array.isArray(context.summary.topicChanges)) {
      for (const change of context.summary.topicChanges) {
        if (change && typeof change === 'object') {
          addText(`${change.from ?? ''} ${change.to ?? ''}`, 64);
        }
      }
    }
  }
  if (context.topic) addText(String(context.topic), 100);

  let totalWeight = 0;
  for (const weight of tokens.values()) totalWeight += weight;

  const topicParts = [];
  if (typeof context.topic === 'string') topicParts.push(context.topic);
  if (context.summary && typeof context.summary === 'object' && context.summary.topic) {
    topicParts.push(String(context.summary.topic));
  }
  const topicTokens = new Set();
  for (const token of tokenize(topicParts.join(' '))) {
    const analyzed = analyzeToken(token, { protectedTerms });
    if (!analyzed) continue;
    topicTokens.add(analyzed.surface);
    topicTokens.add(analyzed.stem);
  }
  return { tokens, totalWeight, topicTokens };
}

function recordHasToken(record, surface, stem) {
  for (const fieldData of Object.values(record.fields)) {
    if (fieldData.tfSurface.has(surface) || fieldData.tfStem.has(stem)) return true;
  }
  return false;
}

function computePhraseAndProximity(record, queryTerms, queryPhrase) {
  let exactPhrase = false;
  let bestBigramRatio = 0;
  let bestOrderRatio = 0;
  let bestProximity = 0;

  if (queryPhrase && queryPhrase.length >= 4) {
    for (const text of Object.values(record.phraseTexts)) {
      if (text && text.includes(queryPhrase)) {
        exactPhrase = true;
        break;
      }
    }
  }

  const termCount = queryTerms.length;
  for (const [fieldName, fieldData] of Object.entries(record.fields)) {
    if (fieldName === 'keywords') continue;
    const tokens = fieldData.tokens;
    if (tokens.length === 0) continue;

    if (termCount >= 2) {
      let bigramHits = 0;
      for (let q = 0; q < termCount - 1; q += 1) {
        const a = queryTerms[q];
        const b = queryTerms[q + 1];
        for (let t = 0; t < tokens.length - 1; t += 1) {
          const matchesA = tokens[t].surface === a.surface || tokens[t].stem === a.stem;
          const matchesB = tokens[t + 1].surface === b.surface || tokens[t + 1].stem === b.stem;
          if (matchesA && matchesB) {
            bigramHits += 1;
            break;
          }
        }
      }
      bestBigramRatio = Math.max(bestBigramRatio, bigramHits / (termCount - 1));
    }

    const positions = [];
    for (const term of queryTerms) {
      let position = -1;
      for (let t = 0; t < tokens.length; t += 1) {
        if (tokens[t].surface === term.surface || tokens[t].stem === term.stem) {
          position = t;
          break;
        }
      }
      if (position >= 0) positions.push(position);
    }
    if (positions.length >= 2) {
      let ordered = 0;
      let last = -1;
      for (const position of positions) {
        if (position > last) {
          ordered += 1;
          last = position;
        }
      }
      const span = Math.max(...positions) - Math.min(...positions) + 1;
      const compactness = Math.max(0, 1 - (span - positions.length) / Math.max(span, 1));
      bestOrderRatio = Math.max(bestOrderRatio, ordered / termCount);
      bestProximity = Math.max(bestProximity, compactness);
    }
  }

  return {
    exactPhrase,
    phraseMatch: exactPhrase || bestBigramRatio >= 0.75,
    phraseBonus: exactPhrase ? 0.35 : 0.15 * bestBigramRatio,
    proximityBonus: 0.04 * bestOrderRatio + 0.04 * bestProximity
  };
}

function fuzzyExpand(termSurface, index, protectedTerms) {
  const length = termSurface.length;
  const threshold = Math.max(BM25_PARAMS.fuzzyExpansionThreshold, thresholdForLength(length) - 0.04);
  const candidates = [];
  for (const vocabTerm of index.vocabulary) {
    if (!vocabTerm || vocabTerm === termSurface) continue;
    const maxLen = Math.max(vocabTerm.length, length);
    const delta = Math.abs(vocabTerm.length - length);
    if (delta > Math.max(2, Math.ceil(maxLen * 0.4))) continue;
    const score = stringSimilarity(termSurface, vocabTerm);
    if (score >= threshold) candidates.push({ term: vocabTerm, score });
  }
  candidates.sort((a, b) => b.score - a.score || a.term.localeCompare(b.term));
  return candidates.slice(0, BM25_PARAMS.maxFuzzyExpansionsPerTerm);
}

function buildTermMatchMap(term, index, protectedTerms) {
  const surfacePostings = index.surfaceIndex.get(term.surface);
  const stemPostings = index.stemIndex.get(term.stem);
  const isFuzzyResolution = term.resolutionLayer === 'similarity';
  const directAuthorized = term.directAuthorized !== false;
  const relationType =
    term.relationType ??
    (term.expression
      ? 'expression'
      : term.resolutionLayer === 'synonym'
        ? 'equivalent'
        : null);
  const confidence = term.confidence ?? 1;

  const recordMatches = new Map();
  let unionDf = 0;
  let denominatorIdf = 0;
  if (surfacePostings || stemPostings) {
    const dfSurface = index.dfSurface.get(term.surface);
    const dfStem = index.dfStem.get(term.stem);
    const union = new Set([...(dfSurface ?? []), ...(dfStem ?? [])]);
    unionDf = union.size;
    denominatorIdf = smoothedIdf(unionDf, index.recordCount);

    if (surfacePostings) {
      const weight = isFuzzyResolution
        ? term.matchWeight
        : term.resolutionLayer === 'synonym'
          ? Math.min(term.matchWeight ?? 0.98, MATCH_WEIGHTS.synonym)
          : term.expression
            ? 1
            : MATCH_WEIGHTS.exact;
      const kind = isFuzzyResolution
        ? 'fuzzy'
        : term.expression
          ? 'expression'
          : term.resolutionLayer === 'synonym'
            ? relationType && relationType !== 'equivalent'
              ? relationType
              : 'synonym'
            : 'exact';
      for (const [recordIndex, fields] of surfacePostings.entries()) {
        recordMatches.set(recordIndex, {
          fields,
          kind,
          weight,
          weakFuzzyStem: false,
          surfaceMatch: true,
          directAuthorized,
          relationType,
          confidence
        });
      }
    }

    if (stemPostings) {
      const stemWeight = isFuzzyResolution
        ? Math.min(term.matchWeight, MATCH_WEIGHTS.stem)
        : Math.min(term.matchWeight ?? 1, MATCH_WEIGHTS.stem);
      const kind = isFuzzyResolution ? 'fuzzy-stem' : 'stem';
      for (const [recordIndex, fields] of stemPostings.entries()) {
        if (recordMatches.has(recordIndex)) continue;
        recordMatches.set(recordIndex, {
          fields,
          kind,
          weight: stemWeight,
          weakFuzzyStem: isFuzzyResolution,
          surfaceMatch: false,
          directAuthorized,
          relationType,
          confidence
        });
      }
    }
  } else {
    denominatorIdf = smoothedIdf(1, index.recordCount);
    const expansions = fuzzyExpand(term.surface, index, protectedTerms);
    for (const expansion of expansions) {
      const postings = index.surfaceIndex.get(expansion.term);
      if (!postings) continue;
      const weight = Math.min(
        MATCH_WEIGHTS.fuzzyMax,
        MATCH_WEIGHTS.fuzzyMax * expansion.score * (term.matchWeight ?? 1)
      );
      for (const [recordIndex, fields] of postings.entries()) {
        const existing = recordMatches.get(recordIndex);
        if (!existing || weight > existing.weight) {
          recordMatches.set(recordIndex, {
            fields,
            kind: 'fuzzy',
            weight,
            weakFuzzyStem: false,
            surfaceMatch: true,
            directAuthorized,
            relationType,
            confidence,
            expandedTerm: expansion.term
          });
        }
      }
    }
  }

  return { recordMatches, denominatorIdf };
}

export function searchIndex(index, { queryTerms, queryPhrase, context, protectedTerms } = {}) {
  if (!index || index.recordCount === 0 || !queryTerms || queryTerms.length === 0) return [];

  const contextInfo = contextTokenInfo(context, protectedTerms);
  const termInfos = queryTerms.map((term) => ({
    term,
    ...buildTermMatchMap(term, index, protectedTerms)
  }));

  const totalDenominator = termInfos.reduce((sum, info) => sum + info.denominatorIdf, 0);
  if (totalDenominator <= 0) return [];

  const accumulators = new Map();
  const ensureAccumulator = (recordIndex) => {
    let acc = accumulators.get(recordIndex);
    if (!acc) {
      acc = {
        recordIndex,
        bm25Score: 0,
        fieldScores: {},
        matchedTerms: [],
        numeratorCoverage: 0,
        strongNumerator: 0,
        bodyNumerator: 0
      };
      accumulators.set(recordIndex, acc);
    }
    return acc;
  };

  termInfos.forEach((info, termIndex) => {
    const { term, denominatorIdf } = info;
    for (const [recordIndex, match] of info.recordMatches.entries()) {
      const record = index.records[recordIndex];
      const acc = ensureAccumulator(recordIndex);
      const fieldParts = {};
      let tfWeighted = 0;

      for (const [field, count] of match.fields.entries()) {
        const fieldData = record.fields[field];
        const avgLen = index.averageFieldLengths[field] || 1;
        const fieldWeight = record.fieldWeights[field] ?? 1;
        const lengthNorm = 1 - BM25_PARAMS.b + BM25_PARAMS.b * (fieldData.length / Math.max(avgLen, 1));
        const normalizedTf = count / Math.max(lengthNorm, 0.0001);
        const weighted = fieldWeight * normalizedTf;
        tfWeighted += weighted;
        fieldParts[field] = weighted;
      }

      const fieldList = [...match.fields.keys()];
      let effectiveWeight = match.weight;
      let directAuthorized = match.directAuthorized !== false;
      let relationType = match.relationType ?? null;
      let confidence = match.confidence ?? 1;
      const hasQuestionOrTitle = fieldList.some((field) => field === 'question' || field === 'title');
      const hasKeywords = fieldList.includes('keywords');
      const aliasOnlyStrong =
        fieldList.includes('aliases') && !hasQuestionOrTitle && !hasKeywords;
      if (aliasOnlyStrong && record.aliasRelations) {
        const relation =
          record.aliasRelations.get(term.surface) ?? record.aliasRelations.get(term.stem);
        if (relation) {
          directAuthorized = directAuthorized && relation.directAuthorized;
          if (relation.weight < effectiveWeight) effectiveWeight = relation.weight;
          relationType = relation.relationType;
          confidence = relation.confidence;
        }
      }

      const saturation = (tfWeighted * (BM25_PARAMS.k1 + 1)) / (tfWeighted + BM25_PARAMS.k1);
      const contribution = denominatorIdf * effectiveWeight * saturation;
      acc.bm25Score += contribution;
      if (tfWeighted > 0) {
        for (const [field, part] of Object.entries(fieldParts)) {
          acc.fieldScores[field] = (acc.fieldScores[field] ?? 0) + contribution * (part / tfWeighted);
        }
      }

      let relationTypeName = relationType;
      if (!relationTypeName && match.kind === 'synonym') relationTypeName = 'equivalent';
      if (match.kind === 'expression' && !relationTypeName) relationTypeName = 'expression';
      acc.matchedTerms.push({
        termIndex,
        term: term.surface,
        original: term.original,
        kind: match.kind,
        weight: effectiveWeight,
        idf: denominatorIdf,
        fields: fieldList,
        resolutionLayer: term.resolutionLayer,
        weakFuzzyStem: match.weakFuzzyStem,
        directAuthorized,
        relationType: relationTypeName,
        confidence,
        expression: Boolean(term.expression || match.kind === 'expression'),
        ...(match.expandedTerm ? { expandedTerm: match.expandedTerm } : {})
      });
      acc.numeratorCoverage += denominatorIdf;
      if (record.type === 'chunk' && fieldList.includes('body')) {
        acc.bodyNumerator += denominatorIdf;
      }
      const strongFieldNames =
        record.type === 'qa' ? ['question', 'aliases', 'keywords'] : ['title', 'aliases', 'keywords'];
      if (
        directAuthorized &&
        !match.weakFuzzyStem &&
        fieldList.some((field) => strongFieldNames.includes(field))
      ) {
        acc.strongNumerator += denominatorIdf;
      }
    }
  });

  const results = [];
  for (const acc of accumulators.values()) {
    const record = index.records[acc.recordIndex];
    const weightedCoverage = Math.min(1, acc.numeratorCoverage / totalDenominator);
    const strongFieldWeightedCoverage = Math.min(1, acc.strongNumerator / totalDenominator);
    const coverage = acc.matchedTerms.length / queryTerms.length;
    const bodyWeightedCoverage =
      record.type === 'chunk' ? Math.min(1, acc.bodyNumerator / totalDenominator) : 0;

    const strongFields = record.type === 'qa' ? ['question', 'aliases', 'keywords'] : ['title', 'aliases', 'keywords'];
    for (const matched of acc.matchedTerms) {
      matched.weakFuzzy =
        matched.weakFuzzyStem ||
        (matched.resolutionLayer === 'similarity' &&
          !matched.fields.some((field) => strongFields.includes(field)));
    }
    const strongFieldMatched = acc.matchedTerms.some(
      (matched) =>
        matched.directAuthorized !== false &&
        !matched.weakFuzzyStem &&
        matched.fields.some((field) => strongFields.includes(field))
    );
    const weakFuzzyStem = acc.matchedTerms.some((matched) => matched.weakFuzzyStem);
    const weakFuzzy = acc.matchedTerms.some((matched) => matched.weakFuzzy);

    const phraseInfo = computePhraseAndProximity(record, queryTerms, queryPhrase);
    const directQueryTerms = queryTerms.filter((term) => term.directAuthorized !== false);
    const allTermsDirect = directQueryTerms.length === queryTerms.length;
    const directPhraseInfo = allTermsDirect
      ? phraseInfo
      : computePhraseAndProximity(record, directQueryTerms, '');

    let contextOverlap = 0;
    for (const [token, weight] of contextInfo.tokens.entries()) {
      if (recordHasToken(record, token, token)) contextOverlap += weight;
    }
    const contextBoost =
      contextOverlap > 0 && contextInfo.totalWeight > 0
        ? Math.min(1.8, 1.8 * (contextOverlap / contextInfo.totalWeight))
        : 0;

    let topicOverlap = 0;
    if (contextInfo.topicTokens.size > 0) {
      const topicFields = record.type === 'qa' ? ['topic'] : ['title'];
      for (const token of contextInfo.topicTokens) {
        for (const field of topicFields) {
          const fieldData = record.fields[field];
          if (fieldData && (fieldData.tfSurface.has(token) || fieldData.tfStem.has(token))) {
            topicOverlap += 1;
            break;
          }
        }
      }
    }
    const topicBoost = topicOverlap > 0 ? Math.min(0.2, 0.15 * topicOverlap) : 0;

    const score =
      acc.bm25Score + phraseInfo.phraseBonus + phraseInfo.proximityBonus + contextBoost + topicBoost;

    const candidate = {
      type: record.type,
      item: record.item,
      score,
      bm25Score: acc.bm25Score,
      coverage,
      weightedCoverage,
      matchedTerms: acc.matchedTerms,
      fieldScores: acc.fieldScores,
      phraseMatch: directPhraseInfo.phraseMatch,
      phraseBonus: phraseInfo.phraseBonus,
      proximityBonus: phraseInfo.proximityBonus,
      contextBoost,
      topicBoost,
      strongFieldMatched,
      strongFieldWeightedCoverage,
      weakFuzzyStem,
      weakFuzzy,
      bodyWeightedCoverage,
      totalQueryIdf: totalDenominator
    };

    if (record.type === 'qa') {
      candidate.questionScore = acc.fieldScores.question ?? 0;
      candidate.answerScore = acc.fieldScores.answer ?? 0;
      candidate.questionCoverage =
        acc.matchedTerms.filter((matched) => matched.fields.includes('question')).length /
        Math.max(queryTerms.length, 1);
      candidate.answerCoverage =
        acc.matchedTerms.filter((matched) => matched.fields.includes('answer')).length /
        Math.max(queryTerms.length, 1);
      candidate.questionSimilarity = stringSimilarity(
        queryPhrase ?? '',
        record.item.questionNormFull ?? record.item.questionNorm ?? ''
      );
    } else {
      candidate.bodyScore = acc.fieldScores.body ?? 0;
      candidate.titleScore = acc.fieldScores.title ?? 0;
      candidate.bodyCoverage =
        acc.matchedTerms.filter((matched) => matched.fields.includes('body')).length /
        Math.max(queryTerms.length, 1);
      candidate.titleCoverage =
        acc.matchedTerms.filter((matched) => matched.fields.includes('title')).length /
        Math.max(queryTerms.length, 1);
    }

    candidate._recordIndex = acc.recordIndex;
    results.push(candidate);
  }

  results.sort((a, b) => b.score - a.score || a._recordIndex - b._recordIndex);
  for (const result of results) delete result._recordIndex;
  return results;
}

export function analyzeQueryTokensToTerms(queryTokens, { protectedTerms } = {}) {
  const terms = [];
  for (const token of queryTokens ?? []) {
    const analyzed = analyzeToken(token, { protectedTerms });
    if (!analyzed) continue;
    terms.push({
      surface: analyzed.surface,
      stem: analyzed.stem,
      original: token,
      resolutionLayer: 'exact',
      resolutionScore: 1,
      matchWeight: 1
    });
  }
  return terms;
}

export { normalizeComparable };
