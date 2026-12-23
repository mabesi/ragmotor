# RM-002 — Workflow de publicação no npm via Trusted Publisher

## Objetivo

Criar `.github/workflows/publish.yml` para publicar o pacote `ragmotor` no npm usando Trusted Publisher (OIDC), sem token de acesso e sem segredo no repositório.

## Contexto

- Pacote: `ragmotor`, já publicado manualmente na versão `0.0.0-stage` para reservar o nome.
- Trusted Publisher já configurado no npm: provedor GitHub Actions, repositório `mabesi/ragmotor`, workflow `publish.yml`, permissões "npm publish" e "npm stage publish".
- Status no npm: "Pending validation". É preciso publicar uma vez pelo workflow até 25/12/2026, 01:05 UTC, para validar a configuração.
- Versão atual no `package.json`: `0.1.0`.

## Especificação do workflow

Arquivo: `.github/workflows/publish.yml`

- Nome do workflow: `Publish`
- Gatilhos:
  - `workflow_dispatch` (execução manual pela aba Actions);
  - push de tag no formato `v*` (ex.: `v0.1.0`).
- Permissões do job:
  - `contents: read`
  - `id-token: write` (obrigatório para o OIDC do Trusted Publisher)
- Runner: `ubuntu-latest`
- Passos, nesta ordem:
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4` com `node-version: 22` e `registry-url: https://registry.npmjs.org`
  3. `npm test` — se algum teste falhar, o workflow para e nada é publicado.
  4. `npm publish --provenance --access public`
- Sem `NODE_AUTH_TOKEN`, sem segredo, sem token: a autenticação é só pelo OIDC.
- Não usar `npm ci` (o pacote não tem dependências de execução nem lockfile garantido).

## Critérios de aceite

- Workflow válido, visível na aba Actions do repositório.
- Execução manual publica a versão do `package.json` no npm com proveniência.
- Nenhum segredo criado ou referenciado.
- Registrar a etapa em `docs/changes/` com o resultado da execução e os testes rodados.

## Fora do escopo

- Alterar código do motor, testes ou versão do pacote.
- Criar token no npm ou no GitHub.
- Publicar fora do workflow.
