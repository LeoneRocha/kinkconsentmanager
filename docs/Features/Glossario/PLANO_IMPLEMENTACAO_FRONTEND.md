# Glossário (Glossary) — Plano de Implementação Frontend

> **Stack:** Angular 22 (`@angular/core ^22.3.4`, standalone components, signals, `ChangeDetectionStrategy.OnPush`, padrão 4+1) + `@ngx-translate/core` + Jest
> **Pré-requisito:** Aprovação das decisões `D1`–`D7` descritas em `LEVANTAMENTO_FUNCIONAL_TECNICO.md`
> **Escopo deste plano:** **Fase 1 (MVP — Catálogo JSON + i18n)** preparada arquiteturalmente para plugar a **Fase 2 (Backend/CRUD)** sem alterar nenhum componente de UI.
> **Pasta da Feature:** `docs/Features/Glossario/`

---

## 1. Estado Atual Verificado no Repositório (`frontend/`)

A inspeção do código atual em `C:\git\kinkconsentmanager\frontend\` confirmou os padrões que o Glossário deve replicar fielmente:

| Área | Implementação real no KCM | Como o Glossário seguirá o mesmo padrão |
|---|---|---|
| Schemas JSON | `src/assets/schemas/checklist-v1.json` e `checklist-v1-complete.json` carregados via `ChecklistCatalogService` | Criar `src/assets/schemas/glossary-v1.json` carregado via `StaticJsonGlossaryProvider` (injetado por `InjectionToken`) |
| Traduções i18n | `CompositeTranslateLoader` (`DEFAULT_TRANSLATE_RESOURCE_SOURCES`) combina `assets/i18n/common/`, `assets/i18n/pages/*/` etc., nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`) | Adicionar `{ prefix: './assets/i18n/pages/glossary/', suffix: '.json' }` em `DEFAULT_TRANSLATE_RESOURCE_SOURCES` e criar os 3 arquivos JSON |
| Validação de i18n | `npm.cmd run check:i18n` (`scripts/check-i18n-keys.mjs`) | Garantir 100% de paridade de chaves nos 3 idiomas e adicionar `scripts/check-glossary-catalog.mjs` |
| Rotas & SEO | `src/app/app.routes.ts` com lazy loading + `SeoMetaService`, `SeoTitleStrategy`, `SeoRouteListener` e `scripts/seo-files-generator.js` | Registrar `/glossary` (canônica) + redirects `/glossario` e `/glosario`, metadados SEO nos 3 idiomas e entrada no gerador de sitemap |
| Temas | `ThemeService` com 4 presets (`THEME_PRESETS`, CSS custom properties via `THEME_CSS_VAR_MAP`) | Usar exclusivamente tokens CSS do tema (nunca cores hardcoded) para compatibilidade nos 4 temas |
| Componentes | Padrão **4+1** (`.ts`, `.html`, `.scss`, `.spec.ts` + `index.ts`), `OnPush`, signals `input()`/`output()`, `app-icon` | Dividir em Smart Page (`features/glossary/`) e Dumb Components isolados (`features/glossary/components/`) |
| Testes | Jest (`npm.cmd run test`, `npm.cmd run test:ci`), padrão AAA, `fixture.componentRef.setInput(...)` | Cobertura unitária para provider, service (normalização/busca/filtros/ordenação), dumb components e smart page |

---

## 2. Estrutura de Arquivos Proposta

```text
frontend/
├── scripts/
│   └── check-glossary-catalog.mjs              # Valida GUIDs, integridade categoryId e paridade pt-BR/en-US/es-ES
└── src/
    ├── assets/
    │   ├── schemas/
    │   │   └── glossary-v1.json                # Catálogo otimizado (categories + terms com array languages[])
    │   └── i18n/
    │       └── pages/
    │           └── glossary/
    │               ├── pt-BR.json              # Labels da UI, filtros, placeholders, acessibilidade e SEO
    │               ├── en-US.json
    │               └── es-ES.json
    └── app/
        ├── core/
        │   ├── models/
        │   │   └── glossary.model.ts           # Interfaces do schema e ViewModels localizados
        │   └── services/
        │       ├── glossary-catalog.provider.ts        # Interface GlossaryCatalogProvider + InjectionToken
        │       ├── static-json-glossary.provider.ts    # Implementação Fase 1 (HttpClient + shareReplay)
        │       ├── static-json-glossary.provider.spec.ts
        │       ├── glossary.service.ts                 # Estado (signals), busca sem acentos, filtro, A–Z, Collator
        │       └── glossary.service.spec.ts
        └── features/
            └── glossary/
                ├── glossary.routes.ts
                ├── glossary-page/                      # Smart component (4+1)
                │   ├── glossary-page.component.ts
                │   ├── glossary-page.component.html
                │   ├── glossary-page.component.scss
                │   ├── glossary-page.component.spec.ts
                │   └── index.ts
                └── components/                         # Dumb components isolados (4+1, sem injetar serviços)
                    ├── glossary-search-bar/
                    ├── glossary-category-filter/
                    ├── glossary-alphabet-nav/
                    ├── glossary-term-card/
                    └── glossary-empty-state/
```

---

## 3. Ondas de Implementação (`FE-1` a `FE-5`)

### Onda `FE-1` — Modelos, Catálogo `glossary-v1.json`, Validador e Camada de Dados
**Objetivo:** estabelecer o contrato único (Fase 1 e Fase 2) e toda a lógica de carregamento, busca e filtragem desacoplada da UI.

1. **`core/models/glossary.model.ts`:**
   - Definir `SupportedGlossaryLanguage`, `GlossaryLocalizedText`, `GlossaryCategorySchema`, `GlossaryTermSchema`, `GlossaryCatalogSchema`.
   - Definir os ViewModels já resolvidos para o idioma ativo: `LocalizedGlossaryCategory` e `LocalizedGlossaryTerm` (incluindo `initialLetter` normalizada para o índice A–Z).
2. **`assets/schemas/glossary-v1.json`:**
   - Popular o catálogo a partir de `TERMOS_EXTRAIDOS_E_TRADUCOES.md` conforme escopo aprovado em `D1` e `D2`, com `languages: [{ languageCode, name, description, aliases? }]` em cada categoria e termo.
3. **`scripts/check-glossary-catalog.mjs`:**
   - Validar:
     - JSON bem-formado em UTF-8 sem BOM;
     - Formato GUID RFC 4122 válido e unicidade para todos os `categoryId` e `termId`;
     - Todo `term.categoryId` existe em `categories[]` e `term.categoryName` bate com a categoria referenciada;
     - Unicidade de `slug` entre termos e entre categorias;
     - Paridade completa dos 3 idiomas (`pt-BR`, `en-US`, `es-ES`) com `name` e `description` não vazios.
   - Registrar script `"check:glossary": "node scripts/check-glossary-catalog.mjs"` em `frontend/package.json`.
4. **`GlossaryCatalogProvider` + `StaticJsonGlossaryProvider`:**
   - Criar `GLOSSARY_CATALOG_PROVIDER = new InjectionToken<GlossaryCatalogProvider>('GLOSSARY_CATALOG_PROVIDER')` com `providedIn` apontando por padrão para `StaticJsonGlossaryProvider`.
   - `StaticJsonGlossaryProvider.loadCatalog()` faz `GET ./assets/schemas/glossary-v1.json` com cache `shareReplay({ bufferSize: 1, refCount: false })` e tratamento de erro resiliente.
   - Na Fase 2, bastará trocar o `useClass` para `ApiGlossaryProvider` (`GET /api/v1/glossary`).
5. **`GlossaryService`:**
   - Sinais reativos: `loading`, `error`, `searchQuery`, `selectedCategoryId`, `selectedLetter`.
   - Reage automaticamente às trocas de idioma do `I18nService` (`pt-BR` / `en-US` / `es-ES`) com fallback seguro para `pt-BR` ou `en-US`.
   - `normalizeSearchText(value)`: `value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()`.
   - `filteredTerms = computed(...)`: combina busca textual (`name`, `description`, `aliases`) + filtro de categoria + filtro por letra inicial, ordenado via `Intl.Collator`.
   - `availableLetters = computed(...)`: calcula quais letras A–Z possuem ao menos 1 termo no recorte atual (para habilitar/desabilitar a barra alfabética).
   - `categoryCounts = computed(...)`: contagem de termos por categoria para badges nos chips de filtro.

---

### Onda `FE-2` — Componentes Isolados (Dumb Components 4+1, `OnPush`)
**Objetivo:** construir a UI modular sem acoplamento direto a serviços de dados.

| Componente | Inputs (`input()`) | Outputs (`output()`) | Injeta serviço? |
|---|---|---|---|
| `GlossarySearchBarComponent` | `query: string`, `resultCount: number`, `totalCount: number` | `queryChange: string`, `clear: void` | Não |
| `GlossaryCategoryFilterComponent` | `categories: LocalizedGlossaryCategory[]`, `selectedCategoryId: string \| null`, `counts: Record<string, number>` | `categorySelect: string \| null` | Não |
| `GlossaryAlphabetNavComponent` | `availableLetters: ReadonlySet<string>`, `selectedLetter: string \| null` | `letterSelect: string \| null` | Não |
| `GlossaryTermCardComponent` | `term: LocalizedGlossaryTerm`, `categoryName: string`, `highlighted: boolean` | `categoryClick: string`, `copyLink: string` | Não |
| `GlossaryEmptyStateComponent` | `hasActiveFilters: boolean`, `query: string` | `resetFilters: void` | Não |

**Regras de implementação da Onda FE-2:**
- Todos os componentes em `ChangeDetectionStrategy.OnPush`, standalone, seguindo o padrão 4+1 (`.ts`, `.html`, `.scss`, `.spec.ts`, `index.ts`).
- Renderização de `name` e `description` exclusivamente por interpolação Angular (`{{ ... }}`), nunca `[innerHTML]`.
- Usar `app-icon` existente em `shared/components/app-icon` para ícones de busca, limpar, categoria e link de âncora.
- Layout responsivo mobile-first (chips roláveis horizontalmente no mobile, barra A–Z compacta, grid de cards 1 coluna no mobile e 2 colunas no desktop).

---

### Onda `FE-3` — Smart Page, Rotas, SEO e Pontos de Entrada
**Objetivo:** integrar a página ao roteamento, SEO e navegação do KCM.

1. **`GlossaryPageComponent` (Smart Component 4+1):**
   - Injeta `GlossaryService`, `ActivatedRoute` e `ViewportScroller`.
   - Carrega o catálogo no `ngOnInit` (ou via `effect`/resource) exibindo `app-loading` durante o carregamento e `app-status-banner` com botão *Tentar novamente* em caso de falha.
   - Suporta deep-link por âncora `/glossary#cane` (faz scroll suave até o card do termo e aplica destaque visual temporário, sem expor termos de busca na URL).
   - Inclui `back-to-top` já existente em `shared/components/back-to-top`.
2. **Rotas (`app.routes.ts` + `glossary.routes.ts`):**
   - `{ path: 'glossary', loadChildren: () => import('./features/glossary/glossary.routes').then(m => m.GLOSSARY_ROUTES), data: { seoKey: 'glossary' } }`
   - Aliases: `{ path: 'glossario', redirectTo: 'glossary', pathMatch: 'full' }` e `{ path: 'glosario', redirectTo: 'glossary', pathMatch: 'full' }`.
3. **SEO:**
   - Adicionar metadados (`title`, `description`, `canonical`) para a rota `/glossary` no fluxo de `SeoMetaService` / `SeoTitleStrategy`.
   - Registrar `/glossary` em `frontend/scripts/seo-files-generator.js`.
4. **Pontos de Entrada:**
   - Adicionar link para `/glossary` no footer (e no header conforme decisão `D4`).
   - *(Fase 1.5 — conforme `D6`):* no `dynamic-question-item`, consultar `GlossaryService.findByChecklistUid(questionUid)` para exibir link discreto de ajuda quando houver termo associado.

---

### Onda `FE-4` — Traduções i18n, 4 Temas e Acessibilidade
**Objetivo:** garantir paridade completa nos 3 idiomas, fidelidade visual nos 4 temas e acessibilidade AA.

1. **Arquivos i18n de UI:**
   - Criar `frontend/src/assets/i18n/pages/glossary/pt-BR.json`, `en-US.json` e `es-ES.json` sob o namespace `GLOSSARY.*`:
     - `GLOSSARY.SEO.TITLE`, `GLOSSARY.SEO.DESCRIPTION`
     - `GLOSSARY.HEADER.BADGE`, `GLOSSARY.HEADER.TITLE`, `GLOSSARY.HEADER.SUBTITLE`
     - `GLOSSARY.SEARCH.LABEL`, `GLOSSARY.SEARCH.PLACEHOLDER`, `GLOSSARY.SEARCH.CLEAR`, `GLOSSARY.SEARCH.RESULTS_COUNT`
     - `GLOSSARY.FILTERS.ALL_CATEGORIES`, `GLOSSARY.FILTERS.ALPHABET_LABEL`, `GLOSSARY.FILTERS.ALL_LETTERS`
     - `GLOSSARY.CARD.ALIASES_LABEL`, `GLOSSARY.CARD.COPY_LINK`, `GLOSSARY.CARD.LINK_COPIED`
     - `GLOSSARY.EMPTY.TITLE`, `GLOSSARY.EMPTY.DESCRIPTION`, `GLOSSARY.EMPTY.RESET`
     - `GLOSSARY.ERROR.LOAD_FAILED`, `GLOSSARY.ERROR.RETRY`
   - Registrar `{ prefix: './assets/i18n/pages/glossary/', suffix: '.json' }` em `DEFAULT_TRANSLATE_RESOURCE_SOURCES` (`composite-translate.loader.ts`).
2. **Validação de i18n:**
   - Rodar `npm.cmd run check:i18n` para confirmar zero chaves faltantes ou sobrando em `pt-BR`, `en-US` e `es-ES`.
3. **Temas (4 presets do `ThemeService`):**
   - Estilizar todos os componentes exclusivamente com variáveis CSS do tema (`var(--kcm-...)`), validando contraste de texto, bordas, chips ativos/inativos e estado `disabled` da barra A–Z nos 4 temas.
4. **Acessibilidade:**
   - `aria-live="polite"` no contador de resultados filtrados.
   - `aria-pressed` nos chips de categoria e botões de letra.
   - Navegação completa via teclado (`Tab`, `Enter`, `Space`, `Escape` para limpar busca) e foco visível (`:focus-visible`).

---

### Onda `FE-5` — Testes Automatizados e Verificação de Qualidade
**Objetivo:** garantir cobertura confiável e build de produção limpo.

1. **Testes Unitários Jest (padrão AAA + `fixture.componentRef.setInput(...)`):**
   - `static-json-glossary.provider.spec.ts`: verifica requisição HTTP única com cache (`shareReplay`) e propagação de erro.
   - `glossary.service.spec.ts`:
     - Troca dinâmica de idioma (`pt-BR` ↔ `en-US` ↔ `es-ES`) e fallback;
     - Busca sem acentos e case-insensitive (`"mordaca"` encontra `"Mordaça (Gag)"`, `"cane"` encontra `"Vara (Cane)"`);
     - Busca por alias (`"safe word"`, `"wax play"`);
     - Combinação de filtro de categoria + filtro de letra + busca;
     - Ordenação alfabética via `Intl.Collator`;
     - `availableLetters` e `categoryCounts`.
   - Specs dos 5 dumb components (`GlossarySearchBar`, `GlossaryCategoryFilter`, `GlossaryAlphabetNav`, `GlossaryTermCard`, `GlossaryEmptyState`): renderização, acessibilidade (`aria-pressed`, `disabled`) e emissão de `output()`.
   - `glossary-page.component.spec.ts`: estados de loading, sucesso, vazio, erro com retry e deep-link por fragmento `#cane`.
2. **Comandos de verificação obrigatórios antes do PR:**
   ```powershell
   npm.cmd run check:glossary
   npm.cmd run check:i18n
   npx tsc --noEmit
   npm.cmd run test:ci
   npm.cmd run build:prod
   ```

---

## 4. Critérios de Pronto (Definition of Done)

- [ ] `glossary-v1.json` validado por `check:glossary` (GUIDs únicos, integridade referencial e 100% de paridade em `pt-BR`, `en-US`, `es-ES`).
- [ ] Rota `/glossary` (e aliases `/glossario`, `/glosario`) funcionando com lazy loading e troca de idioma ao vivo sem recarregar a página.
- [ ] Busca sem acentos, filtro por categoria e barra A–Z funcionando combinados em menos de 16 ms em memória.
- [ ] Zero rastreadores externos, zero `[innerHTML]`, zero texto de busca vazado na URL.
- [ ] Validado visualmente nos 4 temas do KCM (desktop e mobile) e aprovado em `check:i18n`, `tsc --noEmit`, `test:ci` e `build:prod`.
