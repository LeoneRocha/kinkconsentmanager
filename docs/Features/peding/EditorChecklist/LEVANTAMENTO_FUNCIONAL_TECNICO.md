# Levantamento Funcional e Técnico — Editor de Checklist Dinâmico e Painel Administrativo (`/manager`)

**Projeto:** KinkConsentManager · **Feature:** `EditorChecklist`  
**Data:** 16/12/2026 · **Versão do Documento:** 2.0 (revisado com contratos reais e exemplos de código)  
**Base prévia concluída:** [`ChecklistDinamicoPreparacao`](../Feito/ChecklistDinamicoPreparacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [`ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL`](../CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md)

**Documentos irmãos (mesma pasta):**
- `PLANO_IMPLEMENTACAO_BACKEND.md` — detalhamento técnico .NET 10, EF Core 9, FluentValidation, CQRS (`ICommand`/`IQuery`) e APIs
- `PLANO_IMPLEMENTACAO_FRONTEND.md` — detalhamento técnico Angular 22, `/manager`, Editor Drag & Drop, i18n e Mobile/PWA
- `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` — matriz de ondas (`EC-W0` a `EC-W8`), grafo de dependências multiagente e progresso (`EC-01` a `EC-58`)
- `etapas/ETAPA_01_...` a `etapas/ETAPA_08_...` — cadernos modulares autocontidos para execução por múltiplos agentes

---

## 1. Visão Geral e Rastreabilidade com o Pedido de Negócio

Hoje, o catálogo oficial do **KinkConsentManager** está armazenado em JSON estático (`frontend/src/assets/schemas/checklist-v1.json` e cópia embutida no backend, versão `3.0`), com traduções estáticas em `frontend/src/assets/i18n/questions/`. Toda a preparação estrutural (`groupUid`, `questionUid`, `optionUid`, `languageStringKey`, `origin`, enumeradores numéricos congelados, `ChecklistCatalogService`, `QuestionTextService` e `ChecklistSchemaCatalog`) já está entregue no código ativo.

Esta feature evolui a plataforma para **modelos dinâmicos no banco de dados**, **painel administrativo (`/manager`)** e **editor visual responsivo para usuários logados**, atendendo ponto a ponto às regras de negócio solicitadas:

| Requisito de Negócio | Especificação Técnica Adotada | Onde é Garantido |
|---|---|---|
| Checklist atual em JSON passa a viver no banco em modo leitura; somente `Admin` altera o base | Tabela `kink_consent.ChecklistTemplates`; seed inicial a partir de `checklist-v1.json` (`3.0`); escrita oficial bloqueada pela política `AdminOnly` | `ChecklistTemplate`, `ChecklistTemplateSeeder`, `AdminChecklistTemplatesController` |
| Rota `/manager` acessível somente por `Admin` listando modelos base/template | Rota Angular `/manager` protegida por `authGuard` + `adminGuard`; listagem moderna com KPIs, filtros e fila de aprovação | `features/manager/`, `adminGuard`, `AdminOnly` |
| Tipos do checklist: `base/template`, `user` (somente criador acessa), `específico` (ex.: Shibari), `sugerido` (precisa aprovação) | Enum numérico base 0 `ChecklistTemplateType`: `BaseTemplate = 0`, `UserCustom = 1`, `PracticeTemplate = 2`, `UserSuggested = 3` + `ChecklistTemplateStatus` | `ChecklistTemplateType`, `ChecklistTemplateStatus`, filtros por `OwnerUserKinkId` |
| Categoria do checklist (base = `general` todas práticas; específico = prática) | Enum numérico base 0 `ChecklistCategoryType`: `General = 0`, `ShibariRopePlay = 1`, `ImpactPlay = 2`, ... | `ChecklistCategoryType` |
| Somente usuários logados acessam o Editor de Checklist no painel do usuário | Rota `/checklist/editor` com `authGuard` + `termsAcceptanceGuard`; visitantes são direcionados a `/signin` | `checklist-editor.routes.ts`, `[Authorize]` |
| Editor limpo/clean com tools ao lado para arrastar/soltar ou escolher tipo de pergunta, categoria e grupo | Layout 2 colunas no desktop (`EditorToolboxComponent` + canvas) e bottom sheet no mobile usando `@angular/cdk/drag-drop` + botões acessíveis | `features/checklist-editor/` |
| Manter estrutura exata do `checklist-v1.json` e seus enumeradores | `SchemaJson` preserva `schemaVersion: "3.0"`, `participantRoles`, `scales`, `groups`, `items`, `options` e enums `0..N` congelados | `UpsertChecklistTemplateRequestValidator`, `ChecklistSchema` |
| Cores das escalas herdadas do base/template com botão/ícone de cor para alterar | `EditorScalesBarComponent` herda as 6 cores do modelo; botão `fa-palette` altera `color` (#RRGGBB) e calcula `contrastColor` WCAG automaticamente | `scale-color-contrast.ts`, `EditorScalesBarComponent` |
| `legacyId` gerado minificado a partir do título; em templates clonados, os `legacyId`s herdados continuam e usuário pode remover/adicionar perguntas | `LegacyIdGenerator` (BE + FE) gera `grp_*`/`item_*`/`opt_*` para itens novos; itens clonados mantêm `groupUid`/`questionUid`/`optionUid` e `id` originais | `legacy-id-generator.ts`, `LegacyIdGenerator.cs`, `CloneForUserAsync` |
| Usuário também pode criar do zero | Fluxo `/checklist/editor/new` inicia com 6 escalas padrão e 1º grupo vazio | `ChecklistEditorStateService.initBlank()` |
| Perguntas e opções não podem passar de **100 caracteres** (FE via JSON centralizado de regras de UI, BE via FluentValidation) | `frontend/src/assets/config/ui-validation-rules.json` (`CHECKLIST_EDITOR_VALIDATION_RULES`, `maxQuestionTextLength: 100`, `maxOptionTextLength: 100`) e `UpsertChecklistTemplateRequestValidator` com `ChecklistEditorOptions` | `ui-validation-rules.json`, `ui-validation-rules.config.ts`, `UpsertChecklistTemplateRequestValidator` |
| Compatível com mobile Android e iPhone de várias resoluções e modo aplicativo (PWA) | Breakpoints `320px`/`360px`/`390px`/`430px`/`768px`/`1024px+`, `100dvh`, `env(safe-area-inset-*)`, alvos `44x44px`, `cdkDragStartDelay` | SCSS responsivo + PWA standalone |
| Somente logados criam; `Free` = 1 checklist personalizado; `Paid` = 3 fixo por enquanto, validado via FluentValidation | `ChecklistTemplatePlanLimitValidator` (`FreePlanMaxCustomChecklists = 1`, `PaidPlanMaxCustomChecklists = 3`) + `ChecklistTemplatePlanLimitService` | `ChecklistTemplatePlanLimitValidator.cs` |

---

## 2. Decisões Arquiteturais e de Negócio (`EC-D01` a `EC-D25`)

| ID | Decisão | Escopo |
|---|---|---|
| **EC-D01** | **Catálogo base em banco (`ChecklistTemplates`) + seed automático de `checklist-v1.json` (`3.0`).** O JSON embutido segue como seed idempotente e fallback offline/emergencial no `ChecklistCatalogService` e `ChecklistSchemaCatalog`. | BE + FE |
| **EC-D02** | **Modelos oficiais somente leitura para usuários comuns.** `BaseTemplate` e `PracticeTemplate` exigem `AccountKind.Admin` para criação, edição, publicação ou arquivamento. | BE + FE |
| **EC-D03** | **Rota `/manager` exclusiva para `Admin`.** Protegida por `authGuard` + `adminGuard` no frontend e política `AdminOnly` (`account_kind = "1"`) no backend. | BE + FE |
| **EC-D04** | **Novos enumeradores numéricos congelados (base 0, paridade C# e TS):** `ChecklistTemplateType`, `ChecklistTemplateStatus`, `ChecklistCategoryType`. Regra do `0` obrigatória (`value !== null && value !== undefined` em TS; `HasValue`/comparação explícita em C#). | BE + FE |
| **EC-D05** | **Privacidade estrita em `UserCustom`.** Registros `UserCustom` só são listados, lidos, editados ou removidos quando `OwnerUserKinkId == userId`. | BE |
| **EC-D06** | **Fluxo `UserSuggested` -> modelo oficial.** Usuário envia cópia/submissão como `UserSuggested` (`PendingApproval`); no `/manager`, o Admin aprova (promovendo a `PracticeTemplate` ou `BaseTemplate` `Published`) ou rejeita com `ReviewNotes`. | BE + FE |
| **EC-D07** | **Contrato JSON `3.0` imutável.** `SchemaJson` segue 100% a estrutura de `checklist-v1.json` (`schemaVersion`, `supersedes`, `participantRoles`, `scales`, `groups`, `items`, `options`) e todos os enums existentes (`0..N`). | BE + FE |
| **EC-D08** | **Traduções de templates dinâmicos em `TranslationsJson`.** Alinhado com `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md`: `{ defaultLanguage, supportedLanguages, translations: { [lang]: { title, description, groups, items, options } } }`. Quando o idioma da UI não existir no template personalizado, exibir conteúdo no `defaultLanguage` com banner informativo + botão rápido para trocar idioma (Opção B), nunca exibindo chave técnica crua. | BE + FE |
| **EC-D09** | **UIDs e `legacyId` minificado:** itens clonados preservam `groupUid`/`questionUid`/`optionUid`, `id` (`legacyId`) e `origin = Base (0)`. Itens novos (em clone ou do zero) geram UID v4 (`group_<uuid>`, `question_<uuid>`, `option_<uuid>`), `legacyId` minificado (`grp_`, `item_`, `opt_`) e `origin = Custom (1)` (ou `Base (0)` quando criado por `Admin` em modelo oficial). | BE + FE |
| **EC-D10** | **Limite de 100 caracteres centralizado em JSON dedicado de validação de UI (fora do `environment.ts`):** `MaxQuestionTextLength = 100`, `MaxOptionTextLength = 100`, `MaxGroupTitleLength = 100`, `MaxTemplateTitleLength = 100` vivem no backend em `ChecklistEditorOptions` (FluentValidation) e no frontend no arquivo único `frontend/src/assets/config/ui-validation-rules.json`, exposto por `UI_VALIDATION_RULES` / `CHECKLIST_EDITOR_VALIDATION_RULES`. Isso mantém `environment.ts` / `environment.prod.ts` restrito a configurações de infraestrutura/deploy sem duplicação de regras de negócio. | BE + FE |
| **EC-D11** | **Cores das escalas:** herdam as 6 cores do template/base (`#546E7A`, `#D32F2F`, `#F57C00`, `#FBC02D`, `#388E3C`, `#7B1FA2`), editáveis por botão/ícone de cor (`#RRGGBB`) com cálculo automático de `contrastColor` WCAG (`#FFFFFF` ou `#111827`) e botão "Restaurar padrão". | FE + BE |
| **EC-D12** | **Exclusividade de usuários logados no Editor:** visitantes não acessam `/checklist/editor`, não criam e não editam templates; na UI são convidados a fazer login (`/signin`). | FE + BE |
| **EC-D13** | **Cotas por plano via FluentValidation:** `PlanTier.Free` = **1** `UserCustom` ativo; `PlanTier.Paid` = **3** `UserCustom` ativos fixos (configuráveis em `ChecklistEditorOptions` para evolução futura de planos). Validado via `ChecklistTemplatePlanLimitValidator`. | BE + FE |
| **EC-D14** | **Vínculo opcional nas respostas (`UserKinkCheclist.ChecklistTemplateId`):** checklists respondidos apontam opcionalmente para o `ChecklistTemplate` usado (`null` = catálogo base `3.0`), garantindo que edição/arquivamento futuro não quebre respostas históricas. | BE + FE |
| **EC-D15** | **Mobile-First e Modo Aplicativo (Android/iPhone/PWA):** zero scroll horizontal de `320px` a `1440px+`, `safe-area-inset-*`, alvos `>= 44x44px`, `cdkDragHandle` + `cdkDragStartDelay` + botões `↑`/`↓`. | FE |
| **EC-D16** | **Governança LGPD (`R-GOV-ACCOUNT-DELETION`):** exclusão definitiva de conta apaga todos `UserCustom` e sugestões não aprovadas do usuário, desvincula (`null`) modelos oficiais já publicados, e limpa estado/rascunhos locais no `DeleteAccountPanelComponent`. | BE + FE |
| **EC-D17** | **Claims `account_kind` e `plan_tier` no JWT e `UserKinkDto`:** habilita UI `/manager` e exibição de cota (`Free=1`/`Paid=3`) sem expor PII. | BE + FE |
| **EC-D18** | **Regra do `0` e validação de `AUTH_REQUIRED_ROUTE_URLS`:** incluir `/manager` e `/checklist/editor` em `AUTH_REQUIRED_ROUTE_URLS` para redirecionar automaticamente ao expirar sessão/logout. | FE |
| **EC-D19** | **Padrão 4+1, `OnPush`, i18n 3 idiomas (`pt-BR`/`en-US`/`es-ES`) e testes Jest/NUnit.** | BE + FE |
| **EC-D20** | **Proteção de concorrência otimista (`Version`)** em `ChecklistTemplate` para evitar sobrescrita silenciosa entre abas ou edições simultâneas. | BE + FE |
| **EC-D21** | **Ordem dos grupos por tipo de resposta.** Todo grupo grava `orderGroup` (0 escolha e texto, 1 escala), que ordena antes do `order` (§5.1.1). | BE + FE |
| **EC-D22** | **Ícones por grupo e por pergunta.** `icons` do grupo é o padrão; a pergunta pode ter o seu. Só nomes da lista aceita (§5.1.1). | BE + FE |
| **EC-D23** | **Pendente de decisão do PO: mudança que invalida respostas antigas.** Trocar o tipo da pergunta, tirar todas as opções, desligar `allowOtherOption` ou reduzir `maxLength` pode fazer a API recusar respostas já salvas ([ARCHITECTURE.md, Inclusão e remoção de perguntas](../../../ARCHITECTURE.md#inclusão-e-remoção-de-perguntas)). **Opções:** (1) bloquear a mudança quando já houver respostas; (2) criar pergunta nova com UID novo e aposentar a antiga; (3) converter as respostas; (4) avisar e descartar. **Sugestão (não decidida):** opção 2 para troca de tipo e opção 4, com confirmação, nas demais. | BE + FE |
| **EC-D24** | **Pendente de decisão do PO: remoção e ids aposentados.** Hoje, no catálogo base, os ids removidos entram em `RETIRED_IDS` de `frontend/scripts/generate-checklist-uids.mjs` e o UID nunca é reutilizado. O editor grava em tempo de execução e não passa por esse script (ver EC-D01 e EC-D09). Decidir onde guardar os ids aposentados e como impedir remoção por engano e reuso. Um id de opção não pode ser reaproveitado em outra pergunta, porque a resposta antiga seria recusada em vez de descartada. **Sugestão (não decidida):** exclusão lógica no banco, com confirmação informando que as respostas serão perdidas. | BE + FE |
| **EC-D25** | **Pendente de decisão do PO: validação de `UserCustom` e `TemplateCustom`.** `ChecklistCatalogLookup.ExistsInAnyEdition` percorre todas as edições de `ChecklistVersionType`, mas `UserCustom` (2) e `TemplateCustom` (3) são reservadas e não têm catálogo registrado: `ChecklistSchemaCatalog.TryResolveItem` devolve falso para elas. Assim, a resposta nesses checklists é descartada como desconhecida, ou recusada se a pergunta existir em outra edição. Decidir qual catálogo valida essas respostas (por exemplo, o `SchemaJson` do próprio modelo, EC-D07) e se a regra de outra edição vale para elas. **Sugestão (não decidida):** validar contra o `SchemaJson` do próprio modelo. | BE |

---

## 3. Matriz de Permissões e Fluxo de Estados

| Funcionalidade / Recurso | Visitante | Logado `Free` | Logado `Paid` | `Admin` (`AccountKind = 1`) |
|---|---|---|---|---|
| Preencher checklist padrão local / exportar | ✅ | ✅ | ✅ | ✅ |
| Listar modelos oficiais publicados (`BaseTemplate`, `PracticeTemplate`) | ❌ | ✅ (leitura) | ✅ (leitura) | ✅ |
| Acessar Editor `/checklist/editor` e listar `UserCustom` próprios | ❌ (vai para `/signin`) | ✅ | ✅ | ✅ |
| Criar `UserCustom` (do zero ou clonando modelo) | ❌ | Até **1** ativo | Até **3** ativos | ✅ (modelos oficiais sem cota de usuário) |
| Editar / Excluir próprio `UserCustom` | ❌ | ✅ (somente dono) | ✅ (somente dono) | ✅ (somente dono; não vê `UserCustom` alheios) |
| Sugerir modelo (`UserSuggested`) | ❌ | ✅ | ✅ | ✅ |
| Acessar `/manager`, editar `BaseTemplate`/`PracticeTemplate` e aprovar/rejeitar sugestões | ❌ (vai para `/signin`) | ❌ (403 / vai para `/dashboard`) | ❌ (403 / vai para `/dashboard`) | ✅ |

```mermaid
stateDiagram-v2
    [*] --> Draft: Admin cria oficial / Usuário cria UserCustom
    Draft --> Published: Admin publica / Usuário ativa uso
    Published --> Archived: Admin arquiva modelo oficial
    Draft --> PendingApproval: Usuário envia sugestão (UserSuggested)
    PendingApproval --> Approved: Admin aprova (promove para PracticeTemplate ou BaseTemplate Published)
    PendingApproval --> Rejected: Admin rejeita (ReviewNotes obrigatório)
```

---

## 4. Wireframes Conceituais (Desktop vs. Mobile Android/iPhone)

### 4.1 Painel Administrativo `/manager`
```text
Desktop (>= 1024px):
+-----------------------------------------------------------------------+
| Painel Administrativo (/manager)             [+ Novo Modelo Oficial]  |
| [ Publicados: 4 ]   [ Rascunhos: 1 ]   [ Sugestões Pendentes: 2 ]     |
+-----------------------------------------------------------------------+
| [ Modelos Oficiais ]  [ Fila de Sugestões (2) ]                       |
| Filtro Tipo [Todos v]  Categoria [Todas v]  Status [Todos v] [Buscar] |
+-----------------------------------------------------------------------+
| +-------------------+ +-------------------+ +-------------------+     |
| | BaseTemplate      | | PracticeTemplate  | | PracticeTemplate  |     |
| | [Geral] [Public.] | | [Shibari] [Publ.] | | [Impact] [Rasc.]  |     |
| | 9 grp · 52 perg.  | | 3 grp · 18 perg.  | | 2 grp · 12 perg.  |     |
| | [Editar] [Arquiv] | | [Editar] [Arquiv] | | [Editar] [Public] |     |
| +-------------------+ +-------------------+ +-------------------+     |
+-----------------------------------------------------------------------+
```

### 4.2 Editor de Checklist (`/checklist/editor/:publicId`)
```text
Desktop (>= 1024px):
+------------------------------------+----------------------------------+
| <- Voltar | Título [____________]  | Cota: 1/1 (Free) [Salvar] [Sug.] |
| Categoria [Shibari v] Idioma [pt-BR]                                  |
+------------------------------------+----------------------------------+
| Escalas: [0 Cinza 🎨] [1 Verm 🎨] [2 Lar 🎨] [3 Amar 🎨] [4 Verd 🎨]  |
+------------------------+----------------------------------------------+
| TOOLBOX (Arraste/Clique| CANVAS DO CHECKLIST (cdkDropList)            |
|                        |                                              |
| [+ Novo Grupo]         | :: Grupo 1: Segurança com Cordas   [↑][↓][x] |
|                        |   +----------------------------------------+ |
| Perguntas (Arrastar):  |   | :: [Escala 0..5] Verificação de nervos | |
| [:: Escala 0..5]       |   |    (32/100) [DualRole] [Papéis] [x]    | |
| [:: Escolha Única]     |   +----------------------------------------+ |
| [:: Múltipla Escolha]  |   | :: [Escolha Única] Tipo de corda?      | |
| [:: Texto Curto]       |   |    Opção 1: Juta (14/100)        [x]   | |
|                        |   |    Opção 2: Algodão (17/100)     [x]   | |
+------------------------+---+------------------------------------------+

Mobile Android/iPhone (360px - 430px / PWA):
+----------------------------------+
| <- Título [___________] [Salvar] |
| Cat:[Shibari v]  [Cores Escala🎨]|
+----------------------------------+
| :: Grupo 1: Segurança   [↑][↓][x]|
| +------------------------------+ |
| | :: [Escala] Nervos   (22/100)| |
| | [↑][↓] [Config] [Excluir]    | |
| +------------------------------+ |
| ...                              |
+----------------------------------+
| [+ Adicionar Grupo/Pergunta]     | <- Barra fixa + safe-area-inset-bottom
+----------------------------------+
```

---

## 5. Contratos JSON Completos (Compatíveis com `checklist-v1.json` 3.0)

### 5.1 `SchemaJson` de um Checklist Clonado e Editado pelo Usuário
Observe que a **primeira pergunta** foi herdada do template (`origin: 0`, mantendo `questionUid` e `id` legado `item_safeword_system`), enquanto a **segunda pergunta** foi criada pelo usuário no editor (`origin: 1`, novo `question_<uuid>` e `legacyId` minificado `item_verificacao_de_circulacao_e_nervos`), e uma escala teve sua cor alterada:

```json
{
  "schemaVersion": "3.0",
  "supersedes": ["1.0.0", "1.1.0", "2.0"],
  "participantRoles": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  "scales": [
    { "id": 0, "value": 0, "order": 1, "color": "#546E7A", "contrastColor": "#FFFFFF", "icon": "fa-solid fa-circle-minus" },
    { "id": 1, "value": 1, "order": 2, "color": "#B71C1C", "contrastColor": "#FFFFFF", "icon": "fa-solid fa-ban" },
    { "id": 2, "value": 2, "order": 3, "color": "#F57C00", "contrastColor": "#111827", "icon": "fa-solid fa-triangle-exclamation" },
    { "id": 3, "value": 3, "order": 4, "color": "#FBC02D", "contrastColor": "#111827", "icon": "fa-solid fa-circle-question" },
    { "id": 4, "value": 4, "order": 5, "color": "#388E3C", "contrastColor": "#FFFFFF", "icon": "fa-solid fa-circle-check" },
    { "id": 5, "value": 5, "order": 6, "color": "#7B1FA2", "contrastColor": "#FFFFFF", "icon": "fa-solid fa-heart" }
  ],
  "groups": [
    {
      "groupUid": "group_ccdf7e63-ec58-442f-be8c-f162b3248dc3",
      "id": "grp_safety_health",
      "order": 1,
      "orderGroup": 0,
      "icons": null,
      "defaultDualRole": false,
      "rolePairId": 0,
      "participantRoles": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      "languageStringKey": "grp_safety_health",
      "origin": 0,
      "items": [
        {
          "questionUid": "question_591cbd02-c955-4f49-a254-2b417284c1e3",
          "groupUid": "group_ccdf7e63-ec58-442f-be8c-f162b3248dc3",
          "id": "item_safeword_system",
          "groupId": "grp_safety_health",
          "participantRoles": [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
          "type": 0,
          "allowOtherOption": true,
          "maxLength": 120,
          "languageStringKey": "item_safeword_system",
          "order": 1,
          "origin": 0,
          "profileEligible": true,
          "options": [
            {
              "optionUid": "option_43807552-784b-4899-87bc-8ef0526694f6",
              "questionUid": "question_591cbd02-c955-4f49-a254-2b417284c1e3",
              "id": "opt_sw_traffic_light",
              "value": "opt_sw_traffic_light",
              "order": 1,
              "languageStringKey": "opt_sw_traffic_light"
            }
          ]
        },
        {
          "questionUid": "question_8a41c2e0-1f90-4a12-9b12-90c8e4d12345",
          "groupUid": "group_ccdf7e63-ec58-442f-be8c-f162b3248dc3",
          "id": "item_verificacao_de_circulacao_e_nervos",
          "groupId": "grp_safety_health",
          "participantRoles": [8, 9, 0, 1],
          "type": 3,
          "dualRole": true,
          "rolePairId": 1,
          "languageStringKey": "item_verificacao_de_circulacao_e_nervos",
          "order": 2,
          "origin": 1,
          "profileEligible": false
        }
      ]
    }
  ]
}
```

### 5.1.1 `orderGroup` e `icons` (catálogo `3.1`, já entregues na Mínima e na Completa)

Definição do PO em `2026-12-24`. O editor grava os dois campos no mesmo formato do catálogo base; descrição do que já funciona em [ARCHITECTURE.md §5.8](../../../ARCHITECTURE.md) e no [Preenchimento Rápido](../../PreenchimentoRapidoDarReceber/README.md).

```json
{
  "id": "grp_impact_play",
  "orderGroup": 1,
  "icons": { "primary": "give", "secondary": "receive" },
  "items": [
    { "id": "item_flogger", "type": 3 },
    { "id": "item_leash_walk", "type": 3, "icons": { "primary": "leash", "secondary": "collar-leash" } }
  ]
}
```

| Campo | Onde | Valores | Regra |
| --- | --- | --- | --- |
| `orderGroup` | Grupo, obrigatório | 0 escolha e texto, 1 escala | Calculado pelo tipo das perguntas (com alguma escala é 1). Grupos 0 aparecem antes dos 1; dentro de cada valor, no `UserCustom`, vale o `order` |
| `icons` | Grupo, obrigatório | Objeto ou `null` | Ícone padrão das perguntas do grupo. Escala com dois papéis exige `primary` e `secondary`; com um papel, `primary`. Escolha e texto podem usar `null` |
| `icons` | Pergunta, opcional | Objeto | Ícone próprio da pergunta. Só é gravado quando difere do grupo; para usar o do grupo, o campo é omitido, nunca `null` |

- **Qual ícone aparece, por papel:** o da pergunta; se ela não definir, o do grupo; se nenhum definir, o do par de papéis (`rolePairId`), só na escala.
- **Pergunta que troca o `rolePairId` do grupo:** não herda o ícone do grupo; usa o seu próprio ou o do novo par.
- **Pergunta sem dois papéis em grupo com dois ícones:** não herda, porque cada ícone representa um papel. Usa o seu ou, na escala, o genérico (`self`).
- **Nomes aceitos:** os do catálogo de ícones abaixo. A pessoa escolhe de uma lista; não há envio de arquivo nem URL. O tema só organiza a lista: qualquer ícone vale em qualquer grupo ou pergunta.
- **Desenhos:** SVG com fundo transparente; a cor vem do tema e não é gravada no JSON.

**Catálogo de ícones** (82 ícones, já entregues em `core/models/checklist-icon.model.ts`):

| Tema (`CHECKLIST_ICON_CATALOG`) | Grupo da Completa | Ícones |
| --- | --- | --- |
| `questionTypes` (Tipos de pergunta) | — | `single-choice`, `multiple-choice`, `text`, `scale` |
| `roles` (Papéis) | Padrão dos pares de papéis | `give`, `receive`, `dominant`, `submissive`, `self`, `partner`, `standing-give`, `standing-receive`, `give-symbol` |
| `safety` (Segurança, saúde e aftercare) | `grp_safety_health` | `shield`, `care`, `medical`, `mind`, `camera`, `timer`, `traffic-light`, `stop`, `agreement`, `privacy`, `identity` |
| `materials` (Materiais e instrumentos) | `grp_preferred_materials_tools` | `link`, `tools` |
| `affection` (Carinho e intimidade) | `grp_affection_general` | `guiding-touch`, `open-hands`, `hand-clasp`, `heart`, `massage`, `kiss`, `feather`, `talk` |
| `intimacy` (Atos sexuais) | `grp_sexual_acts` | `fire`, `bed` |
| `fantasy` (Atração e fantasia) | `grp_attraction_fantasy` | `star`, `dragon`, `magic` |
| `bondage` (Bondage e contenção) | `grp_bondage_restraint` | `leash`, `collar-leash`, `rope-tying`, `bound-wrists`, `bound-hands`, `handcuffs`, `key`, `blindfold` |
| `scenes` (Cenas e papéis) | `grp_roleplay_scenes` | `theater`, `doctor`, `school`, `gavel` |
| `power` (Dominação e submissão) | `grp_domination_power` | `kneeling`, `kneeling-open`, `collar-hands`, `crown`, `rules`, `journal`, `paw`, `service` |
| `fluids` (Fluidos corporais) | `grp_body_fluids` | `droplet`, `shower` |
| `group` (Grupo e exibição) | `grp_group_exhibition` | `eye`, `group`, `crowd`, `anonymous` |
| `impact` (Impacto) | `grp_impact_play` | `flogger`, `whip`, `paddle`, `touch-spark`, `fist` |
| `edge` (Respiração e risco) | `grp_breath_edge` | `lungs`, `wind`, `warning`, `waves` |
| `sensation` (Sensação e dor) | `grp_sensation_pain` | `ice`, `bolt`, `heat` |
| `gear` (Vestimenta e fetiche) | `grp_roleplay_gear` | `shirt`, `shoes`, `gloves`, `mask`, `gem` |

### 5.2 `TranslationsJson` e Integração com `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md`

```json
{
  "defaultLanguage": "pt-BR",
  "supportedLanguages": ["pt-BR"],
  "translations": {
    "pt-BR": {
      "title": "Meu Checklist de Shibari Seguro",
      "description": "Adaptação pessoal focada em cordas e segurança de nervos.",
      "groups": {
        "grp_safety_health": {
          "title": "Segurança & Saúde",
          "description": "Combinados básicos antes da prática."
        }
      },
      "items": {
        "item_verificacao_de_circulacao_e_nervos": {
          "label": "Verificação de circulação e nervos (mãos/pés)",
          "tooltip": "Combinar sinais imediatos caso haja formigamento."
        }
      },
      "options": {}
    }
  }
}
```

**Regra de Idioma Não Cadastrado (alinhada à `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md`):**
1. Se o checklist personalizado tiver `supportedLanguages: ["pt-BR"]` e o usuário (ou destinatário de link compartilhado/preenchimento) estiver com a interface em `en-US`:
   - Itens herdados (`origin: 0`) sem override em `TranslationsJson` continuam resolvendo normalmente via `I18nQuestionTextProvider`.
   - Itens personalizados (`origin: 1`) ou sobrescritos que só possuem cadastro em `pt-BR` **nunca** exibem chaves cruas (`item_verificacao_...`): o `TemplateQuestionTextProvider` faz fallback para o `defaultLanguage` (`"pt-BR"`) e ativa o sinal `isUsingFallbackLanguage() = true`.
   - A tela exibe um banner informativo claro (Opção B da spec): *"Este checklist personalizado possui conteúdo cadastrado apenas em Português (Brasil)."* com botão opcional para alternar o idioma ou adicionar tradução (no editor).
2. A mesma regra aplica-se em `/checklist/export` (PNG, PDF, XLSX, CSV) para manter consistência visual e evitar chaves técnicas no arquivo exportado.

---

## 6. Exemplos de Código de Referência (Algoritmos-Chave)

### 6.1 Geração de `legacyId` Minificado (TypeScript e C#)

**TypeScript (`frontend/src/app/core/utils/legacy-id-generator.ts`):**
```ts
export type LegacyIdPrefix = 'grp' | 'item' | 'opt';

const MAX_SLUG_LENGTH = 36;

export function generateMinifiedLegacyId(
  prefix: LegacyIdPrefix,
  title: string,
  existingIds: ReadonlySet<string>,
  uidFallback: string,
): string {
  const normalizedSlug = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/_+$/g, '');

  const fallbackSuffix = uidFallback.replace(/[^a-z0-9]/gi, '').slice(-8).toLowerCase() || 'custom';
  const baseId = `${prefix}_${normalizedSlug || fallbackSuffix}`;

  if (!existingIds.has(baseId)) {
    return baseId;
  }

  let counter = 2;
  while (existingIds.has(`${baseId}_${counter}`)) {
    counter += 1;
  }
  return `${baseId}_${counter}`;
}
```

**C# (`backend/Core/KinkConsentManager.Core/Service/Services/LegacyIdGenerator.cs`):**
```csharp
using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace KinkConsentManager.Core.Service.Services;

public static partial class LegacyIdGenerator
{
    private const int MaxSlugLength = 36;

    public static string Generate(string prefix, string title, ISet<string> existingIds, string uidFallback)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(prefix);
        ArgumentNullException.ThrowIfNull(existingIds);

        var slug = BuildSlug(title);
        if (string.IsNullOrEmpty(slug))
        {
            var cleanUid = NonAlphanumericRegex().Replace(uidFallback ?? string.Empty, string.Empty);
            slug = cleanUid.Length >= 8 ? cleanUid[^8..].ToLowerInvariant() : "custom";
        }

        var baseId = $"{prefix}_{slug}";
        if (!existingIds.Contains(baseId))
        {
            existingIds.Add(baseId);
            return baseId;
        }

        var counter = 2;
        while (existingIds.Contains($"{baseId}_{counter}"))
        {
            counter++;
        }

        var uniqueId = $"{baseId}_{counter}";
        existingIds.Add(uniqueId);
        return uniqueId;
    }

    private static string BuildSlug(string? title)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            return string.Empty;
        }

        var decomposed = title.Normalize(NormalizationForm.FormD);
        var asciiBuilder = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
            {
                asciiBuilder.Append(ch);
            }
        }

        var slug = NonAsciiSlugRegex()
            .Replace(asciiBuilder.ToString().ToLowerInvariant(), "_")
            .Trim('_');

        if (slug.Length > MaxSlugLength)
        {
            slug = slug[..MaxSlugLength].TrimEnd('_');
        }

        return slug;
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAsciiSlugRegex();

    [GeneratedRegex("[^a-z0-9]")]
    private static partial Regex NonAlphanumericRegex();
}
```

### 6.2 Cálculo WCAG de Contraste para Cores das Escalas (`scale-color-contrast.ts`)

```ts
const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export function isValidHexColor(hexColor: string): boolean {
  return HEX_COLOR_PATTERN.test(hexColor.trim());
}

export function computeWcagContrastColor(hexColor: string): '#FFFFFF' | '#111827' {
  const normalized = hexColor.trim();
  if (!isValidHexColor(normalized)) {
    return '#FFFFFF';
  }

  const r = toLinearChannel(parseInt(normalized.slice(1, 3), 16));
  const g = toLinearChannel(parseInt(normalized.slice(3, 5), 16));
  const b = toLinearChannel(parseInt(normalized.slice(5, 7), 16));
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  return luminance > 0.36 ? '#111827' : '#FFFFFF';
}

function toLinearChannel(channel: number): number {
  const srgb = channel / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}
```

---

### 6.3 Centralização das Regras de Validação de UI em JSON (`ui-validation-rules.json`)

Para evitar duplicação entre `environment.ts` e `environment.prod.ts` e manter `environment.*` restrito a variáveis de ambiente/infraestrutura (`apiBaseUrl`, `telemetry`, `crypto`), todas as regras e tetos de validação da interface residem em `frontend/src/assets/config/ui-validation-rules.json`:

```json
{
  "schemaVersion": "1.0",
  "checklistEditor": {
    "maxTemplateTitleLength": 100,
    "maxTemplateDescriptionLength": 500,
    "maxGroupTitleLength": 100,
    "maxGroupDescriptionLength": 250,
    "maxQuestionTextLength": 100,
    "maxQuestionHelpLength": 300,
    "maxOptionTextLength": 100,
    "maxReviewNotesLength": 500,
    "maxGroupsPerTemplate": 30,
    "maxQuestionsPerTemplate": 250,
    "maxOptionsPerQuestion": 30,
    "hexColorPattern": "^#[0-9A-Fa-f]{6}$"
  }
}
```

Esse JSON é importado estaticamente (via `"resolveJsonModule": true` do `tsconfig.json`), congelado em tempo de carga (`Object.freeze`) e injetado via `UI_VALIDATION_RULES` / `CHECKLIST_EDITOR_VALIDATION_RULES`, com teste automatizado garantindo paridade exata com `ChecklistEditorOptions` do backend.

---

## 7. Casos de Borda e Salvaguardas Obrigatórias

1. **Regra do `0` em enums:** `BaseTemplate = 0`, `Draft = 0`, `General = 0`, `SingleChoice = 0`, `Base = 0`, `NotApplicable = 0`. Em TypeScript nunca usar `if (type)`; sempre usar `type !== null && type !== undefined`. Em C# nunca usar `== default` como sinal de ausente.
2. **Exclusão do último `BaseTemplate`:** o backend impede excluir ou arquivar o último `BaseTemplate` com `Status == Published`, garantindo que o sistema e o fluxo anônimo nunca fiquem sem catálogo base.
3. **Edição de `PracticeTemplate` / `BaseTemplate` com respostas salvas:** `UserKinkCheclist.ChecklistTemplateId` possui `OnDelete(DeleteBehavior.SetNull)`, e as respostas são chaveadas por `questionUid`; perguntas removidas em futuras versões não quebram respostas existentes.
4. **Concorrência otimista (`Version`):** `PUT` em `ChecklistTemplate` exige `ExpectedVersion` e retorna `409 Conflict` se o registro foi alterado em outra sessão/aba.
5. **Segurança LGPD (`R-GOV-ACCOUNT-DELETION`):** excluir conta apaga `UserCustom` e sugestões não aprovadas (`PendingApproval`/`Rejected`/`Draft`), e anonimiza (`OwnerUserKinkId = null`) qualquer sugestão que já tenha sido promovida para modelo oficial público.
6. **Bloqueio de escrita direta sem login:** mesmo que um usuário acesse `/checklist/editor` via link direto, `authGuard` barra antes de carregar o componente e redireciona para `/signin`.
