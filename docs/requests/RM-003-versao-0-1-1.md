# RM-003 — Publicar a versão 0.1.1 pelo workflow

## Objetivo

Subir a versão do pacote para `0.1.1` e publicar pelo workflow Publish, validando o Trusted Publisher e fechando o critério pendente da RM-002.

## Contexto

- A versão `0.1.0` foi publicada fora do workflow e depois removida com `npm unpublish ragmotor@0.1.0`.
- Reexecutar o Publish com `0.1.0` falhou: o npm recusa republicar versão já publicada, mesmo removida ("Cannot publish over previously published version").
- Trusted Publisher configurado: GitHub Actions, `mabesi/ragmotor`, workflow `publish.yml`, status aguardando validação até 25/12/2026, 01:05 UTC.

## Especificação

- Alterar `version` no `package.json` de `0.1.0` para `0.1.1`. Nenhuma outra alteração de código, teste ou documentação, salvo registro da etapa.
- Executar o workflow Publish manualmente na branch `main` (ou push da tag `v0.1.1`).
- Confirmar no npm: `ragmotor@0.1.1` publicado com proveniência e Trusted Publisher validado.
- Atualizar `docs/changes/RM-002.md` fechando o critério pendente, ou registrar em `docs/changes/RM-003.md` referenciando a RM-002.

## Critérios de aceite

- Workflow Publish verde, testes incluídos.
- `npm view ragmotor version` retorna `0.1.1`.
- Nenhum token criado ou usado; autenticação só pelo OIDC.
- Etapa registrada em `docs/changes/` com o resultado da execução.

## Fora do escopo

- Alterar código do motor ou testes.
- Publicar fora do workflow.
