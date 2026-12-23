export const DEFAULT_RETRIEVAL_CONFIG = Object.freeze({
  directWeightedCoverage: 0.72,
  directMarginRatio: 1.09,
  directMarginDelta: 0.25,
  chunkWeightedCoverage: 0.75,
  combinedWeightedCoverage: 0.88,
  maxCandidates: 8,
  debug: false,
  minEvidenceFloor: 0.2,
  evidenceMinCoverage: 0.12,
  maxEvidenceChars: 6000,
  weakEvidenceCoverage: 0.05
});

function assertUnitInterval(name, value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new TypeError(`Invalid retrieval.${name}: expected a finite number between 0 and 1.`);
  }
}

function assertNumber(name, value, { min = -Infinity, max = Infinity } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new TypeError(
      `Invalid retrieval.${name}: expected a finite number between ${min} and ${max}.`
    );
  }
}

function assertInteger(name, value, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new TypeError(`Invalid retrieval.${name}: expected an integer between ${min} and ${max}.`);
  }
}

export function validateRetrievalConfig(input) {
  if (input === undefined || input === null) return { ...DEFAULT_RETRIEVAL_CONFIG };
  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Invalid retrieval config: expected an object.');
  }

  const config = { ...DEFAULT_RETRIEVAL_CONFIG, ...input };

  assertUnitInterval('directWeightedCoverage', config.directWeightedCoverage);
  assertNumber('directMarginRatio', config.directMarginRatio, { min: 1 });
  assertNumber('directMarginDelta', config.directMarginDelta, { min: 0 });
  assertUnitInterval('chunkWeightedCoverage', config.chunkWeightedCoverage);
  assertUnitInterval('combinedWeightedCoverage', config.combinedWeightedCoverage);
  assertInteger('maxCandidates', config.maxCandidates, { min: 1, max: 50 });
  if (typeof config.debug !== 'boolean') {
    throw new TypeError('Invalid retrieval.debug: expected a boolean.');
  }
  assertNumber('minEvidenceFloor', config.minEvidenceFloor, { min: 0 });
  assertUnitInterval('evidenceMinCoverage', config.evidenceMinCoverage);
  assertInteger('maxEvidenceChars', config.maxEvidenceChars, { min: 200, max: 100000 });
  assertUnitInterval('weakEvidenceCoverage', config.weakEvidenceCoverage);

  return config;
}
