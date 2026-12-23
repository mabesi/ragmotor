import { createRagMotor } from '../src/index.js';

const motor = createRagMotor({
  base: {
    qa: [
      {
        id: 'connect-account',
        question: 'How do I connect my account?',
        aliases: ['How do I link my account?'],
        keywords: ['connection', 'key'],
        answer: 'Open Settings and click Connect account.',
        topic: 'connection'
      }
    ]
  }
});

const direct = await motor.ask('how do i link my account?');
console.log('Direct answer:', {
  ok: direct.ok,
  source: direct.source,
  match: direct.match,
  semResposta: direct.semResposta,
  text: direct.text
});

if (!direct.ok || direct.source !== 'direct' || direct.semResposta !== false) {
  throw new Error('Expected a local direct answer.');
}

const stats = motor.updateBase({
  qa: [
    {
      id: 'cancel-plan',
      question: 'How do I cancel my plan?',
      aliases: ['How do I stop my subscription?'],
      keywords: ['billing', 'cancellation'],
      answer: 'Open Settings, click Plan, and choose Cancel subscription.',
      topic: 'billing'
    }
  ]
});

console.log('Stats after updateBase:', stats);

const updated = await motor.ask('how do i stop my subscription?');
console.log('Updated answer:', {
  ok: updated.ok,
  source: updated.source,
  match: updated.match,
  semResposta: updated.semResposta,
  text: updated.text
});

if (
  !updated.ok ||
  updated.source !== 'direct' ||
  updated.semResposta !== false ||
  stats.indexedRecordCount !== 1 ||
  stats.aliasCount !== 1
) {
  throw new Error('Expected the updated base to answer directly with new stats.');
}
