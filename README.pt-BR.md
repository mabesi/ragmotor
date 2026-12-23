<p align="center">
  <img src="docs/design/assets/logo.webp" alt="ragmotor" width="520">
</p>

<p align="center"><strong>Resposta da base primeiro. Modelo só quando precisa.</strong></p>

<p align="center">
  <a href="docs/index.md">Documentação</a> ·
  <a href="docs/user-guide/README.md">Guia do usuário</a> ·
  <a href="docs/api/README.md">API</a>
</p>
<p align="center">
  <a href="docs/development/README.md">Desenvolvimento</a> ·
  <a href="docs/versions/v0.4/specification.md">Especificação</a> ·
  <a href="docs/product/next-steps.md">Próximos passos</a>
</p>

<p align="center">
  <a href="README.md">Read the English version</a>
</p>

![Banner do ragmotor](docs/design/assets/banner.webp)

## Visão geral

<div align="justify">

O ragmotor é um motor de RAG leve e sem dependências para Node.js que responde perguntas a partir de uma base de conhecimento fornecida pelo sistema dono. Ele busca localmente com recuperação lexical BM25F, tolera perguntas mal escritas e responde direto da base antes de chamar um modelo.

O motor é puro: não entrega base de conhecimento, painel, armazenamento de conversas ou de perguntas sem resposta. O sistema dono fornece a base, os termos do produto, sinônimos, regras de redação e a chave do modelo. O motor devolve texto pronto e limpo, links separados, erros tipados e diagnósticos opcionais.

</div>

## Início rápido

```bash
npm install ragmotor
```

```js
import { createRagMotor } from 'ragmotor';

const motor = createRagMotor({
  base: {
    qa: [
      {
        id: 'conectar-conta',
        question: 'Como conectar a conta?',
        aliases: ['Como vincular a conta?'],
        keywords: ['conexão', 'chave'],
        answer: 'Acesse Configurações e clique em Conectar conta.',
        topic: 'conexão'
      }
    ]
  }
});

const result = await motor.ask('como vincular a conta?');
// { ok: true, semResposta: false, source: 'direct', match: 'qa', text: 'Acesse Configurações e clique em Conectar conta.', ... }
```

## Stack e runtime

- Node.js `>=18`, pacote ESM (`"type": "module"`).
- Sem dependências de execução (`dependencies: {}`).
- Sem banco de vetores, sem embeddings, sem serviço de embedding, sem busca de terceiros em runtime.
- Modelo só quando a evidência local não basta; sem chamada intermediária de modelo para expansão de consulta ou julgamento de relevância.
- Declarações TypeScript em `src/index.d.ts`.

## Estado atual

<div align="justify">

A versão publicada atual é `ragmotor@0.4.0` no npm, com recuperação local BM25F, stemming de português, aliases/palavras-chave, respostas diretas por margem, `updateBase`, configuração de recuperação, diagnósticos, declarações TypeScript, sinal oficial de `evidence`, portão final de saída limpa, composição coerente, esclarecimento em evidência fraca, proteção contra truncamento, respostas e sugestões de no-answer por nível e avaliação real-battery. O trabalho ativo e as decisões abertas do dono ficam somente em [Próximos passos](docs/product/next-steps.md); o retrato derivado está em [Status do projeto](docs/product/project-status.md).

</div>

## Documentação

| Área | Comece por aqui |
| --- | --- |
| Portal e índice detalhado | [docs/index.md](docs/index.md) · [docs/README.md](docs/README.md) |
| Guia do usuário | [Guia do usuário](docs/user-guide/README.md) · [Primeiros passos](docs/user-guide/01-getting-started.md) |
| API | [Visão da API](docs/api/README.md) · [Referência da API](docs/api/reference.md) |
| Desenvolvimento | [Desenvolvimento](docs/development/README.md) · [Ambiente local](docs/development/local-environment.md) · [Avaliação e ajuste](docs/development/evaluation-and-tuning.md) |
| Especificação e versões | [Especificação v0.4](docs/versions/v0.4/specification.md) · [Versões](docs/versions/README.md) |
| Mudanças e features (dois cliques) | [Página da v0.4](docs/versions/v0.4/README.md) · [Feature v0.4 0001](docs/versions/v0.4/new-features/0001-clean-output-coherence.md) |
| Produto e próximos passos | [Visão do produto](docs/product/overview.md) · [Marcos](docs/product/milestones-and-deliveries.md) · [Próximos passos](docs/product/next-steps.md) · [Status do projeto](docs/product/project-status.md) |
| Arquitetura e contratos | [Arquitetura](docs/architecture/README.md) · [Contratos](docs/contracts/README.md) |
| Design e arquivo | [Design](docs/design/README.md) · [Arquivo](docs/archive/README.md) |

## Comandos principais

```bash
npm test
npm run evaluate
npm run check:docs
node examples/basic-direct-answer.mjs
npm pack --dry-run
```

## Testes e exemplos

- `npm test` — portão de correção.
- `npm run evaluate` — avaliação de recuperação com fixture sintética e modelo simulado, zero chamadas reais a provedor.
- `npm run check:docs` — verificador de links internos Markdown.
- `node examples/basic-direct-answer.mjs` — exemplo executável com dados fictícios e sem chave de modelo.

## Licença

MIT
