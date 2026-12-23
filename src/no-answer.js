import { findSimilarWordsForTokens } from './lexicon.js';
import { searchNearbyQuestions } from './search.js';
import { sanitizeText } from './sanitize.js';

export function formatOptionList(options) {
  const unique = [...new Set(options.filter(Boolean).map((option) => String(option).trim()))].filter(Boolean);
  if (unique.length === 0) return '';
  if (unique.length === 1) return unique[0];
  if (unique.length === 2) return `${unique[0]} ou ${unique[1]}`;
  return `${unique.slice(0, -1).join(', ')} ou ${unique[unique.length - 1]}`;
}

function defaultContact(contact) {
  if (!contact) return null;
  if (typeof contact === 'string') return { name: contact, address: null };
  if (typeof contact === 'object') {
    const name = String(contact.name ?? contact.nome ?? contact.label ?? '').trim();
    const address = String(contact.address ?? contact.url ?? contact.href ?? contact.endereco ?? '').trim();
    if (!name && !address) return null;
    return { name: name || address, address: address || null };
  }
  return null;
}

export function buildNoAnswer({
  query,
  queryNorm,
  queryTokens,
  resolutions = [],
  ambiguities = [],
  lexicon,
  base,
  candidates = [],
  contact,
  knownLinks = []
}) {
  const ambiguousOptions = ambiguities.flatMap((ambiguity) => ambiguity.options ?? []);
  let options = [...new Set(ambiguousOptions)];

  if (options.length === 0) {
    const unknownTokens = resolutions
      .filter((resolution) => resolution.layer === 'none' || resolution.layer === 'similarity')
      .map((resolution) => resolution.original)
      .filter(Boolean);
    const similar = findSimilarWordsForTokens(unknownTokens, lexicon, { limit: 3, threshold: 0.5 });
    const similarTerms = similar.map((item) => item.term);
    const resolvedTerms = resolutions
      .filter((resolution) => resolution.layer === 'similarity' && resolution.term && !resolution.tie)
      .map((resolution) => resolution.term);
    options = [...new Set([...resolvedTerms, ...similarTerms])].slice(0, 3);
  }

  const topics = (base.topics ?? []).slice(0, 4);
  const nearby = searchNearbyQuestions(queryTokens, queryNorm, base, 2).map((entry) => entry.question);
  const contactInfo = defaultContact(contact);

  const messageParts = ['Não foi capaz de encontrar uma resposta para a pergunta.'];
  if (options.length > 0) {
    messageParts.push(`Por acaso você não estava se referindo a ${formatOptionList(options)}?`);
  }

  const extraParts = [];
  if (topics.length > 0) {
    extraParts.push(`Posso ajudar com temas como: ${topics.join(', ')}.`);
  }
  if (nearby.length > 0) {
    extraParts.push(`Talvez você queira perguntar: "${nearby[0]}".`);
  }
  if (contactInfo) {
    const contactLabel = contactInfo.address
      ? `[${contactInfo.name}](${contactInfo.address})`
      : contactInfo.name;
    extraParts.push(`Se precisar, entre em contato com ${contactLabel}.`);
  } else if (topics.length === 0 && nearby.length === 0) {
    extraParts.push('Se precisar, entre em contato com o suporte.');
  }

  const rawText = [messageParts.join(' '), ...extraParts].join(' ');
  const cleaned = sanitizeText(rawText, { knownLinks });

  return {
    ok: true,
    semResposta: true,
    needsClarification: options.length > 0 && ambiguities.length > 0,
    text: cleaned.text,
    links: cleaned.links,
    options,
    topics,
    nearbyQuestions: nearby,
    contact: contactInfo,
    source: 'none'
  };
}
