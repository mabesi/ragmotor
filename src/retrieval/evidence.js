import { normalizeComparable } from '../similarity.js';
import { stemPortuguese } from './stemmer.js';

const GENERIC_WORDS = [
  'product', 'produto', 'service', 'servico', 'system', 'sistema', 'app', 'aplicativo',
  'platform', 'plataforma', 'plan', 'plano', 'price', 'preco', 'cost', 'custo', 'value',
  'valor', 'account', 'conta', 'user', 'usuario', 'data', 'dado', 'dados', 'info',
  'informacao', 'help', 'ajuda', 'support', 'suporte', 'feature', 'recurso', 'usage',
  'uso', 'work', 'funciona', 'funcionar', 'make', 'fazer', 'have', 'has', 'ter', 'tem',
  'can', 'pode', 'do', 'does', 'what', 'qual', 'how', 'como', 'where', 'onde', 'when',
  'quando', 'why', 'porque', 'is', 'are', 'the', 'planos', 'planos', 'contas', 'precos',
  'servicos', 'produtos', 'dados', 'informacoes', 'aplicativos', 'sistemas', 'recursos',
  'mensagem', 'mensagens', 'mes', 'meses', 'dia', 'dias', 'valor', 'valores'
];

const GENERIC_TERM_SET = new Set();
for (const word of GENERIC_WORDS) {
  const normalized = normalizeComparable(word);
  if (!normalized) continue;
  GENERIC_TERM_SET.add(normalized);
  GENERIC_TERM_SET.add(stemPortuguese(normalized));
}

export function isGenericEvidenceTerm(term) {
  const normalized = normalizeComparable(term);
  if (!normalized) return true;
  if (GENERIC_TERM_SET.has(normalized)) return true;
  return GENERIC_TERM_SET.has(stemPortuguese(normalized));
}

function isDiscriminativeMatchedTerm(matched) {
  return (
    !isGenericEvidenceTerm(matched.term) &&
    Number.isFinite(matched.idf) &&
    matched.idf > 0 &&
    (matched.weight ?? 1) >= 0.5
  );
}

export function hasDiscriminativeMatch(candidate) {
  if (!candidate || !Array.isArray(candidate.matchedTerms)) return false;
  return candidate.matchedTerms.some(isDiscriminativeMatchedTerm);
}

export function hasDirectAuthorizingMatch(candidate) {
  if (!candidate || !Array.isArray(candidate.matchedTerms)) return false;
  return candidate.matchedTerms.some(
    (matched) => matched.directAuthorized !== false && isDiscriminativeMatchedTerm(matched)
  );
}

export function hasAnyDirectAuthorizedMatch(candidate) {
  if (!candidate || !Array.isArray(candidate.matchedTerms)) return false;
  return candidate.matchedTerms.some(
    (matched) =>
      matched.directAuthorized !== false &&
      Number.isFinite(matched.idf) &&
      matched.idf > 0 &&
      (matched.weight ?? 1) > 0
  );
}

export function computeEvidence(candidates = [], options = {}) {
  const { exact = false, direct = false, weightedCoverageOverride } = options;
  const list = Array.isArray(candidates) ? candidates : [];
  if (exact) {
    return {
      hasEvidence: true,
      strength: 'strong',
      candidateCount: 1,
      weightedCoverage: 1
    };
  }

  const candidateCount = list.length;
  const top = list[0] ?? null;
  const topCoverage = Number.isFinite(top?.weightedCoverage) ? top.weightedCoverage : 0;
  const weightedCoverage = Number.isFinite(weightedCoverageOverride)
    ? weightedCoverageOverride
    : topCoverage;

  if (!top && !Number.isFinite(weightedCoverageOverride)) {
    return { hasEvidence: false, strength: 'none', candidateCount: 0, weightedCoverage: 0 };
  }

  if (direct) {
    return {
      hasEvidence: true,
      strength: 'strong',
      candidateCount: candidateCount || 1,
      weightedCoverage
    };
  }

  const discriminative = top ? hasDiscriminativeMatch(top) : false;
  let strength = 'none';
  if (discriminative && weightedCoverage >= 0.5) strength = 'strong';
  else if (discriminative && weightedCoverage >= 0.12) strength = 'weak';

  return {
    hasEvidence: strength !== 'none',
    strength,
    candidateCount,
    weightedCoverage: Number.isFinite(weightedCoverage) ? weightedCoverage : 0
  };
}
