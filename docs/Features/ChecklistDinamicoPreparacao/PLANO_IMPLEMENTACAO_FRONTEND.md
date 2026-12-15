# Plano de Implementação — Frontend (Angular 22)

> **Histórico:** este registro descreve o cabeçalho `X-KCM-Answers-Format`, removido em 14/12/2026 (a API responde sempre em v3, identificada pelo conteúdo). Veja `docs/Features/EnumeradoresChecklist/PLANO_SIMPLIFICACAO_FORMATO.md`.

**Tema:** catálogo do checklist com UIDs e `languageStringKey`; carregamento por orquestrador com adapters; textos por serviço próprio com providers; ordenação centralizada; revisão de respostas pré-preenchidas.  
**Data:** 09/12/2026 · **Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (D-01 a D-25, G-xx) e `PLANO_IMPLEMENTACAO_BACKEND.md` (BE).  
**Regra:** documento de plano; nenhum código foi alterado.

Caminhos relativos a `frontend/src/app/` salvo indicação.

---

## 1. Princípios

1. **Ordem só do catálogo** (`order`), aplicada num único ponto (normalização do orquestrador). Nenhum componente ordena nem confia na posição do array (D-02).
2. **Identidade por UID, texto por `languageStringKey`.** Dados e lógica usam `groupUid`/`questionUid`/`optionUid`; a tela traduz por `languageStringKey` (D-22). O UID nunca aparece na tela.
3. **Carregar via orquestrador** (D-23): nenhum componente nem serviço de estado conhece de onde o catálogo vem.
4. **Traduzir via `QuestionTextService`** (D-24): componentes de checklist não chamam `TranslateService` para perguntas, opções e grupos.
5. **Revisão sem botão novo (D-08).**
6. **Compatibilidade:** lê respostas v1 e v2; envia `X-KCM-Answers-Format: 2`.
7. **Editor fora de escopo.**

---

## 2. Catálogo: modelos, orquestrador e adapters

### 2.1 Modelos (`core/models/checklist-schema.model.ts`)

| Tipo | Acrescentar |
|---|---|
| `GroupDefinition` | `groupUid`, `languageStringKey`, `origin?` (mantém `id` legado e `order`) |
| `ItemDefinition` | `questionUid`, `groupUid`, `languageStringKey`, **`order`**, `origin?`, `profileEligible?` (mantém `id` legado) |
| `ChoiceOptionDefinition` | `optionUid`, `questionUid`, `languageStringKey` (mantém `id`, `value`, `order`) |

### 2.2 Orquestrador `ChecklistCatalogService` (novo, `core/services/checklist-catalog.service.ts`)

Substitui o acesso direto a `ISchemaRepository`. API:

```ts
load(request: ChecklistCatalogRequest): Observable<ChecklistSchema>
```

```ts
interface ChecklistCatalogRequest {
  version: string;                                  // '2.0'
  source: 'static' | 'api' | 'blob' | 'cdn';        // padrão vindo da configuração do app
  reference?: string;                               // caminho, endpoint ou URL (SAS) conforme a origem
}
```

Responsabilidades do **orquestrador** (iguais para qualquer origem):
1. escolher o adapter pelo `source` entre os registrados em `CHECKLIST_CATALOG_ADAPTERS` (multi-provider);
2. **normalizar e validar** o JSON recebido (`schemaVersion` aceita `1.0.0`, `1.1.0` e `2.0`, padrão e unicidade dos UIDs, `groupUid` do item existente, `languageStringKey` presente);
3. **ordenar** grupos, itens e opções por `order` (com *fallback* à posição em catálogo antigo sem `order`);
4. cache em memória por `version+source` com `shareReplay`, evicção existente do repositório atual e **fallback** para `static` se uma origem remota falhar;
5. devolver o schema **imutável** (`Object.freeze`) ao estado.

### 2.3 Adapters (`core/repositories/catalog-adapters/`)

```ts
interface ChecklistCatalogAdapter {
  readonly kind: ChecklistCatalogRequest['source'];
  supports(request: ChecklistCatalogRequest): boolean;
  fetch(request: ChecklistCatalogRequest): Observable<unknown>;   // JSON bruto, sem validar
}
```

| Adapter | Estado | Observação |
|---|---|---|
| `StaticJsonCatalogAdapter` | **Agora** | Evolução do `StaticJsonSchemaRepository`: lê `assets/schemas/checklist-v1.json` |
| `ApiCatalogAdapter` | Futuro | Endpoint do BE (registro base versionado, D-01) |
| `BlobSasCatalogAdapter` | Futuro | URL com SAS **emitida pela API** (curta), nunca persistida nem logada |
| `CdnCatalogAdapter` | Futuro | URL versionada em CDN; hash de integridade |

Para origens remotas (futuro): *allowlist* de hosts, validação de esquema e versão no orquestrador, timeout, retentativa e *fallback* `static` (R-11). `ISchemaRepository` / `SCHEMA_REPOSITORY_TOKEN` ficam como **fachada de compatibilidade** que delega ao `ChecklistCatalogService` até os consumidores migrarem (CD-16); depois são removidos.

Configuração: `source` padrão e `reference` em `environments/*` (hoje `static`).

### 2.4 `AnswerKeyResolver` (`core/services/answer-key-resolver.service.ts`)
`toQuestionUid(idOrUid)`, `toLegacyId(uid)`, `itemByKey(key)`, `optionUid(questionUid, idOrUid)`, `optionLegacyId(questionUid, uidOrId)`; alimentado pelo schema do orquestrador; aceita v1 (ID legado) e v2 (UID). `normalizePair(answer)` completa o par e, se discordarem, mantém o UID (R-08).

### 2.5 Respostas (`core/models/checklist-answer.model.ts`)
`ItemResponseValue` ganha `questionUid`, `legacyId`, `selectedOptionUid`, `selectedOptionUids` (`readonly (string | null)[]`), `origin?`, `reviewStatus?: 'prefilled' | 'reviewed'`. `answers` passa a ser chaveado por **`questionUid`**. Novo `ChecklistAnswersPayload { formatVersion: 2; answers: Record<string, ItemResponseValue> }`. `OTHER_OPTION_VALUE = '__other__'` centralizado e alinhado ao BE (D-17).

---

## 3. Textos: `QuestionTextService` e providers (D-24)

### 3.1 Serviço (`core/services/question-text.service.ts`, novo)
Evolui o atual `QuestionTranslationsService` (e `question-translations.repository.ts`), que passa a ser a base do provider i18n.

```ts
text(languageStringKey: string, params?: Record<string, unknown>): Signal<string> | Observable<string>
groupTitle(group), groupDescription(group), questionLabel(item), questionHelp(item), optionLabel(option)
   // atalhos que usam o languageStringKey de cada entidade
preload(languageStringKeys: readonly string[]): Observable<void>   // para providers remotos
```

Responsabilidades do orquestrador de textos:
1. escolher o provider pela fonte configurada (e, no futuro, por pergunta/checklist);
2. reagir à troca de idioma (`I18nService`);
3. **cadeia de fallback:** idioma pedido → idioma padrão → a própria `languageStringKey` (visível/avisada só em desenvolvimento);
4. cache e deduplicação de requisições para providers remotos.

### 3.2 Providers (`core/services/question-text-providers/`)

```ts
interface QuestionTextProvider {
  readonly kind: 'i18n' | 'translation-service';
  resolve(languageStringKey: string, language: string, params?): Observable<string | null>;
}
```

| Provider | Estado | Observação |
|---|---|---|
| `I18nQuestionTextProvider` | **Agora** | Usa `@ngx-translate` / arquivos `assets/i18n/questions/**` pela `languageStringKey` (que no `1.1.0` coincide com o ID legado: arquivos de tradução **não mudam**) |
| `TranslationApiQuestionTextProvider` | Futuro | Serviço de tradução (texto de perguntas criadas pelo usuário) |

### 3.3 Regra de código
Nos componentes de checklist (`dynamic-question-item`, stepper, classic, full, quick-fill, export, página compartilhada, painel do perfil) **proibido** `translate.instant/get/stream` para pergunta/opção/grupo: usar `QuestionTextService`. Textos de **interface** (botões, mensagens) continuam no i18n normal. Verificação por regra de lint/teste (§8).

---

## 4. Estado (`core/services/checklist-state.service.ts`)

| Mudança | Motivo |
|---|---|
| Obtém o schema do `ChecklistCatalogService`; remove `DEFAULT_SCHEMA_VERSION` fixo; `restoreFromEncryptedAutosave` e `hydrateFromPersistence` aceitam `1.0.0` e `1.1.0` (convertidos) e `2.0` | G-12, D-18 |
| `normalizeResponse` preserva `questionUid`, `legacyId`, `selectedOptionUid(s)`, `origin`, `reviewStatus` | G-12 |
| `answers` chaveado por `questionUid`; `importDraft`/`exportDraftSnapshot` gravam e leem o par (D-20); drafts antigos convertidos pelo resolver | D-10, D-20 |
| `isItemAnswered`: `prefilled` **não** conta; novo `isItemFilled` (tem valor, inclusive pré-preenchida) para o portão do "Próximo" | D-08 |
| `answeredItemsCount`/`progressPercentage`: só respondidas/revisadas | D-08 |
| Novos `markItemsReviewed(questionUids)` e `applyPrefill(answers)` | D-08 |
| Persistir `activeGroupUid`; o `activeCategoryIndex` vira *fallback* | G-13, R-06 |
| `filteredGroups` itera o schema já ordenado | D-02 |

Persistência local continua sem respostas em claro; `PersistedChecklistState` ganha `activeGroupUid`.

---

## 5. Ordenação na exibição e no fluxo (D-02)

| Componente | Ajuste |
|---|---|
| `checklist-stepper` | Passos = grupos já ordenados; itens por `order`; persistência por `groupUid` |
| `checklist-step-rail` | Ordem do catálogo |
| `classic-kink-sheet`, `full-view-container`, `full-view-category-nav`, `category-accordion` | Usam `filteredGroups`; remover ordenação própria |
| `quick-fill-wizard-modal` | Sequência a partir do schema ordenado |
| `export/services/checklist-flatten.service.ts`, `full-grid-preview`, workers `pdf-*`/`xlsx-export` | Remover `sort` próprio; ler respostas pelo resolver |
| `shared-checklist-page` | `parseAnswersJson` v1/v2; ordem do catálogo |

> Qualquer `sort` por `order` fora do orquestrador é dívida a remover.

---

## 6. Pré-preenchimento e revisão (D-08, D-13)

### 6.1 Origem
O BE pré-preenche ao iniciar o checklist (BE §6.3): o FE recebe respostas `reviewStatus = 'prefilled'` no `answersJson` v2. Cópia no início (D-14). Modo local/visitante: sem pré-preenchimento (D-16). Sem chamada extra ao perfil.

### 6.2 Aparência
`dynamic-question-item` mostra a resposta já preenchida **sem botão novo**, com marca discreta ("pré-preenchida do perfil": rótulo curto, ícone, `aria-label`). Textos de interface em `assets/i18n/pages/checklist/fill/*.json` (pt-BR/en-US/es-ES), verificados por `check-i18n-keys.mjs`.

### 6.3 Stepper ("Próximo")
1. **Portão** (`canAdvanceCurrentStep`): todas as perguntas do grupo com valor (`isItemFilled`); Dar/Receber continuam exigindo resposta.
2. **"Próximo"** (`goNextStep`): antes de emitir `activeStepChange`, chama `markItemsReviewed(...)` nas `prefilled` do passo atual; o autosave grava `reviewed`.
3. **Salto pelo trilho** exige grupos anteriores respondidos **e** revisados e aplica a mesma marcação ao sair do passo.
4. "Anterior" não altera status; editar mantém `prefilled` até "Próximo".
5. Conclusão só com todos os grupos respondidos/revisados; progresso não conta `prefilled`.
6. Sem botão extra de revisão.

### 6.4 Outros modos (revisão por visibilidade)
Diretiva `appReviewOnVisible` (`shared/directives/review-on-visible.directive.ts`) em `classic-kink-sheet`, `full-view-container` e no passo atual do `quick-fill-wizard-modal`: `IntersectionObserver` (≥ 50 %), só com `document.visibilityState === 'visible'`; ao ficar visível e `prefilled`, chama `markItemsReviewed([questionUid])`; dispara uma vez; grupos recolhidos ou páginas não exibidas **não** contam (R-09). O status é compartilhado entre modos. A marca visual some ao virar revisada.

---

## 7. Perfil: "Respostas padrão do checklist" (D-08, D-12)

- `features/profile/pages/profile-page/*` ganha a seção (ou painel extraído `features/profile/components/checklist-defaults-panel/`, no padrão de `change-login-panel`).
- Uma pergunta por linha, na ordem do catálogo (vindo do orquestrador), só as `profileEligible` (as 6); reaproveita `DynamicQuestionItemComponent`; textos via `QuestionTextService`.
- Aviso de privacidade nas de saúde ("não aparece no link público"); botão **Salvar** existente; opção de limpar.
- `user-profile.model.ts`, `profile-api.service.ts`, `user-profile-state.service.ts`, `profile-form-diff.helpers.ts`: transportar `checklistDefaults` (chave `questionUid`; `optionUid`).
- **Nunca** em `SharedProfilePublicDto`, `profile-export-section.builder.ts`, `profile-interests-preview` nem logs/telemetria.

---

## 8. Compatibilidade

| Item | Tratamento |
|---|---|
| API | Enviar `X-KCM-Answers-Format: 2` em `checklist-cloud-api.service.ts` e `shared-checklist-api.service.ts`; montar `{ formatVersion: 2, answers }` em `checklist-cloud-autosave.service.ts` |
| Respostas recebidas | `parseAnswersJson` aceita v1 (chave legada) e v2 (chave UID) e resolve por UID ou ID legado |
| Rascunho JSON (`ChecklistDraft`) | Exporta `questionUid` + `legacyId` e `optionUid` + ID legado, `formatVersion: 2`; importa antigo e novo (D-20) |

### 8.1 Forma do rascunho JSON (CD-47, entregue)

O mapa `answers` continua chaveado pelo **ID legado**, para que versões anteriores do app leiam o arquivo. Os campos de resposta só aparecem quando existem; chave que o catálogo não resolve é exportada só com os dados legados (UID nunca é inventado).

```json
{
  "formatVersion": 2,
  "schemaVersion": "2.0",
  "exportedAt": "2026-12-13T10:00:00.000Z",
  "language": "pt-BR",
  "answers": {
    "item_aftercare_preferences": {
      "questionUid": "question_...",
      "legacyId": "item_aftercare_preferences",
      "selectedOptions": ["opt_ac_cuddling", "__other__"],
      "selectedOptionUids": ["option_...", null],
      "otherText": "..."
    }
  }
}
```

- `selectedOptionUids` fica alinhado por índice a `selectedOptions`; `null` marca opção sem UID (por exemplo, `__other__`).
- **Importação:** aceita o formato antigo (sem `formatVersion`, `schemaVersion` `1.x`) e o novo (`formatVersion: 2`, `2.x`). A regra de major virou lista de suportados (`1` e `2`); `formatVersion` desconhecido também é rejeitado. `draft-import.processor.ts` (worker) só sanitiza e preserva os campos de UID; a resolução (`AnswerKeyResolver.normalizePair`, o UID prevalece) acontece no `ChecklistStateService.importDraft`, na thread principal, e grava o estado interno chaveado pelo ID legado.
- **Exportação:** `JsonDraftService.exportDraft` completa os UIDs pelo `AnswerKeyResolver`. `exportDraftSnapshot` (autosaves) segue chaveado pelo ID legado.
| Autosave local cifrado | Lê v1 e regrava v2 |
| Idiomas | `languageStringKey` = chave de tradução; UID nunca na tela |
| Deploy separado SPA/API | BE com compatibilidade → FE novo → (depois) v2 padrão |
| Rotas | Sem mudança |

---

## 9. Testes (Jest/Vitest conforme o projeto; `*.spec.ts` ao lado do código)

| Área | Casos |
|---|---|
| Orquestrador | `checklist-catalog.service.spec.ts`: escolhe adapter por `source`; adapter *fake* alternativo; ordena e valida; UID/`order` duplicado falha; catálogo antigo sem `order` usa posição; cache; *fallback* para `static`; origem desconhecida |
| Adapters | `static-json-catalog.adapter.spec.ts` (e *stubs* dos futuros no contrato `ChecklistCatalogAdapter`) |
| Integridade | `schema-integrity.spec.ts`: UIDs únicos, GUID válido e prefixo coerente com o tipo, `groupUid` válido, `order` único por pai, `origin = base`, `languageStringKey` existente nos 3 idiomas (cruza catálogo × i18n), `1.0.0` aceito |
| Textos | `question-text.service.spec.ts`: provider i18n; provider *fake*; troca de idioma; cadeia de fallback; atalhos por entidade. Teste/lint que falha se componente de checklist usar `TranslateService` para perguntas |
| Resolver | ida e volta UID ↔ ID legado, opções, chave desconhecida, `normalizePair` |
| Revisão por visibilidade | `review-on-visible.directive.spec.ts` e specs classic/full/quick-fill: só visível; recolhido não conta; aba oculta não conta; stepper não usa a diretiva |
| Estado | preserva `origin`/`reviewStatus`/UIDs; `prefilled` fora do progresso; `isItemFilled`; `markItemsReviewed`; restauração `1.0.0`/`1.1.0`; `activeGroupUid` |
| Stepper | "Próximo" habilitado com pré-preenchidas; marca só as do passo atual; trilho exige revisão; "Anterior" não muda; Dar/Receber bloqueia; sem botão extra |
| Pergunta | marca visual e acessibilidade |
| Perfil | só elegíveis, ordem do catálogo, salvar, limpar; diff; exportação do perfil **não** inclui defaults |
| Compatibilidade | autosave e API v1/v2, cabeçalho; página compartilhada v1/v2 sem `origin`/`reviewStatus` |
| Rascunho | exporta e importa o par de IDs |
| Exportação | ordem de itens por `order`; leitura via resolver |
| i18n | `npm run check:i18n` |
| Responsivo | seção do perfil no mobile (`docs/bug/AJUSTES_LAYOUT_MOBILE.md`) |

## 10. Fora de escopo (futuro)
Tela de edição/clonagem; arrastar-e-soltar; criação de grupos, perguntas e opções pelo usuário (`origin = custom`); adapters `api`/`blob`/`cdn` e provider de tradução remoto (só a interface e o ponto de registro entram agora); idiomas do checklist personalizado.
