# Checklist de Implementação e Progresso — Enumeradores no JSON do checklist

> **Histórico:** este registro descreve o cabeçalho `X-KCM-Answers-Format`, removido em 14/12/2026 (a API responde sempre em v3, identificada pelo conteúdo). Veja `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

**Projeto:** KinkConsentManager · **Tema:** trocar strings enumeráveis por enumeradores numéricos no catálogo, nas respostas, no rascunho e nos defaults do perfil, mantendo leitura de v1, v2 e v3.
**Referências:** `LEVANTAMENTO_E_PLANO.md` (esta pasta).
**Legenda:** ⬜ Pendente · 🟨 Em andamento · ✅ Concluído · ⛔ Bloqueado
Status das decisões = implementação, não aprovação; % = itens EN concluídos ÷ itens ligados.
**Atualizado em:** 14/12/2026 (feature fechada: EN-30, EN-60 e EN-61 concluídos)

> Documento irmão: [PLANO_SIMPLIFICACAO_FORMATO.md](PLANO_SIMPLIFICACAO_FORMATO.md) — plano (não implementado) para remover o cabeçalho X-KCM-Answers-Format e mover o CancellationToken para o último parâmetro.

**Regras:**
- nenhum valor de enum é renumerado, reordenado ou reutilizado (0 é valor válido e congelado);
- valor não mapeado: ignorar e preservar o bruto na leitura; rejeitar na entrada;
- chaves i18n e classes CSS não mudam; o `id` das escalas vira número (modo híbrido) e o helper enum→chave legada faz a ponte;
- marque a caixa e troque o status ao concluir; registre a data em "Obs.";
- **fim de cada onda:** atualizar a documentação (EN-60) e executar o roteiro de `docs/CHECK.txt` (EN-61).

## Visão geral das ondas

| Onda | Tema | Depende de | Itens | % | Status |
|---|---|---|---|---|---|
| EN-W0 | Decisões | — | 2/2 | 100 | ✅ |
| EN-W1 | Backend | EN-W0 | 6/6 | 100 | ✅ |
| EN-W2 | Frontend | EN-W0 | 5/5 | 100 | ✅ |
| EN-W3 | Testes e docs | EN-W1, EN-W2 | 3/3 | 100 | ✅ |
| Total (W0–W3) | — | — | 16/16 | 100 | ✅ |

## Onda EN-W0 — Decisões

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EN-00 | [x] | 100 | Decisões D-01 a D-07 | Levantamento §7 | ✅ | 14/12/2026. Usuário aprovou com 'pode implementar' em 14/12/2026. D-01: catálogo, respostas, rascunho e defaults do perfil. D-02: API por cabeçalho (3 = número, 2 = string, ausente = v1) e link público em strings. D-03: escalas híbridas, com `id` e `value` numéricos. D-04: catálogo numérico 3.0. D-05: leitura de v1, v2 e v3 por tempo indeterminado. D-06: `PersistOnRead`, com o backfill pronto para depois. D-07: na leitura, ignora o valor não mapeado e preserva o bruto; na entrada, rejeita. Extras: catálogos 2.0 e 3.0 carregáveis lado a lado, `Current` não renomeado, defaults do perfil sempre gravados como número. |
| EN-01 | [x] | 100 | Varredura de valores por grep (catálogo, modelo TS, papéis, i18n e CSS) | Levantamento §2 | ✅ | 14/12/2026 (varredura feita). Confirmados: 4 tipos de pergunta, origin `base` (`custom` só reservado), 4 papéis de dupla, 11 papéis, 6 escalas. Chaves i18n `scales.*`, `roles.*` e `participantRoles.*` montadas a partir do `id` string |

## Onda EN-W1 — Backend

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EN-10 | [x] | 100 | B1: enums e mapas em `Domain/Enums` (ida, volta, valor não mapeado e valor 0) | Levantamento §3, §8 | ✅ | 14/12/2026. 6 enums `: byte` base 0 em `Domain/Enums/` e `ChecklistEnumWire` (`FrozenDictionary`, `TryParse`, `TryFromNumber`, `ToLegacy`, `TryRead*`, `Write*`). Testes: `ChecklistEnumWireTests` e `UserProfileCatalogsTests`. |
| EN-11 | [x] | 100 | B2: `ChecklistAnswersDocument` e `ChecklistAnswerEntry` (leitor tolerante v1, v2, v3; escritor v3) | Levantamento §5, §8 | ✅ | 14/12/2026. `ChecklistAnswerEntry` com enums e campos `Raw*` (`HasUnmappedValues`), `ChecklistAnswersFormatType.Numeric` com `IsKeyed()`, e `ChecklistAnswersDocument` com v1, v2 e v3, `ToJson` em v3, `ToStringsView`, `ToView` e `ToPublicView`. Backend: 880 testes verdes, build com 0 avisos. |
| EN-12 | [x] | 100 | B3: `ChecklistAnswersFormatType`, header 2 e 3, `ToLegacyView`, view v2, `ToPublicView` | Levantamento §5, §8 | ✅ | 14/12/2026. `ChecklistAnswersFormatHeader`: 2 = v2, 3 = v3, resto = v1; `allowNumeric: false` no link público (3 vira 2). Serviço: PersistOnRead só para não v3 e sem valor não mapeado; upsert e StartNew gravam v3. Integração cobre header ausente/2/3, PUT v2 e v3 e cliente antigo. |
| EN-13 | [x] | 100 | B4: validadores, `ChecklistCompletionValidator`, defaults do perfil e pré-preenchimento | Levantamento §8 | ✅ | 14/12/2026. Upsert rejeita escala não mapeada (`InvalidOption`) e `reviewStatus` fora do mapa (5); 0 e 1 válidos; `Prefilled` (0) não conta como respondida. `ProfileChecklistDefault` só guarda UIDs de opção e textos (sem enumeráveis): metadata lê e grava via `ProfileMetadataJsonOptions`, sem `ChecklistEnumJsonConverter<T>`. |
| EN-14 | [x] | 100 | B5: `ChecklistCatalogParser`, `ChecklistSchemaCatalog`, catálogo 3.0 BE com `id` e `value` numéricos nas escalas (leitor aceita string 2.0 e número 3.0) | Levantamento §4, §8 | ✅ | 14/12/2026. Catálogo 3.0 numérico nas duas cópias; parser por `JsonValueKind`; 2.0 e 3.0 resolvem; backend com 890 testes. |
| EN-15 | [x] | 100 | B6: `PersistOnRead` e backfill alvo v3 (idempotente; não regrava com valor não mapeado) | Levantamento §5, §8 | ✅ | 14/12/2026. Backfill ignora v3 e valor não mapeado, alvo v3, idempotente, `DryRun` mantido; `PersistOnRead` segue `false`. Backend: 922 testes verdes, build com 0 avisos. |

## Onda EN-W2 — Frontend

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EN-20 | [x] | 100 | F1: enums e mapas em `core/models/enums` (paridade com BE, incluindo 0) | Levantamento §3, §8 | ✅ | 14/12/2026. Enums e wire no frontend, mais paridade com o `.cs` e o `.mjs`. |
| EN-21 | [x] | 100 | F2: `checklist-schema.model.ts`, `ChecklistCatalogService`, `StaticJsonCatalogAdapter`, catálogo 3.0 FE | Levantamento §4, §8 | ✅ | 14/12/2026. Modelo e normalização do catálogo; consumidores via `*ToLegacyKey`; frontend com 991 testes. |
| EN-22 | [x] | 100 | F3: `checklist-state.service.ts`, cliente HTTP (header 3), `checklist-view.helpers.ts` | Levantamento §5, §8 | ✅ | 14/12/2026. Respostas com enums e `raw*`; cabeçalho `3` na conta e `2` no link público; payload e autosave local em v3 (leem v1, v2 e v3); `DEFAULT_SCHEMA_VERSION` `3.0` (aceita `2.0`); 0 tratado sem checagem falsy. |
| EN-23 | [x] | 100 | F4: `json-draft.service.ts` e `draft-import.processor.ts` (export v3; import v1, v2, v3) | Levantamento §5, §8 | ✅ | 14/12/2026. Rascunho exportado em `formatVersion: 3`; import aceita 1, 2 e 3, normaliza escalas e rejeita número fora do mapa com a mensagem existente; fixture do exemplo classic e teste import → export v3. |
| EN-24 | [x] | 100 | F5: `dynamic-question-item` (4+1, OnPush), quick-fill, full-grid, `checklist-flatten.service.ts`, `classic-kink-sheet`, defaults do perfil e helper enum→chave legada de escala (`id` numérico) | Levantamento §8 | ✅ | 14/12/2026. Grep dos literais sem sobras em produção; i18n (`scales.*`, `participantRoles.*`) por `*ToLegacyKey`; quick-fill, full-grid, classic e flatten com 0 válido; defaults do perfil sem enum (só UIDs e textos), sem mudança; sem chave i18n alterada. Frontend: 1019 testes. |

## Onda EN-W3 — Testes e docs

| ID | Feito | % | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|---|
| EN-30 | [x] | 100 | Testes do §9 (golden, paridade, migração, import antigo, API, enums, export classic, i18n, DI e logs) | Levantamento §9 | ✅ | 14/12/2026. Frontend: `tsc` (app e spec), prettier, `check:i18n`, `test:ci` (172 suítes, 1019 testes), `test:coverage`, `build:prod` e `catalog:uids --check` PASS. Backend: build e testes Release PASS (API 145, Core 777). |
| EN-60 | [x] | 100 | Documentação: ARCHITECTURE, PROJECT_GUIDELINES, CHANGELOG, README-TECNICO, README | Levantamento §8 (D1) | ✅ | 14/12/2026. ARCHITECTURE (§5.7: tabela de enums, formatos v1/v2/v3 e cabeçalho), PROJECT_GUIDELINES (§1.4: enums congelados e regra do 0), README-TECNICO (catálogo 3.0, `catalog:uids` e `--check`), CHANGELOG e README. |
| EN-61 | [x] | 100 | Roteiro de `docs/CHECK.txt` para o formato v3 (build, testes, i18n e leitura de dados antigos) | Levantamento §8 (D1) | ✅ | 14/12/2026. Docker: imagens de API e frontend construídas; compose e Postgres descartável; (a) export sem login com `formatVersion` 3 e escalas numéricas; (b) GET cabeçalho 3 numérico e cabeçalho 2 em strings; (c) link sem `origin` e `reviewStatus` (dado de teste sem `reviewStatus`); (d) logs sem respostas. Containers derrubados e portas liberadas. |
Plano de implementação: `PLANO_IMPLEMENTACAO.md` nesta pasta.
