# Levantamento e Plano — Enumeradores no JSON do checklist (catálogo, respostas e rascunho)

> **Histórico:** este registro descreve o cabeçalho `X-KCM-Answers-Format`, removido em 14/12/2026 (a API responde sempre em v3, identificada pelo conteúdo). Veja `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

**Projeto:** KinkConsentManager · **Tema:** trocar strings enumeráveis (`type`, `origin`, `rolePairId`, `participantRoles`, `value` das escalas, `reviewStatus`) por enumeradores numéricos no JSON novo, mantendo leitura de tudo que já foi salvo ou exportado.
**Data:** 14/12/2026 · **Escopo:** catálogo, respostas persistidas, rascunho exportado e defaults do perfil.

> **Nota de verificação (14/12/2026):** os valores listados neste documento foram confirmados por grep em 14/12/2026 no catálogo `frontend/src/assets/schemas/checklist-v1.json`, no modelo `frontend/src/app/core/models/checklist-schema.model.ts`, na lista de papéis `backend/Core/KinkConsentManager.Core/Domain/Catalogs/UserProfileCatalogs.cs` e nas chaves i18n e estilos de `frontend/src/assets/i18n` e `frontend/src/styles`. A seção 2 registra o resultado.

**Documentos irmãos:** `LEVANTAMENTO_E_PLANO.md` (este) e `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`, [PLANO_SIMPLIFICACAO_FORMATO.md](PLANO_SIMPLIFICACAO_FORMATO.md).
**Documentos do projeto a atualizar ao concluir:** `docs/ARCHITECTURE.md`, `docs/CHANGELOG.md`, `docs/CHECK.txt`, `docs/PROJECT_GUIDELINES.md`, `docs/README-TECNICO.md`, `docs/README.md`.
**Relacionados:** `docs/Features/ChecklistDinamicoPreparacao/` (UIDs, formato v2, PersistOnRead, backfill); `docs/Features/Feito/ProtecaoDadosPerfilChecklistLogin/` (envelope KCM1).

## 1. Contexto e objetivo
Hoje o JSON persistido e o catálogo carregam valores enumeráveis como strings ("single_choice", "base", "giving_receiving", "hard_limit", "prefilled"). O catálogo checklist-v1.json (schemaVersion "2.0") existe em duas cópias idênticas (FE e BE) e as respostas ficam em AnswersJsonProtected com formatVersion 2.
Objetivo: o JSON novo grava o valor numérico dos enumeradores, com enums espelhados em C# e TypeScript. Leitores continuam aceitando strings antigas (v1, v2) e números (v3). Escritores gravam só números.
Fora de escopo: viewMode, language, icon, cores, `order`, `color`, `contrastColor` e `icon` das escalas, ids de opção (selectedOption), coluna nova ou migração de schema, remoção do suporte a v1/v2.

Premissas confirmadas no código:
- ChecklistAnswersDocument tem CurrentFormatVersion = 2; o leitor aceita só == 2 e lança UnknownFormatVersion nos demais; o escritor grava strings.
- ChecklistAnswerEntry.ReviewStatus é string? (prefilled, reviewed, null); UpsertUserKinkChecklistRequestValidator valida por AllowedReviewStatuses; ChecklistCompletionValidator compara com "prefilled".
- ChecklistAnswersFormatHeader só reconhece "2" (Current); ausente/outro = Legacy (v1, ToLegacyView).
- O link público usa ToPublicView.
- FE usa "single_choice" em checklist-schema.model.ts, checklist-view.helpers.ts, checklist-flatten.service.ts, dynamic-question-item.component.html, quick-fill-wizard-modal, full-grid-preview e profile-checklist-defaults.helpers.ts; checklist-state.service.ts lê e grava origin e reviewStatus.
- `scales[].value` no catálogo hoje é string igual ao `id` (ex.: `"id": "hard_limit", "value": "hard_limit"`).

## 2. Inventário dos campos enumeráveis

Resultado dos greps de 14/12/2026:

| Verificação | Resultado |
|---|---|
| `"type"` no catálogo | 4 valores: `scale_matrix` (45), `multiple_choice` (3), `restricted_text` (2), `single_choice` (1). O mesmo conjunto está no union `QuestionType` de `checklist-schema.model.ts` |
| `"origin"` no catálogo | só `base` (59 ocorrências). `custom` não é valor de catálogo nem de enum em `.ts`/`.cs`; aparece em testes (`UpsertUserKinkChecklistRequestValidatorTests.cs`, linhas 315 e 320, como origem reservada) e em comentários de `ChecklistCompletionModels.cs` (linhas 24 e 39) |
| `rolePairId` no catálogo | `general` (3), `giving_receiving` (5), `dominant_submissive` (1), `self_partner` (1). O union `RolePairId` do TS tem os mesmos quatro |
| `participantRoles` no catálogo | 11 papéis no total, lista de 11 em `UserProfileCatalogs.cs` (`top`, `bottom`, `switch`, `dominant`, `submissive`, `sadist`, `masochist`, `fetishist`, `rigger`, `bunny`, `other`). Não existem `giver` nem `receiver` |
| `schemaVersion` | `"2.0"` |
| Escalas (`scales`) | objetos com `id`, `value` (string hoje, iguais entre si), `order`, `color`, `contrastColor` e `icon`. Modo híbrido (decisão do usuário): `id` e `value` viram número do `ChecklistScaleLevelType`; `order`, `color`, `contrastColor` e `icon` não mudam |

Resultado de i18n (`frontend/src/assets/i18n`):

| Termo | Onde aparece | Uso |
|---|---|---|
| `single_choice` | nenhuma ocorrência em i18n | o valor do tipo não é chave de texto |
| `giving_receiving` | `common/pt-BR.json`, `en-US.json`, `es-ES.json` (linha 130, objeto de papel) | chave montada por `roles.${pairId}.primary` e `.secondary` em `i18n.service.ts` (linhas 158 e 163) |
| `hard_limit` | `common/*.json` (linha 160, rótulo da escala) | chave montada por `scales.${scale.id}` em `i18n.service.ts` (linhas 147 e 232). No modo híbrido o `id` vira número e a chave passa pelo helper enum→chave legada |
| `rigger` | `common/*.json` (linha 155, rótulo do papel); 7 arquivos com a ocorrência | chave montada por `participantRoles.${roleId}` em `i18n.service.ts` (linha 153) |

Resultado de CSS e templates (`frontend/src/**/*.scss` e `*.html`):

| Termo | Onde aparece | Uso |
|---|---|---|
| `scale-` | `frontend/src/styles/_variables.scss` define `$scale-hard-limit`, `$scale-soft-limit`, `$scale-curious`, `$scale-enjoy` e os `-contrast`; `checklist-step-rail.component.scss` usa `v.$scale-enjoy` | as cores vêm de variáveis SCSS fixas, não de classe montada a partir do id |
| `hard_limit` | nenhuma ocorrência em `.html` ou `.scss` | não há classe montada pelo valor |
| `[class` ligado a escala | nenhum `[class]` ou `[ngClass]` monta classe a partir de id ou valor de escala. As ocorrências são de estados de UI (`--done`, `--active`, `--invalid`) | nenhum CSS depende do id da escala no template |

Conclusão: as chaves i18n de escala e papel são montadas a partir do `id` (`scales.*`, `roles.*`, `participantRoles.*`). No modo híbrido, o `id` da escala vira número (ex.: `1`), então um helper único enum→chave legada (ex.: `1` → `hard_limit`) mantém as chaves i18n e a leitura do catálogo 2.0. Nenhuma chave i18n muda. Não há classe CSS montada a partir do id.

Inventário:

| Campo | Onde aparece | Valores atuais | Lido/escrito no BE | Lido/escrito no FE | Uso |
|---|---|---|---|---|---|
| type | catálogo (pergunta) | `single_choice`, `multiple_choice`, `restricted_text`, `scale_matrix` | ChecklistCatalogParser/ChecklistSchemaCatalog; ChecklistCompletionValidator; ProfileChecklistDefaultsRules; ChecklistProfilePrefillService | ChecklistCatalogService, StaticJsonCatalogAdapter, checklist-schema.model.ts, checklist-view.helpers.ts, checklist-flatten.service.ts, dynamic-question-item (HTML), quick-fill-wizard-modal, full-grid-preview, profile-checklist-defaults.helpers.ts | lógica (render e validação) |
| origin | catálogo (grupo, pergunta), resposta, rascunho | `base` (`custom` reservado) | catálogo e ChecklistAnswersDocument | checklist-state.service.ts, parsers | lógica |
| rolePairId | catálogo (grupo e item) | `general`, `giving_receiving`, `dominant_submissive`, `self_partner` | parser | parsers e componentes de papel; i18n `roles.*` | lógica e i18n |
| participantRoles | catálogo (raiz, grupo, item) | 11 papéis | parser; UserProfileCatalogs | parsers, componentes; i18n `participantRoles.*` | lógica e i18n |
| id e value (escalas) | catálogo, `scales[]` | `not_applicable`, `hard_limit`, `soft_limit`, `curious`, `enjoy`, `favorite` (string; `id` e `value` iguais) | parser | idem | lógica; no 3.0 `id` e `value` viram número (modo híbrido) |
| primaryScale/secondaryScale | respostas, rascunho, defaults | os 6 valores de escala | ChecklistAnswersDocument, validadores, ProfileChecklistDefaultsRules, ChecklistProfilePrefillService | checklist-state.service.ts, quick-fill-wizard-modal, classic-kink-sheet, checklist-flatten.service.ts | lógica, i18n `scales.*`, cores SCSS, PDF/PNG |
| reviewStatus | respostas | prefilled, reviewed, null | ChecklistAnswerEntry, UpsertUserKinkChecklistRequestValidator, ChecklistCompletionValidator | checklist-state.service.ts | lógica |
| ChecklistDefaults | metadata protegida do perfil | valores de resposta | ProfileChecklistDefaultsRules, ChecklistProfilePrefillService | profile-checklist-defaults.helpers.ts, painel | lógica |
| rascunho exportado | json-draft.service.ts, draft-import.processor.ts | formatVersion 2 por id legado | — | export/import | lógica |
| Fora do escopo | dualRole/defaultDualRole (booleanos), viewMode, language, icon, cores, `id` das escalas, selectedOption(s)/selectedOptionUid(s) | — | — | — | — |

## 3. Enums propostos
Regra de numeração: os valores começam em 0 e seguem a ordem atual. Valores são congelados: nunca reordenar, reutilizar ou renumerar. Valor novo entra só no final. O número da escala segue a ordem atual por conveniência, não é critério de ordenação. Cada enum tem um mapa único string↔número (ToWire/TryParse) em cada lado e teste de paridade BE/FE.

Valor não mapeado (fora do mapa ou tipo JSON inesperado):
- Não existe valor `Unknown`. O tipo fica nullable (`ChecklistScaleLevelType?` em C#, `ChecklistScaleLevelType | null` em TS) ou o parser usa `TryParse`, que retorna falso.
- Na leitura de arquivo, banco ou rascunho: o campo não mapeado é ignorado e o valor bruto é preservado em regravação. Nunca sobrescrever com null ou 0.
- Na entrada (Upsert e import): é rejeitado com a chave de erro existente.
- No catálogo: `type` não mapeado faz a carga falhar com erro explícito.

Atenção ao zero: 0 é valor válido em todos os enums. Parsers e helpers não podem tratar 0 como falsy ou ausente. No TS, usar `value !== null && value !== undefined` e nunca `if (value)`. No C#, comparar com `null` explícito (`HasValue`), não com `default`.

Local: BE `backend/Core/KinkConsentManager.Core/Domain/Enums/`; FE `frontend/src/app/core/models/enums/` (enum regular, não const enum, por isolatedModules).

Tabela de enums (valores de 0 em diante):

| Enum | Membro | Valor | Wire string legado |
|---|---|---|---|
| ChecklistQuestionType | SingleChoice | 0 | `single_choice` |
| ChecklistQuestionType | MultipleChoice | 1 | `multiple_choice` |
| ChecklistQuestionType | RestrictedText | 2 | `restricted_text` |
| ChecklistQuestionType | ScaleMatrix | 3 | `scale_matrix` |
| ChecklistItemOriginType | Base | 0 | `base` |
| ChecklistItemOriginType | Custom | 1 | `custom` (reservado; sem uso em produção) |
| ChecklistRolePairType | General | 0 | `general` |
| ChecklistRolePairType | GivingReceiving | 1 | `giving_receiving` |
| ChecklistRolePairType | DominantSubmissive | 2 | `dominant_submissive` |
| ChecklistRolePairType | SelfPartner | 3 | `self_partner` |
| ChecklistParticipantRoleType | Top | 0 | `top` |
| ChecklistParticipantRoleType | Bottom | 1 | `bottom` |
| ChecklistParticipantRoleType | Switch | 2 | `switch` |
| ChecklistParticipantRoleType | Dominant | 3 | `dominant` |
| ChecklistParticipantRoleType | Submissive | 4 | `submissive` |
| ChecklistParticipantRoleType | Sadist | 5 | `sadist` |
| ChecklistParticipantRoleType | Masochist | 6 | `masochist` |
| ChecklistParticipantRoleType | Fetishist | 7 | `fetishist` |
| ChecklistParticipantRoleType | Rigger | 8 | `rigger` |
| ChecklistParticipantRoleType | Bunny | 9 | `bunny` |
| ChecklistParticipantRoleType | Other | 10 | `other` |
| ChecklistScaleLevelType | NotApplicable | 0 | `not_applicable` |
| ChecklistScaleLevelType | HardLimit | 1 | `hard_limit` |
| ChecklistScaleLevelType | SoftLimit | 2 | `soft_limit` |
| ChecklistScaleLevelType | Curious | 3 | `curious` |
| ChecklistScaleLevelType | Enjoy | 4 | `enjoy` |
| ChecklistScaleLevelType | Favorite | 5 | `favorite` |
| ChecklistReviewStatusType | Prefilled | 0 | `prefilled` |
| ChecklistReviewStatusType | Reviewed | 1 | `reviewed` |

Observações:
- `reviewStatus` ausente continua `null` (ausência, não valor de enum).
- `participantRoles` é lista de `ChecklistParticipantRoleType`.
- `ChecklistItemOriginType.Custom` fica reservado. Não é gravado nem aceito como entrada até a decisão do editor futuro (CD-F03).
- `ChecklistScaleLevelType` cobre `id` e `value` das escalas do catálogo (modo híbrido) e `primaryScale`/`secondaryScale` das respostas. Os valores numéricos são os mesmos nos dois campos.

## 4. Formatos e versões
| Artefato | Hoje | Novo | Leitor |
|---|---|---|---|
| Catálogo checklist-v1.json (duas cópias) | 2.0 | 3.0 | aceita 2.0 e 3.0 |
| Respostas em AnswersJsonProtected | formatVersion 2 | formatVersion 3 | aceita 2 e 3 |
| Rascunho exportado | formatVersion 2 | formatVersion 3 | aceita 1, 2 e 3 |
| Defaults do perfil | strings | números | aceita ambos |

O nome do arquivo checklist-v1.json não muda. UIDs (golden) não mudam.

Exemplo de item do catálogo, antes e depois:
- Antes: `{ "questionUid": "question_<guid>", "type": "single_choice", "origin": "base", "participantRoles": ["top", "bottom"] }`
- Depois: `{ "questionUid": "question_<guid>", "type": 0, "origin": 0, "participantRoles": [0, 1] }`

No grupo, `"rolePairId": "giving_receiving"` vira `"rolePairId": 1`.

Exemplo de escala no catálogo (modo híbrido: `id` e `value` viram número; `order`, `color`, `contrastColor` e `icon` ficam como hoje). O leitor do catálogo aceita `id`/`value` em string (catálogo 2.0) ou número (3.0):
- Antes: `{ "id": "hard_limit", "value": "hard_limit", "order": 2, "color": "#D32F2F", "contrastColor": "#FFFFFF", "icon": "fa-solid fa-ban" }`
- Depois: `{ "id": 1, "value": 1, "order": 2, "color": "#D32F2F", "contrastColor": "#FFFFFF", "icon": "fa-solid fa-ban" }`

Exemplo de resposta:
- Antes: `{"formatVersion":2,"answers":{"question_<guid>":{"primaryScale":"enjoy","secondaryScale":"curious","origin":"base","reviewStatus":"prefilled"}}}`
- Depois: `{"formatVersion":3,"answers":{"question_<guid>":{"primaryScale":4,"secondaryScale":3,"origin":0,"reviewStatus":0}}}`

## 5. Compatibilidade
Leitura v1, v2 e v3: cada parser decide por JsonValueKind (BE) ou typeof (FE). String passa pelo mapa legado; número é aceito direto se estiver no mapa; outro tipo JSON ou número fora do mapa não mapeado segue a regra de valor não mapeado (seção 3). ChecklistAnswersDocument aceita formatVersion 2 e 3; v1 segue pelo fluxo legado. Escritores gravam sempre v3.

Decisão D-05 (decidida pelo usuário): a leitura de v1, v2 e v3 é mantida por tempo indeterminado. Não há prazo de corte.

Import de JSON antigo: draft-import.processor.ts aceita formatVersion 1, 2 e 3 e normaliza em memória; o export seguinte sai v3. `examplejson/kink-consent-checklist-classic-2026-11-23.json` vira fixture.

Banco: sem migração de schema (conteúdo em coluna protegida). PersistOnRead regrava v1/v2 como v3 sob as mesmas condições de hoje e não regrava se houver valor não mapeado (o bruto é preservado). Backfill com alvo v3, idempotente, rodado por decisão (D-06); o leitor tolerante garante funcionamento enquanto isso.

Header X-KCM-Answers-Format: ausente/inválido = v1 (ToLegacyView); 2 = v2 em strings (nova view que converte números para strings legadas); 3 = v3 numérico. ChecklistAnswersFormatType ganha um terceiro membro; ChecklistAnswersFormatHeader aceita 2 e 3; o FE novo envia 3.

Link público: ToPublicView não negocia por header; recomendação manter strings atuais (D-02).

Clientes antigos (PWA em cache): continuam enviando v2 e header 2; a API aceita v2 na entrada e responde v2 em strings; o Upsert normaliza para v3 antes de persistir.

## 6. Riscos e mitigação
| Risco | Mitigação |
|---|---|
| Perda de dados ao mapear valor não mapeado | Valor não mapeado é ignorado na leitura e o bruto é preservado na regravação; round-trip testado |
| 0 tratado como falsy ou ausente (zero é valor válido em todos os enums) | Lint e testes específicos com valor 0; comparação explícita com null (`!== null && !== undefined` no TS, `HasValue` no C#); nunca `if (value)` |
| i18n depende do `id` das escalas, que vira número no modo híbrido | Helper único enum→chave legada em todo lugar que hoje lê `scale.id` como chave (`scales.*` em `i18n.service.ts`, ordenação e busca de escala); nenhuma chave i18n muda (check:i18n verde); teste do helper para os 6 valores |
| Código que compara `id` de escala com string (ex.: `'hard_limit'`) quebra com número | grep de `'hard_limit'`, `'enjoy'` etc. em `.ts` e `.cs` antes de F5 e B5; testes de regressão por escala |
| Legibilidade e depuração de números | Tabela de enums neste doc e helpers de log |
| Golden e paridade BE/FE | Catálogo 3.0 nas duas cópias; ChecklistSchemaParityTests e ChecklistSchemaCatalogTests |
| Export classic PDF/PNG compara escala por id ou value (string hoje, número no 3.0) | Atualizar checklist-flatten.service.ts e classic-kink-sheet para o helper; specs por escala |
| Cliente antigo / PWA | Header 2 mantido; teste de integração v2 |
| Divergência de enums BE×FE | Teste de paridade dos mapas |
| Backfill em lote | Idempotente, DryRun, só por D-06 |
| LGPD | Sem impacto; segue protegido em AnswersJsonProtected |

## 7. Decisões do usuário
| ID | Decisão | Opções | Status |
|---|---|---|---|
| D-01 | Campos incluídos | (A) só catálogo; (B) catálogo + respostas + rascunho + defaults; (C) B sem escalas | Recomendação (B), pendente de confirmação |
| D-02 | O que a API devolve | (A) sempre número; (B) por header (3 número, 2 string, v1 legado) e link público em string; (C) sempre string | Recomendação (B), pendente de confirmação |
| D-03 | Escalas entram | (A) sim, mesmo bloco; (B) sim, bloco separado depois; (C) não | **Decidida pelo usuário (versão atual, substitui a anterior):** escalas entram em modo híbrido. `id` e `value` das escalas passam a ser o número do `ChecklistScaleLevelType`; `order`, `color`, `contrastColor` e `icon` ficam como hoje. Leitor aceita `id`/`value` em string (2.0) ou número (3.0) |
| D-04 | Catálogo estático | (A) vira numérico 3.0; (B) só o persistido | Recomendação (A), pendente de confirmação |
| D-05 | Suporte a v1/v2 | (A) indefinido; (B) com prazo de corte | **Decidida pelo usuário:** (A), leitura de v1, v2 e v3 indefinidamente |
| D-06 | Backfill | (A) só PersistOnRead; (B) job em lote depois; (C) job imediato | Recomendação (B), pendente de confirmação |
| D-07 | Valor não mapeado | — | **Reescrita pelo usuário:** valor não mapeado: ignorar e preservar o bruto na leitura; rejeitar na entrada |
| D-08 | dualRole/defaultDualRole | — | Resolvida como (B): são booleanos e ficam fora do escopo |

## 8. Plano em blocos
Backend:
- B1: enums e mapas em Core/Domain/Enums (pronto: NUnit ida, volta e valor não mapeado; teste com valor 0).
- B2: ChecklistAnswersDocument e ChecklistAnswerEntry (leitor tolerante, escritor v3; pronto: fixtures v1/v2/v3, round-trip v3).
- B3: ChecklistAnswersFormatType, ChecklistAnswersFormatHeader, ToLegacyView, nova view v2, ToPublicView, UserKinkChecklistService (pronto: controller e integração com header ausente, 2 e 3; link público estável).
- B4: UpsertUserKinkChecklistRequestValidator, ChecklistCompletionValidator, ProfileChecklistDefaultsRules, ChecklistProfilePrefillService, StartNewUserKinkChecklistCommand (pronto: testes verdes, entrada v2 e v3).
- B5: ChecklistCatalogParser, ChecklistSchemaCatalog, catálogo 3.0 BE, `id` e `value` numéricos das escalas no modo híbrido, leitor aceita string (2.0) e número (3.0) (pronto: golden e paridade).
- B6: PersistOnRead e backfill alvo v3 (pronto: idempotência e não regravar com valor não mapeado).

Comandos: `dotnet build KinkConsentManager.sln -c Release`; `dotnet test KinkConsentManager.sln -c Release`.

Frontend:
- F1: enums e mapas em core/models/enums (pronto: Jest de paridade com BE, incluindo 0).
- F2: checklist-schema.model.ts, ChecklistCatalogService, StaticJsonCatalogAdapter, catálogo 3.0 FE (pronto: carrega 3.0 e paridade).
- F3: checklist-state.service.ts, cliente HTTP (header 3), checklist-view.helpers.ts (pronto: salvar e carregar v2 e v3).
- F4: json-draft.service.ts, draft-import.processor.ts (pronto: export v3, import v1/v2/v3 incluindo exemplo classic).
- F5: dynamic-question-item (4+1, OnPush), quick-fill-wizard-modal, full-grid-preview, checklist-flatten.service.ts, classic-kink-sheet, profile-checklist-defaults.helpers.ts. Inclui o helper único enum→chave legada de escala (`scale.id` numérico → `scales.*` e `hard_limit` etc.), usado nas chaves i18n e na comparação de escala; testes do helper com os 6 valores, incluindo 0 (pronto: specs verdes, sem texto novo, check:i18n verde, chaves i18n inalteradas).

Comandos: tsc app e spec, prettier --check, check:i18n, test:ci, build:prod.

Docs:
- D1: ARCHITECTURE, PROJECT_GUIDELINES, CHANGELOG, README-TECNICO, CHECK.txt (pronto: tabela de enums e regras sem divergir do código).

Ordem: EN-01, B1 a B6, F1 a F5, D1. As escalas entram no mesmo bloco (D-03 decidida, modo híbrido), com `id` e `value` numéricos em B5 e F2.

## 9. Testes necessários
| Área | Testes |
|---|---|
| Golden | UIDs do catálogo 3.0 idênticos; 2.0 ainda parseável |
| Paridade | cópias BE/FE idênticas; mapas de enums BE = FE; `id` e `value` das escalas idênticos |
| Migração | leitura v1, v2 e v3; PersistOnRead regrava v3; não regrava com valor não mapeado; backfill idempotente |
| Import antigo | exemplo classic e rascunhos v2 importam; export seguinte v3 |
| API | header ausente, 2 e 3; Upsert v2 e v3; link público inalterado; erro para valor inválido |
| Enums | round-trip; valor 0 tratado como válido; número fora do mapa; tipo JSON inesperado |
| Export classic | PDF e PNG com cores e rótulos por escala iguais |
| i18n | check:i18n sem mudança de chaves; helper enum→chave legada cobre os 6 valores de escala |
| DI e logs | DependencyInjectionGraphTests e redaction sem regressão |

## 10. Checklist de progresso inicial
Ver `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` nesta pasta.

| ID | Feito | % | Item | Status | Obs. |
|---|---|---|---|---|---|
| EN-01 | [x] | 100 | Varredura de valores por grep (catálogo, modelo TS, papéis, i18n e CSS) | ✅ | 14/12/2026 (varredura feita) |
Plano de implementação: `PLANO_IMPLEMENTACAO.md` nesta pasta.
