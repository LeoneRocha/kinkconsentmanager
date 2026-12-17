# Plano de implementação — Enumeradores no JSON do checklist

> **Histórico:** este registro descreve o cabeçalho `X-KCM-Answers-Format`, removido em 14/12/2026 (a API responde sempre em v3, identificada pelo conteúdo). Veja `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

**Feature:** `docs/Features/EnumeradoresChecklist/` · **Data:** 14/12/2026
**Base:** `LEVANTAMENTO_E_PLANO.md` + código ativo (caminhos confirmados por glob/grep; corpo lido em profundidade: `ChecklistAnswersDocument.cs`, `ChecklistAnswersFormatHeader.cs`, `generate-checklist-uids.mjs`). O implementador confirma os métodos citados antes de editar cada arquivo.
**Documentos irmãos:** `LEVANTAMENTO_E_PLANO.md`, `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`, [PLANO_SIMPLIFICACAO_FORMATO.md](PLANO_SIMPLIFICACAO_FORMATO.md).

## 1. Resumo das decisões

| # | Decisão | Valor | Origem |
|---|---|---|---|
| 1 | Numeração | Base 0, sem `Unknown`, valores congelados (§2.1) | Usuário |
| 2 | Valor não mapeado | Leitura: ignora e preserva o bruto. Entrada (upsert/import): rejeita com a chave de erro existente. Catálogo: `type` não mapeado falha a carga. 0 é válido e nunca é falsy | Usuário |
| 3 | Compatibilidade | Leitura v1, v2 e v3 por tempo indeterminado (D-05) | Usuário |
| 4 | Escalas híbridas | Em `scales`, `id` e `value` viram o número de `ChecklistScaleLevelType`; `order`, `color`, `contrastColor`, `icon` iguais; chaves i18n `scales.${id}` via helper único enum→chave legada; nenhuma chave i18n muda | Usuário (D-03) |
| 5 | D-01 Escopo | Catálogo, respostas, rascunho e defaults do perfil | Recomendado, aguardando ok |
| 6 | D-02 API por cabeçalho | `X-KCM-Answers-Format`: `3` números, `2` strings, ausente v1; link público em strings | Recomendado, aguardando ok |
| 7 | D-04 Catálogo estático | Numérico, `schemaVersion "3.0"`, nas duas cópias | Recomendado, aguardando ok |
| 8 | D-06 Conversão | `PersistOnRead` na leitura; backfill com alvo v3, rodado depois por decisão | Recomendado, aguardando ok |
| 9 | Fora de escopo | `viewMode`, `language`, `icon`, cores, `order`, `selectedOption*`, `dualRole`/`defaultDualRole` (booleanos), coluna/migração de banco, remoção de v1/v2 | Doc |

Se D-02 mudar, só B3 e F3 mudam. Se D-04 virar "só o persistido", só B5 e F2 mudam.

## 2. Abordagem técnica

### 2.1 Enums e mapas
**C#** em `backend/Core/KinkConsentManager.Core/Domain/Enums/`, um arquivo por enum, `public enum X : byte`, valores explícitos e comentário "congelado".

| Enum | Valores |
|---|---|
| `ChecklistQuestionType` | SingleChoice=0, MultipleChoice=1, RestrictedText=2, ScaleMatrix=3 |
| `ChecklistItemOriginType` | Base=0, Custom=1 (reservado: não é gravado nem aceito na entrada) |
| `ChecklistRolePairType` | General=0, GivingReceiving=1, DominantSubmissive=2, SelfPartner=3 |
| `ChecklistParticipantRoleType` | Top=0, Bottom=1, Switch=2, Dominant=3, Submissive=4, Sadist=5, Masochist=6, Fetishist=7, Rigger=8, Bunny=9, Other=10 |
| `ChecklistScaleLevelType` | NotApplicable=0, HardLimit=1, SoftLimit=2, Curious=3, Enjoy=4, Favorite=5 |
| `ChecklistReviewStatusType` | Prefilled=0, Reviewed=1 |

`ChecklistEnumWire` (classe estática): mapas `FrozenDictionary` string↔valor e, por enum:
```csharp
bool TryParse(string? wire, out ChecklistScaleLevelType value)   // string legada
bool TryFromNumber(int n, out ChecklistScaleLevelType value)     // Enum.IsDefined
string ToLegacy(ChecklistScaleLevelType value)                   // view v2 e i18n
bool TryReadScale(JsonElement e, out ChecklistScaleLevelType? v, out string? raw)
```
Leitor tolerante por `JsonValueKind`: String → mapa legado; Number → `TryGetInt32` + `IsDefined`; outro ou fora do mapa → não mapeado, com `raw = GetRawText()`. Ausência é sempre `null` (`ChecklistScaleLevelType?`); comparar com `HasValue`, nunca com `default`.

**TypeScript** em `frontend/src/app/core/models/enums/` (um arquivo por enum + `checklist-enum-wire.ts` + `index.ts`), `export enum` regular (não `const enum`, por `isolatedModules`):
```ts
parseScaleLevel(raw: unknown): ChecklistScaleLevelType | null
scaleLevelToLegacyKey(v: ChecklistScaleLevelType): string   // helper único das chaves i18n
```
Número aceito só se `Number.isInteger` e estiver no mapa. Proibido `if (value)`; usar `!== null && !== undefined`. Funções simétricas: `parseQuestionType`, `parseOrigin`, `parseRolePair`, `parseParticipantRole`, `parseReviewStatus`.

### 2.2 Converters do System.Text.Json
Sem `JsonConverter` global: o backend lê e escreve esses JSONs por `JsonDocument`/`Utf8JsonWriter` e por parser próprio, e o requisito de preservar o bruto não cabe num converter tipado. `ChecklistEnumJsonConverter<T>` só é criado se, em B4, `ChecklistDefaults` for desserializado por `JsonSerializer`.

### 2.3 Views v1, v2 e v3 (backend)
- `ChecklistAnswersFormatType`: mantém `Legacy` (v1) e `Current` (v2 em strings, doc atualizada) e ganha `Numeric` (v3). Extensão `IsKeyed()` = `!= Legacy`; comparações `== Current` que significam "estrutura por UID" viram `IsKeyed()`.
- `ChecklistAnswerEntry`: `PrimaryScale`/`SecondaryScale` → `ChecklistScaleLevelType?`; `Origin` → `ChecklistItemOriginType`; `ReviewStatus` → `ChecklistReviewStatusType?`; campos `Raw*` para o bruto não mapeado; o writer escreve o bruto quando o enum é nulo.
- `ChecklistAnswersDocument`: `NumericFormatVersion = 3`, `StringsFormatVersion = 2`; `DetectFormat` (ausente=Legacy, 2=Current, 3=Numeric, outro=`UnknownFormatVersion`); `EntryReader.ReadEntry` com `TryRead*`; `Write` nos 3 formatos; `ToJson()` = v3 (persistência); `ToLegacyView()` = v1; novo `ToStringsView()` = v2; `ToPublicView(format)` sem `origin`/`reviewStatus`; novo `ToView(format)`; `HasUnmappedValues`.
- `UserKinkChecklistService`: gatilho do PersistOnRead passa a `SourceFormat != Numeric && !HasUnmappedValues`; switch de 3 formatos; `EmptyAnswersJson` v3 e `EmptyStringsAnswersJson` v2; link público rebaixa `Numeric` para `Current` (D-02).
- `ChecklistAnswersFormatHeader`: `"2"` → Current, `"3"` → Numeric, resto → Legacy; parâmetro `allowNumeric: false` para o link público.

### 2.4 Catálogo 3.0 (script)
Estender `frontend/scripts/generate-checklist-uids.mjs`, sem criar script novo: ele já é a fonte única de propagação FE/BE e do golden.
1. `TARGET_VERSION = '3.0'`, `SUPERSEDED_VERSIONS = ['1.0.0','1.1.0','2.0']`.
2. Mapas string→número num módulo irmão `scripts/checklist-enum-maps.mjs`, importado pelo script e protegido pelo spec de paridade.
3. Nova `normalizeEnums(catalog)`, idempotente: `type`, `origin`, `rolePairId`, `participantRoles` (raiz, grupo, item), `scales[].id` e `scales[].value`; valor fora do mapa interrompe com erro; `ORIGIN_BASE = 0`.
4. `--check` valida: tudo numérico, `id === value` nas escalas, `schemaVersion` 3.0, FE = BE, golden inalterado.
5. `npm run catalog:uids` regenera as duas cópias; `checklist-uid-golden.json` não muda.

O catálogo 2.0 (strings) continua parseável e fica como fixture de teste.

### 2.5 Golden e paridade
O golden (`id → uid`) continua válido. Paridade FE×BE do catálogo em `ChecklistSchemaParityTests`. Novos: paridade dos mapas de enum FE×BE (spec TS lê os `.cs` por regex) e paridade `id`/`value` das escalas.

## 3. Mudanças arquivo por arquivo

### Backend
**B1 — Enums e mapas**
| Arquivo | Mudança | Testes |
|---|---|---|
| `Domain/Enums/ChecklistQuestionType.cs`, `ChecklistItemOriginType.cs`, `ChecklistRolePairType.cs`, `ChecklistParticipantRoleType.cs`, `ChecklistScaleLevelType.cs`, `ChecklistReviewStatusType.cs` (novos) | Enums da §2.1 | `ChecklistEnumWireTests` |
| `Domain/Enums/ChecklistEnumWire.cs` (novo) | Mapas, `TryParse`, `TryFromNumber`, `ToLegacy`, `TryRead*`, `Write*` | `Core.Tests/Domain/Enums/ChecklistEnumWireTests.cs` (novo) |
| `Domain/Catalogs/UserProfileCatalogs.cs` | Lista de 11 papéis derivada do mapa (ou teste de igualdade) | teste de igualdade |

**B2 — Documento de respostas**
| Arquivo | Mudança | Testes |
|---|---|---|
| `Domain/Models/Checklists/ChecklistAnswerEntry.cs` | Tipos enum nulos, campos `Raw*`, `HasUnmappedValues` | testes que constroem a entrada |
| `Domain/Models/Checklists/ChecklistAnswersDocument.cs` | Constantes de versão, `DetectFormat`, `EntryReader.ReadEntry`, `Write`/`WriteEntry`, `ToJson` (v3), `ToStringsView` (novo), `ToLegacyView`, `ToPublicView`, `ToView` (novo); troca `BaseOrigin` string por `ChecklistItemOriginType.Base` | `ChecklistAnswersDocumentTests`: fixtures v1/v2/v3, round-trip v3, escrita v2, bruto preservado, valor 0 |
| `Domain/Models/Checklists/ChecklistAnswersFormatType.cs` | Membro `Numeric`, extensão `IsKeyed` | testes das extensões |

**B3 — Negociação e serviço**
| Arquivo | Mudança | Testes |
|---|---|---|
| `API/Controllers/Support/ChecklistAnswersFormatHeader.cs` | Reconhece `"2"` e `"3"`; `allowNumeric` para o link público | `ChecklistAnswersFormatHeaderTests` (ausente, vazio, 1, 2, 3, 4) |
| `API/Controllers/V1/ChecklistsController.cs`, `SharedChecklistsController.cs` | Continuam finos; o compartilhado usa `allowNumeric:false` | testes dos controllers |
| `Service/Services/UserKinkChecklistService.cs` | Switch de 3 formatos; gatilho do PersistOnRead; upsert e StartNew normalizam para v3 antes de persistir | `UserKinkChecklistServiceTests`, `UserKinkChecklistShareProfileTests` |
| `Service/Cqrs/Checklists/*` | Aceitam o novo valor; default continua Legacy | testes de handler |
| `Integration/ChecklistsApiIntegrationTests.cs` | GET com header ausente/2/3; PUT com v2 e v3 | — |

**B4 — Validadores e perfil**
| Arquivo | Mudança | Testes |
|---|---|---|
| `Domain/Validators/Checklists/UpsertUserKinkChecklistRequestValidator.cs` | Remove `AllowedReviewStatuses` string; rejeita `ReviewStatus`/escala não mapeados com a chave existente; `Origin` ≠ Base rejeitado; usa `IsKeyed` | testes de rejeição; revisar os casos de origin `custom` |
| `Domain/Validators/Checklists/ChecklistCompletionValidator.cs`, `DTOs/Checklists/ChecklistCompletionModels.cs` | `"prefilled"` vira `ChecklistReviewStatusType.Prefilled`; `Type` do item vira enum | `ChecklistCompletionValidatorTests` com reviewStatus 0 |
| `Domain/Validators/Profiles/ProfileChecklistDefaultsRules.cs` | Aceita string ou número, normaliza para enum, rejeita não mapeado | `UpsertUserKinkProfileRequestValidatorTests` |
| `Service/Services/ChecklistProfilePrefillService.cs` | Lê enum; grava `Prefilled` | `ChecklistProfilePrefillServiceTests` |
| `StartNewUserKinkChecklistCommand.cs` | Pré-preenchimento com enums | testes do comando |
| Metadata `ChecklistDefaults` | Escreve números, lê string ou número (sem `formatVersion` próprio, decide por `JsonValueKind`) | round-trip do perfil |

**B5 — Catálogo 3.0**
| Arquivo | Mudança | Testes |
|---|---|---|
| `Infrastructure/Schemas/checklist-v1.json` | Regenerado pelo script (3.0 numérico) | paridade e catálogo |
| `Infrastructure/Schemas/ChecklistCatalogParser.cs` | Campos enumeráveis por `JsonValueKind`; `type` não mapeado = erro de carga; demais não mapeados ignorados com log só de contagem | parser com 2.0, 3.0, `type` inválido, escala 0 |
| `Infrastructure/Schemas/ChecklistSchemaCatalog.cs` e modelos do schema | `Type`, `Origin`, `RolePairId`, `ParticipantRoles` e escalas como enums; `GetSchema("2.0")` e `("3.0")` resolvem | `ChecklistSchemaCatalogTests` |
| Versão padrão do schema | Passa a 3.0; respostas gravadas em 2.0 continuam resolvendo (risco R-1) | teste de resolução |

**B6 — PersistOnRead e backfill**
| Arquivo | Mudança | Testes |
|---|---|---|
| `Infrastructure/Jobs/ChecklistAnswersFormatBackfillJob.cs` | Ignora o que já é v3; alvo v3; não regrava com `HasUnmappedValues`; idempotente; `DryRun` mantido | `ChecklistAnswersFormatBackfillJobTests` |
| `Domain/Options/ChecklistFormatOptions.cs`, `appsettings.json` | Doc atualizada; `PersistOnRead` segue `false` | teste de opção |

Transversais: redaction sem regressão (não logar o bruto); `DependencyInjectionGraphTests` sem serviço novo; mensagens da API reaproveitam chaves existentes (se precisar de nova, paridade nos 3 `.resx`).

### Frontend
**F1 — Enums e mapas**
| Arquivo | Mudança | Testes |
|---|---|---|
| `core/models/enums/*.ts`, `checklist-enum-wire.ts`, `index.ts` (novos) | §2.1 | `checklist-enum-wire.spec.ts` (ida/volta, 0, fora do mapa, tipo inesperado, null) |
| `core/models/enums/__tests__/enum-parity.spec.ts` (novo) | Compara com os `.cs` por regex | 6 enums completos |
| `frontend/scripts/checklist-enum-maps.mjs` (novo) | Fonte dos mapas para o script do catálogo | idem |

**F2 — Catálogo**
| Arquivo | Mudança | Testes |
|---|---|---|
| `core/models/checklist-schema.model.ts` | `QuestionType`, `RolePairId`, `origin` e escalas viram enums; `ChecklistScale.id`/`value` = `ChecklistScaleLevelType` | `tsc` |
| `core/repositories/catalog-adapters/static-json-catalog.adapter.ts` | Normaliza string ou número com `parse*`; `type` não mapeado lança | spec com 2.0 e 3.0 |
| `core/services/checklist-catalog.service.ts` | Ordenação/busca de escala por enum; `participantRoles` como enums | spec |
| `src/assets/schemas/checklist-v1.json` | Regenerado (3.0), idêntico ao do BE | `catalog:uids --check` |

**F3 — Estado, payload e HTTP**
| Arquivo | Mudança | Testes |
|---|---|---|
| `core/models/checklist-answer.model.ts` | Escalas, `origin`, `reviewStatus` como enums (+ `raw*`) | `tsc` |
| `core/models/cloud-checklist.model.ts` | `ANSWERS_FORMAT_HEADER_VALUE = '3'`; `ANSWERS_FORMAT_PUBLIC_VALUE = '2'` | specs HTTP |
| `core/services/checklist-cloud-api.service.ts` | Envia `3` | spec |
| `core/services/shared-checklist-api.service.ts` | Continua `2`; lê strings | spec |
| `core/services/checklist-answers-payload.service.ts` | Monta v3; lê v2 e v3 | spec com v2, v3 e 0 |
| `core/services/checklist-state.service.ts` | `origin`/`reviewStatus` como enum; `Prefilled` (0) sem checagem falsy | spec |
| `core/services/checklist-local-autosave.service.ts` | Lê v2 e v3; grava v3 | spec |
| `core/utils/checklist-view.helpers.ts` | Troca `'single_choice'` e escalas por enums | spec |

**F4 — Rascunho**
| Arquivo | Mudança | Testes |
|---|---|---|
| `features/export/services/json-draft.service.ts` | Exporta `formatVersion: 3` numérico | spec |
| `core/workers/draft-import.processor.ts` | Aceita 1, 2 e 3; normaliza; fora do mapa rejeitado com a mensagem existente | spec |
| `examplejson/kink-consent-checklist-classic-2026-11-23.json` | Copiado para fixtures do spec (original intacto) | import → export v3 |

**F5 — UI, export e i18n**
| Arquivo | Mudança | Testes |
|---|---|---|
| `core/services/i18n.service.ts` | `scales.${id}`, `roles.${pair}`, `participantRoles.${role}` via helpers `*ToLegacyKey` | spec com 6 escalas, 4 pares, 11 papéis, incluindo 0 |
| `shared/components/dynamic-question-item/*` | Template compara com `ChecklistQuestionType` exposto como `readonly`; 4+1 e OnPush | spec |
| `features/checklist/components/quick-fill-wizard-modal/*` | Idem | spec |
| `shared/components/full-grid-preview/*` | Idem | spec |
| `features/checklist/components/classic-kink-sheet/*` | Cores e rótulos por escala via helper | spec por escala |
| `features/export/services/checklist-flatten.service.ts` | Comparações por enum | spec por escala, PDF/PNG |
| `features/profile/utils/profile-checklist-defaults.helpers.ts` | Defaults em enum; lê string ou número | spec |

Regras F5: nenhum texto novo, nenhuma chave i18n muda (`check:i18n` sem mudança); cores seguem as variáveis SCSS. Antes de B5 e F5: grep de `'hard_limit'`, `'enjoy'`, `'prefilled'`, `'single_choice'`, `'giving_receiving'` etc. em `.ts`, `.html` e `.cs` de produção; todo resultado é migrado ou justificado.

### Docs (D1)
`ARCHITECTURE.md` (tabela de enums, formatos v1/v2/v3, header), `PROJECT_GUIDELINES.md` (0 não é falsy; enums congelados), `CHANGELOG.md`, `README-TECNICO.md` (`catalog:uids`), `CHECK.txt`, `README.md` e o checklist de progresso. A documentação final reflete só o que foi implementado.

## 4. Contratos (antes e depois)

**Catálogo — grupo e item**
```json
// antes (2.0)
{"groupUid":"group_…","rolePairId":"giving_receiving","origin":"base","participantRoles":["top","bottom"],
 "items":[{"questionUid":"question_…","type":"single_choice","origin":"base","rolePairId":"general","participantRoles":["top"]}]}
// depois (3.0)
{"groupUid":"group_…","rolePairId":1,"origin":0,"participantRoles":[0,1],
 "items":[{"questionUid":"question_…","type":0,"origin":0,"rolePairId":0,"participantRoles":[0]}]}
```
**Catálogo — escala (híbrido)**
```json
// antes
{"id":"hard_limit","value":"hard_limit","order":2,"color":"#D32F2F","contrastColor":"#FFFFFF","icon":"fa-solid fa-ban"}
// depois
{"id":1,"value":1,"order":2,"color":"#D32F2F","contrastColor":"#FFFFFF","icon":"fa-solid fa-ban"}
```
`schemaVersion` passa a `"3.0"` e `supersedes` ganha `"2.0"`.

**Resposta**
```json
// v2 (strings)
{"formatVersion":2,"answers":{"question_…":{"questionUid":"question_…","legacyId":"item_x","primaryScale":"enjoy","secondaryScale":"curious","origin":"base","reviewStatus":"prefilled"}}}
// v3 (números)
{"formatVersion":3,"answers":{"question_…":{"questionUid":"question_…","legacyId":"item_x","primaryScale":4,"secondaryScale":3,"origin":0,"reviewStatus":0}}}
```
`reviewStatus` ausente continua sem a propriedade; `primaryScale: 0` (`NotApplicable`) é válido e gravado.

**Rascunho exportado**
```json
{"formatVersion":3,"answers":{"question_…":{"primaryScale":1,"secondaryScale":null,"origin":0}}}
```
v1 e v2 continuam importáveis; o export seguinte sai v3.

**Defaults do perfil**
```json
// antes
{"question_…":{"primaryScale":"enjoy","reviewStatus":"prefilled"}}
// depois
{"question_…":{"primaryScale":4,"reviewStatus":0}}
```

**API — `answersJson` do GET do checklist atual**
| `X-KCM-Answers-Format` | Devolve |
|---|---|
| ausente, vazio ou inválido | v1: mapa plano por id legado, em strings |
| `2` | v2 em strings (como hoje) |
| `3` | v3 numérico |

Link público: v1 ou v2 em strings, sem `origin`/`reviewStatus`; `3` é tratado como `2`. Entrada (PUT): aceita v1, v2 e v3, valida e persiste v3.

## 5. Ordem de execução
B1 → B2 → B5 → B4 → B3 → B6 → F1 → F2 → F3 → F4 → F5 → D1. B5 vem antes de B4/B3 porque validadores e serviço consomem os tipos enum do schema. O catálogo 3.0 é gerado uma vez pelo script para as duas cópias.

| Bloco | Critério de pronto | Comandos |
|---|---|---|
| B1 | Ida/volta, não mapeado e 0 por enum | `dotnet build KinkConsentManager.sln -c Release`; `dotnet test --filter ChecklistEnumWireTests` |
| B2 | Fixtures v1/v2/v3; round-trip v3; bruto preservado | `dotnet test --filter ChecklistAnswersDocument` |
| B5 | Golden e paridade; 2.0 e 3.0 parseiam | `npm.cmd run catalog:uids`; `node scripts/generate-checklist-uids.mjs --check`; `dotnet test` |
| B4 | Entrada v2 e v3; rejeição de inválidos | `dotnet test` |
| B3 | Header ausente/2/3; link público estável | `dotnet test` (API.Tests) |
| B6 | PersistOnRead v3; não regrava não mapeado; backfill idempotente | `dotnet build` + `dotnet test` da solução |
| F1 | Paridade FE×BE com 0 | `npx.cmd tsc -p tsconfig.app.json --noEmit`; `npx.cmd tsc -p tsconfig.spec.json --noEmit`; `npm.cmd run test:ci` |
| F2 | Carrega 3.0 e 2.0 | tsc, `test:ci` |
| F3 | Salvar/carregar v2 e v3; header 3 | idem |
| F4 | Export v3; import v1/v2/v3 e exemplo classic | idem |
| F5 | Specs verdes; i18n inalterado | `prettier --check`; `check:i18n`; `test:ci`; `test:coverage`; `build:prod` |
| D1 | Docs coerentes com o código | revisão |

No fim, suíte completa de backend e frontend, roteiro `docs/CHECK.txt` e Docker.

## 6. Plano de testes
**Enums e wire (BE e FE):** ida/volta de todos os membros; valor 0 aceito em cada enum; número fora do mapa (99, -1, 1.5) e string desconhecida = não mapeado; tipo inesperado (`true`, objeto, array, `null`) = não mapeado; `reviewStatus` ausente = `null` ≠ 0; paridade FE×BE.
**Documento:** v1/v2/v3 geram o mesmo `Answers`; round-trip v3 determinístico; `formatVersion` 4 lança `UnknownFormatVersion`; escala não mapeada preservada com bruto e `HasUnmappedValues`; `ToStringsView` converte 4→`"enjoy"` e 0→`"not_applicable"`; `ToLegacyView` sem uid/origin/reviewStatus; `ToPublicView` sem origin/reviewStatus.
**Entrada:** upsert v2 e v3 aceitos; escala, `reviewStatus` não mapeados e `origin` Custom rejeitados; `reviewStatus` 0 e 1 válidos, 5 rejeitado; `Prefilled` (0) não conta como revisado; defaults do perfil leem strings e números e gravam números.
**Catálogo:** 2.0 e 3.0 geram o mesmo schema; `type` não mapeado falha; escala `id`/`value` 0 carrega; `id !== value` é erro; golden e paridade.
**API:** header ausente→v1, 2→v2, 3→v3; PUT v2/v3 persiste v3; cliente antigo (v2 + header 2) ponta a ponta; link público com header 3 devolve strings.
**PersistOnRead/backfill:** regrava v3 sem alterar `UpdatedAt`; não regrava não mapeado; backfill duas vezes sem efeito na segunda; `DryRun` não grava.
**Frontend:** `parse*` com número, string, null, undefined e 0; `scaleLevelToLegacyKey` para os 6 valores; `i18n.service` resolve `scales.hard_limit` a partir de 1, `participantRoles.rigger` a partir de 8 e `roles.giving_receiving.primary` a partir de 1; `Prefilled` (0) não é tratado como ausente; header 3 na conta e 2 no compartilhado; autosave local v2 carrega e regrava v3; import do `examplejson/kink-consent-checklist-classic-2026-11-23.json` sem perda e export v3 com os mesmos valores; export classic PDF/PNG com cores e rótulos iguais para as 6 escalas; `dynamic-question-item` renderiza `SingleChoice` (0); specs com AAA e `fixture.componentRef.setInput(...)`.

## 7. Riscos residuais e rollback
**Riscos**
- R-1: respostas gravadas referenciam `schemaVersion "2.0"`. O catálogo precisa manter 2.0 e 3.0 resolvíveis (mesmos UIDs) ou mapear 2.0→3.0 de forma transparente. Confirmar em B5 antes de mudar o padrão.
- R-2: PWA em cache envia v2 + header 2 e continua funcionando (B3).
- R-3: 0 tratado como falsy. Testes com 0 em cada bloco e revisão por grep de `if (x.` e `??` sobre enums.
- R-4: comparações com strings esquecidas. Grep antes de B5 e F5; teste por escala.
- R-5: divergência FE×BE. Paridade de mapas e catálogo.
- R-6: valores não mapeados preservados indefinidamente. Aceito (decisão 2); observável só por contagem em log (LGPD).

**Rollback**
- O leitor v1/v2/v3 permanece; valores não mapeados nunca são perdidos.
- `PersistOnRead` é `false` por padrão: desligado, nada é regravado por leitura.
- O upsert grava v3: um build anterior não lê v3 (lança `UnknownFormatVersion`). Por isso backfill e PersistOnRead só são ligados depois de a versão com leitor v3 estar estável em produção. Recomendado publicar B1–B3 com PersistOnRead desligado e só então ligar. Reverter depois de gravar v3 exigiria um job v3→v2, fora deste plano.
- Catálogo: o 2.0 continua parseável; voltar o arquivo estático para 2.0 funciona com o leitor tolerante.
- Header: se o FE enviar 3 a um BE que ainda não o entende, a API cai em v1. O deploy do BE precede o do FE.

## 8. Fora de escopo e dúvidas para o usuário
**Fora de escopo:** editor de itens custom (`Custom` reservado e rejeitado na entrada), renomear `checklist-v1.json`, coluna/migração de banco, remoção de v1/v2, `viewMode`, `language`, `icon`, `order`, cores, `selectedOption*`.

**Dúvidas:**
1. Confirmar D-01, D-02, D-04 e D-06.
2. R-1: manter o catálogo 2.0 carregável por `GetSchema("2.0")` ou o 3.0 substitui o 2.0 e as respostas antigas resolvem pelos mesmos UIDs? Recomendado: manter os dois carregáveis, com o 2.0 como resource embutido.
3. Renomear `ChecklistAnswersFormatType.Current` para `V2`/`V3`? Recomendado: não renomear.
4. Quando e onde rodar o backfill (D-06)? O plano só deixa o alvo v3 pronto.
5. Defaults do perfil: gravar sempre números mesmo sem `formatVersion`? Recomendado: sim, com leitura tolerante.
