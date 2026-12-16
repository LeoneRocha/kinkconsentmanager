# Plano de Implementação — Frontend (Angular 22 + Signals + CDK DragDrop + Mobile/PWA)

**Projeto:** KinkConsentManager · **Feature:** `EditorChecklist`  
**Data:** 16/12/2026 · **Base:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (`EC-D01` a `EC-D20`) e `PLANO_IMPLEMENTACAO_BACKEND.md`  
**Caminhos relativos a:** `frontend/src/app/` (salvo quando indicado `frontend/src/assets/`, `frontend/src/environments/`).

---

## 1. Princípios Obrigatórios (Conformidade `PROJECT_GUIDELINES.md`)

1. **Regra 4+1 + `OnPush` + Zero template inline:** todo novo componente em pasta própria com `.component.ts`, `.component.html`, `.component.scss`, `.component.spec.ts` e `index.ts`.
2. **Zoneless + Signals:** estado da listagem, editor e painel `/manager` baseado em `signal()`, `computed()` e `input()`/`output()`.
3. **i18n completo sem hardcoded:** todos os textos visíveis, `[attr.aria-label]` e `[attr.title]` em `assets/i18n/pages/` e `assets/i18n/common/` nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`), validado por `npm.cmd run check:i18n`.
4. **Centralização de limites no `environment`:** limite máximo de 100 caracteres para perguntas/opções definido em `environment.ts` e `environment.prod.ts` e consumido pelos validadores reativos e contadores de tela.
5. **Reaproveitamento de infraestrutura existente:**
   - `@angular/cdk` (`^22.3.4`) já instalado — usar `@angular/cdk/drag-drop` sem instalar biblioteca externa desnecessária.
   - Estender `ChecklistCatalogService` (`ApiCatalogAdapter` + fallback `StaticJsonCatalogAdapter`) e `QuestionTextService` (`TemplateQuestionTextProvider` + `I18nQuestionTextProvider`).
6. **Compatibilidade Mobile (Android / iPhone) e PWA:** layout responsivo sem scroll horizontal de `320px` a `1440px+`, `safe-area-inset-*`, alvos de toque `>= 44x44px` e interação confortável para teclado virtual.

---

## 2. Configuração de Ambiente, Modelos e Autenticação (Etapa 05)

### 2.1 `environment.ts` e `environment.prod.ts`

Adicionar interface `AppChecklistEditorConfig`:

```ts
export interface AppChecklistEditorConfig {
  readonly maxTemplateTitleLength: number;
  readonly maxGroupTitleLength: number;
  readonly maxQuestionTextLength: number;
  readonly maxOptionTextLength: number;
  readonly maxQuestionHelpLength: number;
  readonly maxGroupDescriptionLength: number;
}
```

Valores padrão em `environment.ts` e `environment.prod.ts`:

```ts
checklistEditor: {
  maxTemplateTitleLength: 100,
  maxGroupTitleLength: 100,
  maxQuestionTextLength: 100,
  maxOptionTextLength: 100,
  maxQuestionHelpLength: 300,
  maxGroupDescriptionLength: 250,
},
```

### 2.2 Novos Enumeradores e Modelos (`core/models/`)

- **`core/models/enums/`:**
  - `account-kind.ts`: `AccountKind { General = 0, Admin = 1 }`
  - `plan-tier.ts`: `PlanTier { Free = 0, Paid = 1 }`
  - `checklist-template-type.ts`: `ChecklistTemplateType { BaseTemplate = 0, UserCustom = 1, PracticeTemplate = 2, UserSuggested = 3 }`
  - `checklist-template-status.ts`: `ChecklistTemplateStatus { Draft = 0, Published = 1, PendingApproval = 2, Approved = 3, Rejected = 4, Archived = 5 }`
  - `checklist-category-type.ts`: `ChecklistCategoryType { General = 0, ShibariRopePlay = 1, ImpactPlay = 2, DominanceSubmission = 3, SensoryPlay = 4, RoleplayPetPlay = 5, Fetish = 6, AftercareSafety = 7, Other = 8 }`
- **`core/models/auth.model.ts`:**
  - Estender `AuthUser` com `readonly accountKind?: AccountKind;` e `readonly planTier?: PlanTier;`.
- **`core/models/checklist-template.model.ts`:**
  - Contratos `ChecklistTemplateTranslationsBundle`, `ChecklistTemplateSummary`, `ChecklistTemplateDetail`, `ChecklistTemplateQuota`, `MyChecklistTemplatesResponse`, `UpsertChecklistTemplateRequest`, `ModerateChecklistSuggestionRequest`, `PagedChecklistTemplates`.

### 2.3 Rotas e Guards (`core/routes/` e `core/guards/`)

- **`core/routes/app-routes.config.ts`:**
  - `manager: 'manager'` (`APP_ROUTE_URLS.manager = '/manager'`)
  - `checklistEditor: 'editor'` (`APP_ROUTE_URLS.checklistEditor = '/checklist/editor'`)
  - `checklistEditorNew: 'new'` (`APP_ROUTE_URLS.checklistEditorNew = '/checklist/editor/new'`)
  - `checklistEditorEdit: ':publicId'`
- **`core/guards/admin.guard.ts`:**
  - Aguarda `auth.waitForSessionReady()`.
  - Se não autenticado → redireciona para `/signin`.
  - Se autenticado e `auth.currentUser()?.accountKind === AccountKind.Admin` → `true`.
  - Caso contrário → exibe toast/notificação de acesso restrito e redireciona para `/dashboard`.
- **`core/services/auth.service.ts`:**
  - Expor signals computados `isAdmin = computed(() => this.currentUser()?.accountKind === AccountKind.Admin)` e `planTier = computed(() => this.currentUser()?.planTier ?? PlanTier.Free)`.
- **`layouts/app-header/` ou navegação do Dashboard:**
  - Exibir link/botão discreto **"Painel Admin"** (`/manager`) apenas quando `auth.isAdmin()` for `true`.

---

## 3. Catálogo API, Traduções Dinâmicas e Utilitários do Editor (Etapa 05)

### 3.1 `ApiCatalogAdapter` e `TemplateQuestionTextProvider`

- **`core/repositories/catalog-adapters/api-catalog.adapter.ts`:**
  - Busca o catálogo base ou um template específico via `GET /api/v1/checklist-templates/{publicId}` (ou endpoint base público/autenticado configurado), mantendo fallback transparente no `ChecklistCatalogService` para `StaticJsonCatalogAdapter`.
- **`core/services/question-text-providers/template-question-text.provider.ts`:**
  - Mantém um mapa reativo de traduções do template ativo (`TranslationsJson`), resolvendo `groupTitle`, `groupDescription`, `questionLabel`, `questionHelp`, `optionLabel` no idioma atual (`I18nService.currentLang()`), com fallback para `defaultLanguage` do template + signal de alerta (`isUsingFallbackLanguage`) para exibir o banner amigável previsto na `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` (Opção B).
  - Para itens com `origin === Base (0)` cujo texto não foi sobrescrito em `TranslationsJson`, delega normalmente ao `I18nQuestionTextProvider`.

### 3.2 Utilitários Puros e Testáveis (`core/utils/`)

1. **`legacy-id-generator.ts`:**
   - Função `generateMinifiedLegacyId(prefix: 'grp' | 'item' | 'opt', title: string, existingIds: ReadonlySet<string>, uidFallback: string): string`
   - Normalização NFD, remoção de acentos, snake_case minúsculo `[a-z0-9_]`, limite de comprimento e sufixo numérico em colisões (`_2`, `_3`...).
2. **`checklist-uid-generator.ts`:**
   - Função `createChecklistEntityUid(kind: 'group' | 'question' | 'option'): string` usando `crypto.randomUUID()` (com fallback seguro em ambientes Jest sem WebCrypto) no formato `<kind>_<uuid>`.
3. **`scale-color-contrast.ts`:**
   - Função `computeWcagContrastColor(hexColor: string): '#FFFFFF' | '#111827'` baseada em luminância relativa WCAG 2.1.
   - Função `isValidHexColor(hexColor: string): boolean` (`/^#[0-9A-Fa-f]{6}$/`).

---

## 4. Painel Administrativo `/manager` (Etapa 06)

Feature lazy em `features/manager/`:

```text
features/manager/
├── manager.routes.ts                 # canActivate: [authGuard, adminGuard]
├── services/
│   └── admin-checklist-template-api.service.ts (+ .spec.ts)
└── pages/
    └── manager-page/                 # 4+1: .ts, .html, .scss, .spec.ts, index.ts
        └── components/
            ├── manager-filters-bar/        # 4+1: filtros por tipo, categoria, status, busca
            ├── manager-template-card/      # 4+1: card bonito e limpo com badges, métricas e ações
            └── suggestion-review-dialog/   # 4+1: modal de aprovação (escolher Practice/Base + categoria) ou rejeição (motivo)
```

### Comportamento Visual do `/manager`

- **Cabeçalho administrativo:** título, subtítulo, resumo em KPIs (Modelos Publicados, Rascunhos, Sugestões Pendentes) e botão primário **"+ Novo Modelo Oficial"** (abre o Editor em modo Admin).
- **Abas limpas (`MatTabs` ou segmented control):**
  1. **Base & Modelos Oficiais** (`BaseTemplate`, `PracticeTemplate`)
  2. **Sugestões Pendentes** (`UserSuggested`, com badge numérico quando `pendingCount > 0`)
- **Cards responsivos (grid 3 colunas desktop, 2 tablet, 1 mobile):**
  - Título, descrição curta, chips visuais de **Tipo**, **Categoria** e **Status** (cores semânticas acessíveis).
  - Metadados: `versão`, `X grupos · Y perguntas`, idiomas cadastrados (`pt-BR`, `en-US`, `es-ES`), data de atualização.
  - Ações claras com `mat-icon-button` / botões com `[attr.title]` e `[attr.aria-label]`: Editar, Duplicar, Publicar/Arquivar, Moderar (para sugestões).

---

## 5. Editor de Checklist do Usuário e Compatibilidade Mobile/PWA (Etapa 07)

Feature lazy em `features/checklist-editor/` (ou sub-feature protegida por `authGuard` sob `/checklist/editor`):

```text
features/checklist-editor/
├── checklist-editor.routes.ts             # canActivate: [authGuard, termsAcceptanceGuard]
├── services/
│   ├── checklist-template-api.service.ts  (+ .spec.ts)
│   └── checklist-editor-state.service.ts  (+ .spec.ts)  # Signals do rascunho em edição, undo/dirty, contadores
├── pages/
│   ├── checklist-editor-hub-page/         # 4+1: Listagem "Meus Checklists" + cota Free/Paid + "Biblioteca de Modelos"
│   └── checklist-editor-page/             # 4+1: Tela principal do Editor (Desktop 2 colunas / Mobile canvas + bottom sheet)
└── components/
    ├── editor-toolbox/                    # 4+1: Arrastar & soltar / clique para adicionar Grupo e 4 tipos de Pergunta + Categoria
    ├── editor-scales-bar/                 # 4+1: Cores das 6 escalas com botão/ícone paleta + Restaurar padrão
    ├── editor-group-card/                 # 4+1: Grupo expansível, reordenável, título (<=100), dualRole/rolePairId
    ├── editor-question-card/              # 4+1: Pergunta (<=100), tipo, papéis, opções inline (<=100), allowOther, profileEligible
    └── editor-mobile-toolbox-sheet/       # 4+1: Bottom sheet mobile para adicionar perguntas/grupos sem aperto
```

### 5.1 Fluxo no Hub (`/checklist/editor`)

- **Se não logado:** `authGuard` redireciona para `/signin`. No `/checklist` (página inicial do checklist) e `/dashboard`, o card/botão **"Editor de Checklists"** explica que é exclusivo para contas logadas e direciona ao login se visitante.
- **Banner de cota do plano:**
  - `Free`: exibe barra `1 / 1` ou `0 / 1` checklists personalizados ativos + mensagem amigável quando atingir o limite (orientando editar/excluir existente ou conhecer planos futuros).
  - `Paid`: exibe `X / 3` checklists personalizados ativos.
- **Seção 1 — Meus Checklists (`UserCustom`):** editar, usar para preencher (`/checklist/fill?template=...`), sugerir como modelo oficial, excluir.
- **Seção 2 — Modelos Disponíveis (`BaseTemplate` & `PracticeTemplate`):** filtro por categoria (`General`, `Shibari / Rope Play`, etc.), visualizar prévia e **"Usar modelo e editar"** (clona preservando `legacyId`s e UIDs; bloqueado se cota estiver cheia).
- **Botão "Criar do zero":** inicia editor vazio com as 6 escalas padrão herdadas e 1º grupo inicial (se cota permitir).

### 5.2 Experiência do Editor (`/checklist/editor/new` e `/checklist/editor/:publicId`)

- **Drag & Drop (`@angular/cdk/drag-drop`):**
  - Toolbox possui lista de ferramentas (`Novo Grupo`, `Escala 0..5`, `Escolha Única`, `Múltipla Escolha`, `Texto Curto`).
  - Usuário pode **arrastar** da toolbox direto para dentro da lista de grupos/perguntas **ou clicar/tocar** para inserir imediatamente (fundamental para usabilidade e acessibilidade).
  - Grupos podem ser reordenados (`cdkDropList` vertical); perguntas podem ser reordenadas dentro do grupo e movidas entre grupos (`cdkDropListConnectedTo`).
  - Todo item arrastável possui alça explícita `cdkDragHandle` e botões secundários `↑` / `↓` (`44x44px`) para operação confortável com uma mão no celular ou por teclado.
- **Validação em Tempo Real (100 caracteres):**
  - Todo campo de título de pergunta (`questionLabel`) e opção de resposta (`optionLabel`) usa `Validators.maxLength(environment.checklistEditor.maxQuestionTextLength)` (`100`) e exibe contador `XX/100` com destaque visual quando `>= 90` ou inválido.
  - Botão **Salvar** mostra feedback claro dos campos inválidos e faz scroll automático para o primeiro erro.
- **Cores das Escalas:**
  - Botão/ícone de paleta em cada uma das 6 escalas; ao clicar abre seletor nativo/acessível + 8 swatches harmônicos, atualizando `color` e `contrastColor` em tempo real no preview do editor.
- **Limpeza na exclusão de conta (`DeleteAccountPanelComponent`):**
  - Limpar eventual rascunho em memória (`ChecklistEditorStateService.reset()`) e chaves `localStorage`/`IndexedDB` de rascunhos do editor ao excluir conta (`R-GOV-ACCOUNT-DELETION`).

### 5.3 Breakpoints e Requisitos Mobile/PWA

| Viewport | Layout do Editor | Toolbox | Alvos Táteis / Safe Area |
|---|---|---|---|
| `320px – 430px` (iPhone SE, iPhone 15, Android padrão/grande) | 1 coluna fluida (`100%`), header compacto empilhado, inputs full-width | Barra fixa inferior (`position: sticky; bottom: 0`) com botão **"+ Adicionar item"** que abre `BottomSheet` | `min-height: 44px; min-width: 44px`; `padding-bottom: env(safe-area-inset-bottom)`; `cdkDragStartDelay="{ touch: 150, mouse: 0 }"` |
| `431px – 1023px` (Tablets / Dobráveis) | 1 coluna larga com cards em 2 sub-colunas para metadados | Barra inferior ou gaveta lateral recolhível | Idem + suporte a rotação portrait/landscape |
| `>= 1024px` (Desktop) | Grid 2 colunas: Toolbox fixa à esquerda/direita (`300px`) + Canvas central (`1fr`) | Sidebar fixa sempre visível com `cdkDrag` conectado ao canvas | Hover states, atalhos de teclado e preview de escalas |

---

## 6. Traduções (i18n) e Governança

- Criar/atualizar dicionários em `pt-BR`, `en-US` e `es-ES`:
  - `frontend/src/assets/i18n/pages/manager/{pt-BR,en-US,es-ES}.json`
  - `frontend/src/assets/i18n/pages/checklist-editor/{pt-BR,en-US,es-ES}.json`
  - Chaves de categorias (`checklistCategories`), tipos (`checklistTemplateTypes`) e status (`checklistTemplateStatuses`) em `common/`.
- Atualizar `frontend/scripts/check-i18n-keys.mjs` (se necessário para registrar os novos namespaces em `CompositeTranslateLoader`) e rodar `npm.cmd run check:i18n`.

---

## 7. Estratégia de Testes Jest 30 (Frontend)

- `legacy-id-generator.spec.ts` e `scale-color-contrast.spec.ts`: cobertura 100% de branches.
- `admin.guard.spec.ts`: bloqueio de visitante, bloqueio de usuário `General`, liberação de `Admin`.
- `api-catalog.adapter.spec.ts` e `template-question-text.provider.spec.ts`: carregamento API, fallback estático, regra de idioma não cadastrado.
- `checklist-editor-state.service.spec.ts`: criação do zero, clonagem mantendo `legacyId`, remoção/adição com novos UIDs e `legacyId` minificado, troca de cor de escala.
- `manager-page.component.spec.ts` e `checklist-editor-page.component.spec.ts`: testes 4+1 usando `fixture.componentRef.setInput(...)`, verificação de limite de `100` chars via `environment.checklistEditor` e verificação de cota `Free = 1` / `Paid = 3`.
