# Plano de Implementação — Frontend (Angular 22)

**Tema:** preparar as perguntas fixas para o futuro editor de checklist dinâmico (sem construir o editor).  
**Data:** 09/12/2026 · **Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (D-01 a D-21, G-xx) e `PLANO_IMPLEMENTACAO_BACKEND.md` (BE).  
**Regra:** este documento é só plano. Nenhum código foi alterado.

Caminhos relativos a `frontend/src/app/` salvo indicação.

---

## 1. Princípios

1. **A ordem vem só do catálogo** (`order`), aplicada num único ponto (normalização do schema ao carregar). Nenhum componente ordena por conta própria nem confia na posição do array (D-02).
2. **Os dois IDs juntos (D-10):** cada resposta guarda o ID legível legado e o `uid`; a chave do mapa `answers` continua sendo o ID legível. O `AnswerKeyResolver` (ID legível ↔ `uid`) aceita qualquer um dos dois na leitura; nenhum componente usa `answers[...]` sem passar pelo resolver.
3. **Revisão sem botão novo (D-08):** a pergunta pré-preenchida é só mostrada; o clique em "Próximo" a marca como revisada.
4. **Compatibilidade:** o app continua lendo respostas v1 e v2 e usa o cabeçalho `X-KCM-Answers-Format: 2` ao falar com a API (BE §5.3).
5. **Editor fora de escopo.** Nenhuma tela de edição de perguntas, grupos ou opções.

---

## 2. Modelos e catálogo

### 2.1 `core/models/checklist-schema.model.ts`

- `GroupDefinition`, `ItemDefinition`, `ChoiceOptionDefinition`: acrescentar `uid: string`; `ItemDefinition.order: number` (novo); `origin?: 'base' | 'custom'`; `ItemDefinition.profileEligible?: boolean`.
- Manter `id` (chaves de tradução, `groupId`, rótulos).

### 2.2 `core/models/checklist-answer.model.ts`

- `ItemResponseValue`: acrescentar `id?: string` e `uid?: string` (par da pergunta, D-10), `selectedOptionUid?: string | null` e `selectedOptionUids?: readonly (string | null)[]` (par das opções), `origin?: 'base' | 'custom'` e `reviewStatus?: 'prefilled' | 'reviewed'`.
- Novo tipo `ChecklistAnswersPayload { formatVersion: 2; answers: Record<string, ItemResponseValue> }`.
- Corrigir/centralizar `OTHER_OPTION_VALUE` (`'__other__'`) e alinhar com o BE (G-11).

### 2.3 `core/repositories/static-json-schema.repository.ts`

`validateSchema` passa a **normalizar**: ordenar `groups` por `order`, `items` por `order` (com *fallback* para a posição quando um catálogo antigo não tem `order`), `options` por `order` (já existe `resolveOrderedChoiceOptions`), e validar `uid`/`order` únicos. O resultado é imutável e é o que o estado recebe. O arquivo `assets/schemas/checklist-v1.json` recebe o catálogo `1.1.0` (cópia fiel do BE).

### 2.4 `AnswerKeyResolver` (novo, `core/services/answer-key-resolver.service.ts`)

- `toUid(idOrUid)`, `toLegacyId(uid)`, `itemByKey(key)`, `optionUid(itemUid, idOrUid)`, `optionLegacyId(itemKey, uidOrId)`.
- Alimentado pelo schema carregado; aceita v1 e v2 na leitura e resolve pergunta/opção por ID legível, `id` interno ou `uid`.
- `normalizePair(answer)`: completa o par que faltar e, se `id` e `uid` discordarem, mantém o `uid` e corrige o `id` pelo par congelado do catálogo (R-08).

---

## 3. Estado (`core/services/checklist-state.service.ts`)

| Mudança | Motivo |
|---|---|
| `DEFAULT_SCHEMA_VERSION` deixa de ser `'1.0.0'` fixo: aceitar `1.0.0` (convertido) e `1.1.0` (D-18); `restoreFromEncryptedAutosave` e `hydrateFromPersistence` não rejeitam mais `1.0.0` | G-09, D-18 |
| `normalizeResponse` preserva `id`, `uid`, `selectedOptionUid(s)`, `origin` e `reviewStatus` (hoje descarta campos desconhecidos) | G-09, D-10 |
| `answers` continua chaveado pelo **ID legível**; cada resposta carrega `id` + `uid` (D-10); `importDraft`/`exportDraftSnapshot` gravam e leem o par (D-20) | D-10, D-20 |
| `isItemAnswered`: pergunta com `reviewStatus = 'prefilled'` **não** conta como respondida; novo `isItemFilled` (tem valor, inclusive pré-preenchida) para o **portão** do "Próximo" | D-08 |
| `answeredItemsCount`/`progressPercentage`: contam só respondidas/revisadas | D-08 |
| Novo `markItemsReviewed(itemUids)` e `applyPrefill(answers)` | D-08 |
| `activeCategoryIndex` continua, mas passa a existir também `activeGroupUid` persistido; ao restaurar, o `uid` tem prioridade e o índice é *fallback* | G-10 |
| `filteredGroups`: itera o schema já ordenado; nada a ordenar aqui | D-02 |

Persistência local (`persistCurrentState`) continua sem respostas em claro (comportamento atual). O `PersistedChecklistState` ganha só `activeGroupUid`.

---

## 4. Ordenação na exibição e no fluxo (D-02)

| Componente | Ajuste |
|---|---|
| `checklist-stepper.component.ts/html` | Passos = `groups()` já ordenados; itens do grupo na ordem de `order`; trocar a lógica baseada em índice por `groupUid` onde há persistência |
| `checklist-step-rail.component.ts` | Trilho na ordem do catálogo |
| `classic-kink-sheet`, `full-view-container`, `full-view-category-nav`, `category-accordion` | Usam `filteredGroups` (ordenado); remover qualquer ordenação própria |
| `quick-fill-wizard-modal.component.ts` | Sequência de passos montada a partir do schema ordenado |
| `features/export/services/checklist-flatten.service.ts`, `shared/components/full-grid-preview`, workers (`pdf-*`, `xlsx-export`) | Já ordenam grupos por `order`; passar também a ordenar **itens** por `order` e usar o `AnswerKeyResolver` para ler respostas |
| `shared-checklist-page.component.ts` | `parseAnswersJson` aceita v1 e v2; mostra na ordem do catálogo |

> Regra de código: ordenar **apenas** na normalização do schema (§2.3). Qualquer `sort` por `order` fora disso é dívida a remover.

---

## 5. Pré-preenchimento do perfil e revisão em "Próximo" (D-08)

### 5.1 Origem do pré-preenchimento

O pré-preenchimento é feito **pelo backend** ao iniciar o checklist (BE §6.3): o frontend recebe as respostas com `reviewStatus = 'prefilled'` dentro do `answersJson` (v2), cada uma com o par `id` + `uid` (D-10). É uma **cópia** feita no início: mudar o perfil depois não altera um checklist em andamento (D-14). O modo local/visitante (sem conta) não tem perfil e fica **sem pré-preenchimento** (D-16). Não há chamada extra do FE ao perfil durante o checklist.

### 5.2 Como a pergunta pré-preenchida aparece

- `shared/components/dynamic-question-item/*`: mostra as seleções/textos já preenchidos **sem botão novo**. Marcação visual discreta de "pré-preenchida do perfil" (rótulo curto, ícone, `aria-label`), sem poluir (pedido do dono do produto). O usuário pode editar normalmente.
- Textos novos (pt-BR/en-US/es-ES) em `assets/i18n/pages/checklist/fill/*.json` e checagem por `check-i18n-keys.mjs`.

### 5.3 Regra do "Próximo"

No stepper (um passo = um grupo):

1. **Portão para avançar** (`canAdvanceCurrentStep`): todas as perguntas do grupo têm valor (`isItemFilled`) — **respondidas ou pré-preenchidas**. Hoje o portão exige `isGroupCompleted`; sem esse ajuste, uma pergunta pré-preenchida (que ainda não conta como respondida) travaria o botão. As perguntas Dar/Receber continuam exigindo resposta do usuário, como hoje.
2. **Ao clicar "Próximo"** (`goNextStep`), antes de emitir `activeStepChange`, chamar `checklistState.markItemsReviewed(...)` para as perguntas **do passo atual** que estão `prefilled`. O estado dispara o autosave normal (nuvem), que grava `reviewStatus = 'reviewed'`.
3. **Salto pelo trilho** (`selectStep` com `clamped > currentStep`): `canAdvanceTo` passa a exigir que os grupos anteriores estejam **respondidos e revisados**; ao sair de um passo por esse caminho, aplica a mesma marcação do passo atual. Assim não é possível "pular" a revisão.
4. **Voltar** ("Anterior") não altera o status.
5. **Editar** uma resposta pré-preenchida mantém `prefilled` até o clique em "Próximo" (o valor novo é o que será revisado).
6. **Finalização:** a tela de conclusão e o botão de finalizar só aparecem quando `areAllGroupsCompleted` (todas **respondidas/revisadas**). A barra de progresso não conta as pré-preenchidas ainda não revisadas.
7. **Sem botão extra de revisão** (D-08): nada de "Confirmar", "Revisar" ou *checkbox* por pergunta.

### 5.4 Outros modos: revisão por visibilidade (D-13)

`classic`, `full` e `quick-fill` não têm "Próximo" por grupo. **Decisão (D-13):** nesses modos, a pergunta pré-preenchida vira **"revisada" quando aparece na tela** (fica visível na área visível do navegador). **No stepper**, continua sendo no clique em **"Próximo"** (§5.3).

Implementação sugerida:

1. **Diretiva** `appReviewOnVisible` (nova, `shared/directives/review-on-visible.directive.ts`) aplicada ao elemento de cada pergunta em `classic-kink-sheet`, `full-view-container` e no passo atual do `quick-fill-wizard-modal`. Usa `IntersectionObserver` com limiar mínimo (ex.: 50 % do elemento visível) e só considera com a aba visível (`document.visibilityState === 'visible'`).
2. Ao ficar visível, se a resposta daquela pergunta estiver `prefilled`, chama `checklistState.markItemsReviewed([id])`; o estado dispara o autosave normal. Uma vez `reviewed`, a diretiva não volta a disparar.
3. Perguntas dentro de grupos **recolhidos** (acordeão) ou em abas/páginas não exibidas **não** contam até serem expandidas/exibidas (R-09).
4. **Quick-fill:** cada passo mostra uma pergunta; ao aparecer o passo da pergunta pré-preenchida, ela é marcada como revisada.
5. **Troca de modo:** o status fica salvo na resposta; uma pergunta revisada em classic continua revisada no stepper, e vice-versa.
6. **Sem botão extra** e sem mudar a marca visual discreta de "pré-preenchida" (§5.2): ao virar revisada, a marca some.
7. **Modo local/visitante:** sem pré-preenchimento (D-16), então não há o que revisar.

---

## 6. Área do perfil para respostas estáveis (D-08)

### 6.1 Onde

`features/profile/pages/profile-page/profile-page.component.{ts,html}` ganha uma nova seção **"Respostas padrão do checklist"** (título e textos em i18n), abaixo das seções atuais. Alternativa para evitar um componente gigante (o `.html` já tem ~22 KB): extrair para `features/profile/components/checklist-defaults-panel/` seguindo o padrão dos painéis existentes (`change-login-panel`, `linked-accounts-panel`, com `index.ts`, `.html`, `.scss`, `.spec.ts`).

### 6.2 O que mostra

- Uma pergunta por linha, na **ordem do catálogo**, apenas as `profileEligible` (as **6** de hoje, D-12: as 4 de segurança/saúde em `grp_safety_health`, `item_bondage_materials` e `item_impact_tools`).
- Reaproveita `DynamicQuestionItemComponent` (escolha única, múltipla, "outro" e texto) para não duplicar UI; rótulos/opções vêm de `assets/i18n/questions/*.json` pela `QuestionTranslationsService`.
- Aviso curto de privacidade nas perguntas de saúde (alergias e gatilhos): "não aparece no link público".
- Botão **Salvar** do perfil existente; sem botão novo de revisão; opção de limpar uma resposta padrão.

### 6.3 Integração

- `core/models/user-profile.model.ts`: `UserProfileDto` e `UpsertUserProfileRequest` ganham `checklistDefaults?: Record<string, ProfileChecklistDefault>` (chave = ID legível; cada item com `id` + `uid` e opções com par legível + `uid`, D-10).
- `core/services/profile-api.service.ts` e `user-profile-state.service.ts`: transportar o campo; `features/profile/utils/profile-form-diff.helpers.ts`: incluir a seção no cálculo de "alterado".
- **Nunca** incluir em `SharedProfilePublicDto`, `features/export/utils/profile-export-section.builder.ts`, `shared/components/profile-interests-preview` nem em logs/telemetria.
- Plano Free/Paid: sem limite novo (conjunto fixo).

---

## 7. Compatibilidade

| Item | Tratamento |
|---|---|
| Cliente chamando API | Enviar `X-KCM-Answers-Format: 2` em `checklist-cloud-api.service.ts` e `shared-checklist-api.service.ts`; montar `answersJson` como `{ formatVersion: 2, answers }` em `checklist-cloud-autosave.service.ts` (hoje `JSON.stringify(draft.answers)`) |
| Respostas recebidas | `parseAnswersJson` (autosave e página compartilhada) aceita v1 (mapa plano) e v2; resolve pergunta e opção por ID legível ou `uid` (D-10) |
| Rascunho JSON exportado (`ChecklistDraft`) | Inclui o **ID legível e o `uid` juntos** em cada resposta e opção (D-20), com `formatVersion: 2`; a chave do mapa continua sendo o ID legível. A importação aceita o formato antigo (só legível) e o novo, e completa o par pelo catálogo |
| Autosave local cifrado (`checklist-local-autosave.service.ts`, `storage.service.ts`) | Ler v1 antigo e regravar em v2; sem perda |
| Idiomas | Chaves de tradução continuam sendo os IDs legíveis; `uid` nunca aparece na tela |
| Deploy separado de SPA e API | Ordem: BE com compatibilidade → FE novo → (depois) tornar v2 padrão no BE |
| URLs/rotas | Sem mudança (`/checklist`, `/profile`) |

---

## 8. Testes (Vitest/Jasmine conforme o projeto; arquivos `*.spec.ts` ao lado do código)

| Área | Casos |
|---|---|
| Schema | `static-json-schema.repository.spec.ts`: ordena grupos/itens/opções; falha com `uid`/`order` duplicado; catálogo antigo sem `order` usa posição. `schema-integrity.spec.ts`: `uid` únicos, `order` únicos por pai, prefixo `custom_question_` ausente, paridade i18n; catálogo `1.1.0` com `1.0.0` aceito (D-18) |
| Resolver | `answer-key-resolver.service.spec.ts`: ida e volta uid ↔ id, opções, chave desconhecida; `normalizePair` completa e corrige par divergente |
| Revisão por visibilidade | `review-on-visible.directive.spec.ts` e specs de classic/full/quick-fill: marca revisada só quando visível; grupo recolhido não conta; aba oculta não conta; stepper não usa a diretiva |
| Estado | `checklist-state.service.spec.ts`: preserva `origin`/`reviewStatus`; `prefilled` não conta no progresso; `isItemFilled`; `markItemsReviewed`; restauração com `1.0.0` e `1.1.0`; `activeGroupUid` |
| Stepper | `checklist-stepper.component.spec.ts`: "Próximo" habilitado com pré-preenchidas; marca como revisadas só as do passo atual; salto pelo trilho exige revisão dos anteriores; "Anterior" não muda status; Dar/Receber continua bloqueando; sem botão extra no DOM |
| Pergunta | `dynamic-question-item.component.spec.ts`: marca visual e acessibilidade da pré-preenchida |
| Perfil | `profile-page.component.spec.ts` / painel novo: lista só elegíveis, ordem do catálogo, salvar, limpar; `profile-form-diff.helpers.spec.ts`; `profile-export-section.builder.spec.ts` **não** exporta os defaults |
| Compatibilidade | `checklist-cloud-autosave.service.spec.ts` e `checklist-cloud-api.service.spec.ts`: v1 e v2; cabeçalho enviado; `shared-checklist-page`: v1 e v2, sem `origin`/`reviewStatus` se o BE os omitir (D-21) |
| Rascunho JSON | specs de `json-draft.service.ts`: exporta o par `id` + `uid`; importa antigo e novo (D-20) |
| Exportação | specs de `checklist-flatten.service`, PDF/XLSX: ordem de itens por `order` e leitura via resolver |
| i18n | `npm run check:i18n` para as chaves novas nos 3 idiomas |
| Responsivo | revisar a nova seção do perfil no mobile (ver `docs/bug/AJUSTES_LAYOUT_MOBILE.md`) |

---

## 9. Fora de escopo (futuro, editor)

Tela de edição/clonagem de checklist; arrastar-e-soltar de grupos/perguntas; criação de perguntas `custom_question_*`; seleção de idiomas do checklist personalizado; qualquer tela que altere o catálogo base.
