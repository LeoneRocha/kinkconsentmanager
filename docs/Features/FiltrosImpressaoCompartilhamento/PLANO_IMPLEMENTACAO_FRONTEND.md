# Filtros e Impressão Filtrada no Link de Compartilhamento — Plano de Implementação Frontend

> **Feature:** Filtros por **escalas** e **busca pelo nome da prática** na página do link de compartilhamento, com **impressão apenas do resultado filtrado**.
> **Status:** Plano proposto (depende da validação das decisões D1–D5 do levantamento; nenhuma alteração de código-fonte realizada)
> **Data:** 26/12/2026
> **Levantamento:** `LEVANTAMENTO_FUNCIONAL_TECNICO.md` (mesma pasta)
> **Stack:** Angular `^22.3.4` (standalone, `OnPush`, signals/computed), `@ngx-translate/core` `^18.2.0`, Jest `^30.5.2`
> **Backend:** nenhuma alteração
> **Escopo:** somente a visualização da `shared-checklist-page` e a impressão. PDF, PNG, CSV, XLSX e telas do dono permanecem com o checklist completo.

---

## 1. Estado Atual Verificado no Repositório (`frontend/`)

| Fato | Evidência |
|---|---|
| A página compartilhada renderiza a prévia visível (`printMode=false`) e, quando a exportação é permitida, um contêiner fora da tela `#pngCaptureContainer` (`printMode=true`). | `shared-checklist-page.component.html`, linhas 257–303 |
| `#pngCaptureContainer` é a superfície capturada pelo PNG **e** o conteúdo exibido em `@media print`. | `onExportPng()` usa `pngCaptureContainer()`; `shared-checklist-page.component.scss`, linhas 325–362 |
| `onPrint()` só troca `document.title` e chama `window.print()`; não há `beforeprint`/`afterprint`. | `shared-checklist-page.component.ts`, linhas 375–396 |
| PDF, CSV e XLSX usam `checklistFlatten.flatten(activeSchema, this.answers(), texts)` com schema e respostas completos. | `onExportPdf()`, `onExportCsv()`, `onExportXlsx()` |
| `partnerExportBlocked = sharedMeta()?.allowPartnerExport === false` esconde a barra de exportação e o contêiner fora da tela, e bloqueia `Ctrl+P`/`Cmd+P`. | `shared-checklist-page.component.ts` linhas 129–132 e 309–318; HTML linhas 176, 240 e 283 |
| `app-full-grid-preview` monta os grupos a partir de `schema`, `answers` e `texts`, sem input de filtro. | `full-grid-preview.component.ts`, `previewGroups` |
| Escalas: 0 `NotApplicable`, 1 `HardLimit`, 2 `SoftLimit`, 3 `Curious`, 4 `Enjoy`, 5 `Favorite`; ausência = `undefined`. | `checklist-scale-level-type.ts`, `buildScaleCell()` |
| Tipos: `SingleChoice` 0, `MultipleChoice` 1, `RestrictedText` 2, `ScaleMatrix` 3. | `checklist-question-type.ts` |
| Normalização sem acento já existe em `normalizeGlossarySearchText`. | `core/services/glossary.service.ts` |

---

## 2. Isolamento do `filteredChecklist`

Princípio: **derivar** uma visão filtrada, sem nunca escrever em `schema` ou `answers`.

```ts
// Estado dos filtros (somente em memória)
protected readonly selectedScaleIds = signal<ReadonlySet<SharedScaleFilterId>>(new Set());
protected readonly searchInput = signal<string>('');          // valor digitado
protected readonly searchQuery = signal<string>('');          // valor após debounce
protected readonly roleScope = signal<SharedFilterRoleScope>('any'); // só se D1 = (b)

protected readonly isFiltered = computed(() =>
  this.selectedScaleIds().size > 0 || normalizeSearchText(this.searchQuery()).length > 0,
);

// Visão derivada: schema com itens/grupos removidos; answers continua o mesmo objeto
protected readonly filteredView = computed<SharedFilteredView>(() =>
  filterSharedChecklist({
    schema: this.schema(),
    answers: this.answers(),
    texts: this.previewTexts(),
    scaleIds: this.selectedScaleIds(),
    query: this.searchQuery(),
    roleScope: this.roleScope(),
    matchCategory: true, // D3
  }),
);

protected readonly visibleSchema = computed(() => this.filteredView().schema);
```

Ligações no template:

| Destino | Schema recebido | Motivo |
|---|---|---|
| Prévia visível (`app-full-grid-preview` em `.shared-page__preview`) | `visibleSchema()` | Mostra o resultado filtrado na tela |
| `app-profile-interests-preview` visível | exibido só se `!isFiltered()` (D4) | Perfil não é prática |
| `#pngCaptureContainer` (PNG) | `schema()` **completo** | PNG não muda |
| `app-profile-interests-preview` dentro do `#pngCaptureContainer` | sempre, como hoje | PNG não muda |
| `#printFilteredContainer` (novo, impressão) | `visibleSchema()` | Imprime só o filtrado |
| `onExportPdf`, `onExportCsv`, `onExportXlsx` | `schema()` e `answers()` completos | Exportações não mudam |

Filtrar o **schema** (e não o componente) permite reutilizar `app-full-grid-preview` sem alterá-lo, evitando impacto na `export-page` do dono.

---

## 3. Estrutura de Arquivos Proposta

### 3.1 Arquivos existentes a evoluir

| Arquivo | Mudança |
|---|---|
| `features/checklist/pages/shared-checklist-page/shared-checklist-page.component.ts` | Signals dos filtros, debounce da busca, `filteredView`, `visibleSchema`, contagens por escala, texto da faixa de impressão, guarda de impressão vazia. Não alterar `onExportPng`, `onExportPdf`, `onExportCsv`, `onExportXlsx`. |
| `features/checklist/pages/shared-checklist-page/shared-checklist-page.component.html` | Incluir `<app-shared-checklist-filters>` quando `status() === 'ready'`; prévia visível com `visibleSchema()`; estado vazio; novo `#printFilteredContainer` quando `!partnerExportBlocked()` e `isFiltered()`; faixa de contexto. |
| `features/checklist/pages/shared-checklist-page/shared-checklist-page.component.scss` | Em `@media print`: esconder o painel de filtros e, quando houver filtro, esconder `#pngCaptureContainer` e mostrar `#printFilteredContainer`. Estilo da faixa. |
| `features/checklist/pages/shared-checklist-page/shared-checklist-page.component.spec.ts` | Novos testes (seção 5). |
| `assets/i18n/pages/checklist/shared/pt-BR.json`, `en-US.json`, `es-ES.json` | Novas chaves da seção 7.3 do levantamento. |

**Não alterar:** `export-actions-toolbar` (compartilhada com o dono), `full-grid-preview`, `profile-interests-preview`, serviços de exportação, `export-page`, `checklist-page` e backend. Se D5 pedir o rótulo **Imprimir filtrado**, passar o texto pelo input `printLabel` já existente da toolbar, sem mudar a toolbar.

### 3.2 Novos arquivos sugeridos

| Arquivo | Responsabilidade |
|---|---|
| `features/checklist/pages/shared-checklist-page/filters/shared-checklist-filter.model.ts` | Tipos `SharedScaleFilterId` (`ChecklistScaleLevelType \| 'not_answered'`), `SharedFilterRoleScope = 'any' \| 'primary' \| 'secondary'`, `SharedFilteredView`, `SharedScaleFilterChip`. |
| `features/checklist/pages/shared-checklist-page/filters/shared-checklist-filter.util.ts` | Funções puras: `normalizeSearchText` (NFD, sem acentos), `matchesScaleFilter`, `filterSharedChecklist`, `countItemsByScale`. |
| `features/checklist/pages/shared-checklist-page/filters/shared-checklist-filter.util.spec.ts` | Testes das funções puras. |
| `features/checklist/components/shared-checklist-filters/shared-checklist-filters.component.{ts,html,scss,spec.ts}` (+ `index.ts`) | Componente Dumb 4+1, `OnPush`: chips de escala, atalho **Só limites rígidos**, busca, contador, **Limpar filtros**, estado vazio. Só inputs e outputs; não conhece exportação. |
| `features/checklist/components/shared-checklist-filters/index.ts` | Barrel do componente. |

---

## 4. Ondas de Implementação (`FE-1` a `FE-4`)

### Onda `FE-1` — Modelo e funções puras de filtro

- Criar `shared-checklist-filter.model.ts` e `shared-checklist-filter.util.ts`.
- `normalizeSearchText`: `normalize('NFD')`, remover `[\u0300-\u036f]`, `toLowerCase()`, `trim()` (mesma regra de `normalizeGlossarySearchText`).
- Regra de escala por item:
  - `ScaleMatrix`: considera `primaryScale` e, se o item for de papel duplo (`item.dualRole ?? group.defaultDualRole`), `secondaryScale`.
  - "Qualquer papel": casa se algum papel considerado estiver no conjunto selecionado.
  - `'not_answered'`: casa se algum papel considerado for `undefined` (comparação `=== undefined`, pois 0 é válido).
  - Item que não é `ScaleMatrix`: nunca casa quando há escala selecionada; sem escala selecionada, segue só a busca.
- Busca: rótulo traduzido do item; se D3 = (b), também título traduzido do grupo.
- Remover grupos sem itens; calcular `shownCount` e `totalCount` (total = itens do schema original).
- Sem filtro ativo, devolver o **mesmo** objeto `schema` (referência), para não recriar a árvore à toa.

### Onda `FE-2` — Componente de filtros e visualização filtrada na tela

- Criar `shared-checklist-filters` com chips (cor, contraste e ícone do catálogo), chip **Não respondido**, contagens, atalho **Só limites rígidos**, busca com botão de limpar, contador `Exibindo X de Y itens` e **Limpar filtros**.
- Integrar na `shared-checklist-page`, inclusive quando `partnerExportBlocked()`.
- Debounce de 150–200 ms da busca (com `DestroyRef` para limpar o temporizador).
- Prévia visível passa a receber `visibleSchema()`; estado vazio com **Limpar filtros**.
- Ocultar perfil visível quando `isFiltered()` (D4).
- Acessibilidade: `aria-pressed`, `role="group"`, `aria-live="polite"`.

### Onda `FE-3` — Impressão filtrada

- Adicionar `#printFilteredContainer` fora da tela, renderizado apenas quando `!partnerExportBlocked() && isFiltered()`, com:
  - faixa de contexto (`sharedPrintFilteredBanner` + escalas + busca + contagem);
  - `app-full-grid-preview` com `[schema]="visibleSchema()"`, `[answers]="answers()"`, `[layout]="selectedLayout()"`, `[printMode]="true"`;
  - perfil somente se `!isFiltered()` (na prática, não aparece nesse contêiner quando há filtro).
- `@media print`:
  - quando o novo contêiner existe (classe no host, ex.: `.shared-page--filtered-print`), esconder `#pngCaptureContainer`/`.shared-page__offscreen-host` e mostrar `#printFilteredContainer`;
  - esconder `app-shared-checklist-filters` e o estado vazio;
  - sem filtro, manter exatamente as regras atuais.
- `onPrint()`: se `isFiltered()` e `shownCount === 0`, não chamar `window.print()` e avisar (`sharedFiltersPrintEmpty`). A mesma regra vale para `Ctrl+P`/`Cmd+P`? Opcional: como o navegador controla esse atalho, o estado vazio impresso deve ao menos mostrar a faixa e a mensagem de vazio.
- `allowPartnerExport === false`: nada do novo contêiner é renderizado; bloqueios atuais intactos.
- Rótulo **Imprimir filtrado** via `printLabel` quando `isFiltered()` (D5).

### Onda `FE-4` — i18n, testes e verificação

- Adicionar as chaves nos 3 idiomas (`pt-BR`, `en-US`, `es-ES`), reaproveitando `scales.*` e `ui.notAnswered`.
- Completar testes Jest.
- Rodar `npm test` (ou o script Jest do projeto), lint e build.
- Verificação manual: imprimir/pré-visualizar impressão nos layouts Moderno e Clássico, com e sem filtro, e baixar PNG/PDF com filtro ativo para confirmar que saem completos.

---

## 5. Estratégia de Testes Unitários (Jest)

### 5.1 Funções puras (`shared-checklist-filter.util.spec.ts`)

| Teste | Verificação |
|---|---|
| Busca sem acento | `"sensacao"` encontra "Sensação"; `"CORDA"` encontra "corda"; espaços extras ignorados. |
| Busca por categoria (D3) | Buscar o nome da categoria mostra todos os itens dela. |
| Uma escala | Só **Limite Rígido** retorna itens com nível 1. |
| Combinação de escalas (OU) | **Limite Rígido** + **Limite Flexível** retorna a união. |
| Busca E escalas | `"corda"` + **Limite Rígido** retorna só a interseção. |
| Papéis duplos | Item com principal = Gosto e secundário = Limite Rígido **aparece** no filtro **Limite Rígido**. |
| Papel único | Item `general` usa só `primaryScale`; `secondaryScale` residual é ignorado. |
| Nível 0 vs não respondido | Nível 0 casa com "Não se aplica"; `undefined` casa com "Não respondido"; um não casa com o outro. |
| Perguntas sem escala | `SingleChoice`, `MultipleChoice` e `RestrictedText` somem quando há escala selecionada; aparecem com busca compatível quando não há escala. |
| Categorias vazias | Grupo sem itens visíveis é removido. |
| Sem filtro | Retorna o schema original por referência e `isFiltered = false`. |
| Contagens | `countItemsByScale` usa a mesma regra de papéis do filtro. |

### 5.2 Página compartilhada (`shared-checklist-page.component.spec.ts`)

| Teste | Verificação |
|---|---|
| Prévia filtrada | Com filtro, a prévia visível recebe o schema filtrado. |
| PNG completo | Com filtro ativo, `#pngCaptureContainer` continua com todos os itens e grupos, e `onExportPng` captura esse elemento. |
| PDF/CSV/XLSX completos | Com filtro ativo, `flatten` é chamado com o schema e as respostas completos. |
| Impressão filtrada | Com filtro, `#printFilteredContainer` existe, contém só o subconjunto e a faixa de contexto; sem filtro, não existe. |
| Impressão vazia | Resultado vazio não chama `window.print()`. |
| `allowPartnerExport === false` | Filtros aparecem e funcionam na tela; nenhum alvo de impressão é renderizado; `onPrint` continua sem efeito; `Ctrl+P` continua cancelado. |
| Objetos originais | `schema()` e `answers()` permanecem iguais antes e depois de filtrar. |
| Sem persistência | Filtrar não altera a URL nem grava em `localStorage`. |
| Sem telemetria de filtro | Nenhum `trackEvent` é disparado ao filtrar ou buscar. |

### 5.3 Componente de filtros (`shared-checklist-filters.component.spec.ts`)

- Alternância de chips e `aria-pressed`.
- Atalho **Só limites rígidos** seleciona apenas o nível 1 e desfaz no segundo clique.
- **Limpar filtros** e **Limpar busca** emitem os eventos esperados.
- Contador e estado vazio renderizados com os textos traduzidos.

---

## 6. Critérios de Aceite

1. Na página do link compartilhado, é possível filtrar por uma ou mais escalas (incluindo **Não respondido**) e/ou buscar pelo nome da prática, sem diferenciar maiúsculas nem acentos.
2. O atalho **Só limites rígidos** mostra, em 1 clique, apenas as práticas com **Limite Rígido (Não)** em qualquer papel.
3. Um **Limite Rígido** marcado só no papel secundário nunca fica escondido no filtro **Limite Rígido**.
4. Busca e escalas se combinam por **E**; várias escalas se combinam por **OU**.
5. Categorias sem resultado somem; resultado vazio mostra mensagem amigável com **Limpar filtros**.
6. Com filtro ativo, **Imprimir** (e a impressão do navegador) gera apenas o subconjunto filtrado, com a faixa `Visualização filtrada · … · Exibindo X de Y itens`.
7. Os controles de filtro não aparecem no papel.
8. PDF, PNG, CSV e XLSX continuam exportando o checklist **completo**, mesmo com filtro ativo.
9. Com `allowPartnerExport === false`, a impressão e as exportações continuam bloqueadas, e o filtro na tela funciona.
10. As telas do dono (`checklist-page`, `export-page`) não mudam.
11. Textos disponíveis em `pt-BR`, `en-US` e `es-ES`.
12. Nenhum filtro, busca ou contagem é enviado ao backend, à telemetria ou a serviço externo, nem gravado na URL ou no armazenamento do navegador.

---

## 7. Critérios de Pronto (Definition of Done)

- Decisões D1–D5 validadas pelo PO.
- Código no padrão Angular 22: standalone, `OnPush`, signals/computed, componente de filtros Dumb 4+1.
- Testes Jest novos passando e suíte existente da `shared-checklist-page` sem regressão.
- Lint e build sem erros.
- Verificação manual de impressão nos dois layouts e de exportações completas com filtro ativo.
