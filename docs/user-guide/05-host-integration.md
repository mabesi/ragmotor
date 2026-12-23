# 05 — Host Integration

**What you will accomplish:** implement an end-to-end host pattern: load published content, build the base, refresh with `updateBase`, render output safely, store unanswered questions in the host, turn reviewed questions into aliases/FAQ items, rate limit in the host, and separate public from internal content.

## End-to-end pattern

```js
import { createRagMotor } from 'ragmotor';

function buildBase(publishedContent) {
  return {
    qa: publishedContent.qa.map((item) => ({
      id: item.id,
      question: item.question,
      aliases: item.aliases,
      keywords: item.keywords,
      answer: item.answer,
      topic: item.topic,
      links: item.links
    })),
    documents: publishedContent.documents
  };
}

const motor = createRagMotor({
  base: buildBase(await loadPublishedContent()),
  terms: {
    product: ['Acme'],
    synonyms: { Acme: ['help'] }
  },
  termContext: 'Acme is the help tool.',
  writingRules: ['Use short sentences.'],
  contact: { name: 'Support', address: '/support' },
  deeperMaterial: { name: 'Advanced TLS guide', address: '/guides/tls' },
  model: {
    provider: 'opencode-go',
    model: 'glm-5',
    apiKey: process.env.MODEL_API_KEY
  }
});
```

## Refreshing published content

```js
async function refreshContent() {
  const published = await loadPublishedContent();
  return motor.updateBase(buildBase(published));
}
```

`updateBase` prepares and indexes the new snapshot completely before swapping it atomically. If preparation throws, the previous snapshot remains active. Refresh after the host changes published content; do not rebuild on every question.

## Rendering output safely

```js
function renderResult(result) {
  if (!result.ok) {
    return renderVisitorSafeError(result.error);
  }
  const parts = Array.isArray(result.parts) ? result.parts : [result.text];
  const html = parts.map((part) => escapeHtml(part).replace(/\n/g, '<br>')).join('<br><br>');
  const links = result.links
    .map((link) => `<a href="${escapeAttribute(link.address)}">${escapeHtml(link.name)}</a>`)
    .join(' ');
  return `<div>${html}${links ? `<p>${links}</p>` : ''}</div>`;
}
```

The motor already removes raw markup, loose routes, raw/encoded URLs, backstage/origin mentions, ids, and slugs from `text`, and returns separate `links`. The host must still escape output and validate link addresses for its rendering context. To sustain dialogue, store the conversation in the host and send the last 6–8 interactions plus `result.contextSummary` as `context.summary` on the next call; the motor never stores it.

## Storing unanswered questions in the host

The motor never stores unanswered questions. When `result.semResposta === true`, the host may store the question for review:

```js
if (result.semResposta) {
  await hostUnansweredStore.save({
    question,
    options: result.options,
    topics: result.topics,
    nearbyQuestions: result.nearbyQuestions,
    createdAt: new Date().toISOString()
  });
}
```

## Turning reviewed questions into aliases/FAQ items

After a human reviews an unanswered question, add it as an alias or a new QA item:

```js
const reviewed = {
  id: 'faq-two-factor-sms',
  question: 'How do I enable two-factor authentication?',
  aliases: ['How do I enable 2FA by SMS?'],
  keywords: ['2FA', 'SMS', 'security'],
  answer: 'Open Settings, Security, and choose Enable two-factor authentication.',
  topic: 'security'
};
```

Then publish the updated content and call `updateBase`.

## Rate limiting

Rate limiting belongs to the host, not the motor. Limit requests per visitor/account before calling `ask`, and handle `quota`/`temporary` provider errors with visitor-safe retry messaging.

## Public versus internal content

- Build the motor base from public or approved content only.
- Do not include internal runbooks, secrets, or private customer data in the base.
- Keep internal notes outside the base or in a separate host-only system.

## Next steps

- Measure and tune your integration in [Evaluation and tuning](../development/evaluation-and-tuning.md).
- Review privacy rules in [10 — Security and privacy](../architecture/security-and-privacy.md).

---

[Previous: ← 04 — Model providers](./04-model-providers.md) | [Guide home](./README.md) | [Next: 06 — Errors and troubleshooting →](./06-errors-and-troubleshooting.md)
