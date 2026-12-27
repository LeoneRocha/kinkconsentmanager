# Filtros e Impressão Filtrada no Link de Compartilhamento — Levantamento Funcional e Técnico

> **Feature:** Permitir que quem abre o **link de compartilhamento** do KCM filtre as práticas por **escalas** (ex.: só **Limite Rígido**) e/ou por **busca pelo nome da prática**, e **imprima apenas o resultado filtrado**.
> **Status:** Levantamento inicial (para validação do PO; nenhuma alteração de código-fonte realizada)
> **Data:** 26/12/2026
> **Pasta da Feature:** `docs/Features/FiltrosImpressaoCompartilhamento/`
> **Escopo analisado:** `frontend/src/app/features/checklist/pages/shared-checklist-page/`, `frontend/src/app/shared/components/full-grid-preview/`, `frontend/src/app/shared/components/profile-interests-preview/`, `frontend/src/app/features/export/components/export-actions-toolbar/`, `frontend/src/app/core/models/`, `frontend/src/assets/schemas/` e `frontend/src/assets/i18n/` (somente leitura)
> **Idiomas suportados:** `pt-BR`, `en-US` e `es-ES`
> **Privacidade:** 100% client-side, sem enviar filtros, buscas ou contagens para backend, telemetria ou serviço externo
> **Plano de implementação:** `PLANO_IMPLEMENTACAO_FRONTEND.md` (mesma pasta)

---

## 1. Objetivo e Caso de Uso Principal

Hoje, quem recebe um link de compartilhamento vê o checklist inteiro (51 itens na Edição Mínima, 185 na Edição Completa) e, se quiser saber rapidamente **"o que não pode"**, precisa percorrer todas as categorias procurando as células vermelhas de **Limite Rígido (Não)**.

**Caso de uso principal:** a pessoa que recebeu o link marca o chip **Limite Rígido (Não)**, vê na tela somente as práticas em que o dono do checklist marcou esse limite e clica em **Imprimir** para levar no papel apenas esse recorte.

**Casos secundários:**

- Combinar escalas, por exemplo **Limite Rígido** + **Limite Flexível**, para ver tudo o que tem alguma restrição.
- Buscar pelo nome da prática (ex.: `corda`, `venda`) para achar rapidamente um item específico.
- Combinar busca e escala (ex.: busca `corda` + **Limite Rígido**) para responder "quais práticas com corda são limite rígido?".
- Ver o que ficou **Não respondido** antes de conversar com o dono do checklist.

---

## 2. Escopo Fechado (Regra Explícita do Usuário)

| Item | Nesta feature |
|---|---|
| Visualização na tela da página compartilhada (`shared-checklist-page`) com filtros | **Afeta** (passa a mostrar o subconjunto filtrado) |
| Fluxo de **Impressão** (botão **Imprimir** e `window.print()`, inclusive `Ctrl+P` / `Cmd+P`) | **Afeta** (imprime somente o subconjunto filtrado, com faixa de contexto) |
| Exportação para **PDF** | **Não altera** (continua com o checklist completo) |
| Exportação para **imagem/PNG** | **Não altera** (continua com o checklist completo) |
| Exportação para **CSV** e **XLSX** | **Não altera** (continua com o checklist completo) |
| Tela de criação, edição e exportação do **dono** do checklist (`checklist-page`, `export-page`) | **Não altera** |
| Backend / API de compartilhamento | **Não altera** (nenhum endpoint, campo ou payload novo) |

> **Observação técnica importante (ver seção 3.2):** hoje a impressão e a captura do PNG usam **o mesmo elemento** fora da tela. Para filtrar só a impressão sem afetar o PNG, será necessário separar o alvo de impressão do alvo de captura de imagem.

---

## 3. Diagnóstico Real da `shared-checklist-page`

### 3.1 Arquivos reais encontrados

| Peça | Arquivo real | Papel atual |
|---|---|---|
| Página pública do link | `features/checklist/pages/shared-checklist-page/shared-checklist-page.component.{ts,html,scss}` (+ `.spec.ts`, `index.ts`) | Carrega o checklist pelo token GUID da rota, escolhe o catálogo da edição do link (`versionType`, ausente = Mínima), permite alternar **Moderno**/**Clássico** e oferece exportação. `OnPush`, standalone, signals. |
| Pré-visualização | `shared/components/full-grid-preview/full-grid-preview.component.{ts,html,scss}` | Componente Dumb 4+1 que renderiza os layouts `modern` e `classic` a partir de `schema`, `answers` e `texts`. Inputs: `layout`, `printMode`, `expiresAtLabel`, `expiresAtValue`. **Não possui hoje nenhum input de filtro ou de lista de itens visíveis.** |
| Seção de perfil | `shared/components/profile-interests-preview/profile-interests-preview.component.{ts,html,scss}` | Exibe a seção de interesses do perfil abaixo do checklist quando o compartilhamento inclui perfil. Na impressão, começa em **nova página** (`break-before: page`). |
| Barra de ações | `features/export/components/export-actions-toolbar/export-actions-toolbar.component.{ts,html}` | Botões **Baixar em imagem**, **Baixar PDF**, XLSX, CSV e **Imprimir** (`printSummary`). É compartilhada com a `export-page` do dono, então **não deve ser alterada** nesta feature (ou só com inputs opcionais neutros). |
| Proteção de conteúdo | `shared/directives/content-protection.directive.ts` | Quando `allowPartnerExport === false`, bloqueia cópia, menu de contexto e arraste na prévia visível. |
| Serviços de exportação | `features/export/services/{checklist-flatten,png-export,pdf-export,csv-export,xlsx-export}.service.ts` | Usados pelos botões de PDF, PNG, CSV e XLSX a partir de `schema()` e `answers()` completos. |

### 3.2 Como a impressão funciona hoje

1. O botão **Imprimir** da barra dispara `(printChecklist)` → `SharedChecklistPageComponent.onPrint()`.
2. `onPrint()` retorna sem fazer nada se `partnerExportBlocked()`, se não houver schema ou se houver outra exportação em andamento (`busyFormat() !== null`).
3. Caso contrário, troca temporariamente `document.title` por `kink-consent-shared-{modern|classic}-{AAAA-MM-DD}` (nome sugerido do PDF ao "Salvar como PDF"), chama `window.print()` e restaura o título.
4. **Não existe** tratamento de `beforeprint`/`afterprint` na página.
5. No HTML existem **duas** renderizações do checklist quando a exportação é permitida:
   - **Prévia visível** (`.shared-page__preview`): `app-full-grid-preview` com `[printMode]="false"` e `app-profile-interests-preview` com `[printMode]="false"`, dentro de um contêiner com `[appContentProtection]`.
   - **Contêiner fora da tela** (`.shared-page__offscreen-host` → `#pngCaptureContainer`): `app-full-grid-preview` com `[printMode]="true"` e `app-profile-interests-preview` com `[printMode]="true"`. Esse contêiner é **ao mesmo tempo** a superfície capturada pelo PNG (`pngCaptureContainer()`) e **o conteúdo que aparece na impressão**.
6. `@media print` em `shared-checklist-page.component.scss` (linhas 325–362):
   - esconde `__header`, `__step-section`, `__status`, `__export-blocked-notice`, `__preview` e `__preview-heading`;
   - transforma `__offscreen-host` em `position: static`, largura 100%, visível;
   - deixa `__capture-surface` com largura 100% e fundo branco.
7. Quando `allowPartnerExport === false`:
   - `partnerExportBlocked = computed(() => this.sharedMeta()?.allowPartnerExport === false)`;
   - a etapa de exportação (barra com **Imprimir**) não é renderizada (`@if (!partnerExportBlocked())`);
   - o contêiner fora da tela **não é renderizado**;
   - aparece o aviso `sharedExportBlockedNotice` na tela e, **somente na impressão**, `__print-blocked-notice` (`sharedPrintBlockedNotice`);
   - `Ctrl+P` / `Cmd+P` (e variações com Shift/Alt) são interceptados em `onDocumentKeyDown` e cancelados;
   - `onExportPng`, `onExportPdf`, `onExportCsv`, `onExportXlsx` e `onPrint` retornam cedo.

**Consequência para a feature:** se o filtro for aplicado ao `#pngCaptureContainer`, o **PNG também sairia filtrado**, o que viola o escopo. A proposta (seção 6) é criar um **alvo de impressão próprio**, alimentado pelo subconjunto filtrado, e manter o `#pngCaptureContainer` com o checklist completo.

### 3.3 Layouts na página compartilhada

- `selectedLayout` começa em `'modern'` e aceita `?layout=classic` ou `?layout=modern` na URL.
- **Moderno:** grupos empilhados em 1 coluna (`flex-direction: column`), com legenda em `app-legend-bar`.
- **Clássico:** grupos em colunas CSS (`column-count` de 1 a 4 conforme a largura), com legenda em bolinhas.
- Os filtros devem funcionar **nos dois layouts**, sem mudar o layout escolhido.

### 3.4 Escalas reais do KCM

`ChecklistScaleLevelType` (`core/models/enums/checklist-scale-level-type.ts`) e cores do catálogo (`assets/schemas/checklist-v1.json` e `checklist-v1-complete.json`, idênticas):

| Nível | Enum | Cor | Contraste | Ícone | `pt-BR` | `en-US` | `es-ES` |
|---|---|---|---|---|---|---|---|
| 0 | `NotApplicable` | `#546E7A` | `#FFFFFF` | `fa-circle-minus` | Não se aplica / Não responder | N/A / Prefer not to answer | No aplica / No responder |
| 1 | `HardLimit` | `#D32F2F` | `#FFFFFF` | `fa-ban` | Limite Rígido (Não) | Hard Limit (No) | Límite Rígido (No) |
| 2 | `SoftLimit` | `#F57C00` | `#111827` | `fa-triangle-exclamation` | Limite Flexível (Ressalvas) | Soft Limit (With caveats) | Límite Flexible (Con reservas) |
| 3 | `Curious` | `#FBC02D` | `#111827` | `fa-compass` | Interesse / Curiosidade | Interested / Curious | Interés / Curiosidad |
| 4 | `Enjoy` | `#388E3C` | `#FFFFFF` | `fa-circle-check` | Gosto | Enjoy | Me gusta |
| 5 | `Favorite` | `#7B1FA2` | `#FFFFFF` | `fa-heart` | Favorito | Favorite | Favorito |
| — | *(sem resposta: `undefined`)* | — | — | — | Não respondido | Not entered | Sin respuesta |

Rótulos em `assets/i18n/common/{pt-BR,en-US,es-ES}.json` → `scales.*` e `ui.notAnswered`.

Pontos de atenção:

- **O nível 0 (`NotApplicable`) é uma resposta válida**, não ausência. O próprio código comenta que a ausência deve ser checada por `=== undefined`, nunca por valor falsy. Portanto, **"Não se aplica / Não responder" (0)** e **"Não respondido" (`undefined`)** são estados diferentes e devem ser chips diferentes.
- O schema admite `scaleSets` e escalas próprias por item (`item.scales`), embora os catálogos atuais não usem. Os chips devem ser montados a partir de `resolveOrderedScales(schema.scales)`, e não de uma lista fixa, para continuar funcionando se o catálogo mudar.

### 3.5 Tipos de pergunta e papéis

`ChecklistQuestionType` (`core/models/enums/checklist-question-type.ts`):

| Tipo | Valor | Edição Mínima (51 itens) | Edição Completa (185 itens) | Tem escala? |
|---|---|---|---|---|
| `SingleChoice` | 0 | 0 | 9 | Não |
| `MultipleChoice` | 1 | 4 | 8 | Não |
| `RestrictedText` | 2 | 2 | 2 | Não (texto livre) |
| `ScaleMatrix` | 3 | 45 | 166 | Sim |

- Perguntas sem escala podem ter **recusa** (`ChecklistOptOutType`: `NotApplicable = 0`, `PreferNotToAnswer = 1`), exibida com `optOutNotApplicableLabel` / `optOutPreferNotLabel`.
- **Papéis duplos:** nenhum item declara `dualRole` próprio; o papel duplo vem do grupo (`defaultDualRole`). Na Edição Completa, 10 dos 14 grupos são de papel duplo; ficam com papel único (`general` = "Geral") os grupos `grp_safety_health`, `grp_preferred_materials_tools`, `grp_attraction_fantasy` e `grp_group_exhibition`.
- **Pares de papéis reais** (`ChecklistRolePairType` e `common/*.json` → `roles`):

| Par | `pt-BR` | `en-US` | `es-ES` |
|---|---|---|---|
| `giving_receiving` | Dar / Receber | Giving / Receiving | Dar / Recibir |
| `dominant_submissive` | Top / Bottom | Top / Bottom | Top / Bottom |
| `self_partner` | Em Mim / Em Parceiro(a/e) | Self / Partner | En Mí / En Pareja |
| `general` | Geral | General | General |

> Ou seja, "Em Mim" / "Em Parceiro(a/e)" é **apenas um** dos pares. A regra de papéis precisa valer para **principal** (`primaryScale`) e **secundário** (`secondaryScale`), quaisquer que sejam os rótulos do grupo.

### 3.6 Busca existente no projeto

- A busca do preenchimento (`checklist-state.service.ts` → `filteredGroups`) compara `trim().toLowerCase()` com o ID e o rótulo do item, **sem remover acentos**, e já remove grupos vazios.
- O glossário (`glossary.service.ts` → `normalizeGlossarySearchText`) já normaliza com `normalize('NFD')`, remove diacríticos (`/[\u0300-\u036f]/g`), aplica `toLowerCase()` e `trim()`. **Essa é a referência recomendada** para a busca sem acento desta feature.

### 3.7 Chaves i18n existentes relacionadas

Arquivo `assets/i18n/pages/checklist/shared/{pt-BR,en-US,es-ES}.json` (carregado pelo `composite-translate.loader.ts`):

| Chave | `pt-BR` |
|---|---|
| `sharedPageTitle` | Checklist Compartilhado |
| `sharedPageReadOnlyBadge` | Visualização somente leitura |
| `sharedPageSubtitle` | Escolha entre Visualização Moderna ou Clássica para ler ou exportar as preferências compartilhadas (salvamento indisponível neste modo). |
| `sharedPageSubtitleReadOnly` | Escolha entre Visualização Moderna ou Clássica para ler as preferências compartilhadas. |
| `sharedStyleStepTitleReadOnly` | Escolha o estilo de leitura |
| `sharedExportBlockedNotice` | Quem compartilhou este checklist escolheu não permitir exportar, imprimir ou copiar. |
| `sharedPrintBlockedNotice` | A impressão deste checklist foi desligada por quem o compartilhou. |
| `sharedExpiresAtLabel` / `sharedExpiresCountdown` | Expira em / ({{days}}d {{hours}}h restantes) |

Outras chaves reaproveitáveis: `printSummary` ("Imprimir", em `pages/export`), `ui.notAnswered`, `scales.*`, `roles.*`, `legendTitle` (em `common`). **Não existem** hoje chaves de filtro ou busca na página compartilhada.

---

## 4. Regras Funcionais dos Filtros

### 4.1 Painel de filtros

- Novo componente `<app-shared-checklist-filters>` exibido **somente quando `status() === 'ready'`**, acima da prévia (sugestão: entre a etapa de estilo e a prévia; ver D5).
- Disponível **mesmo quando `allowPartnerExport === false`**, porque filtrar a leitura na tela não é exportar, imprimir nem copiar.
- Conteúdo: chips de escala, atalho **Só limites rígidos**, campo de busca, contador de resultados e botão **Limpar filtros**.

### 4.2 Filtro por escalas (multi-seleção)

1. Um chip por escala do schema, na ordem de `resolveOrderedScales(schema.scales)`, usando a **cor real** (`scale.color`), o contraste (`scale.contrastColor`) e o ícone (`scale.icon`) do catálogo.
2. Chip adicional **Não respondido** (estado `undefined`), com visual neutro igual ao da legenda (bolinha vazia).
3. Cada chip mostra a contagem de itens que ele traria, por exemplo `Limite Rígido (Não) (12)`. A contagem usa a **mesma regra de papéis** do filtro (seção 4.4) e respeita a busca atual, para o número bater com o resultado.
4. Chips são botões de alternância com `aria-pressed`; selecionar vários combina em **OU**.
5. Chip com contagem 0 continua visível, porém desabilitado (ou com estilo esmaecido), para não sumir da interface.
6. **Atalho rápido:** botão **Só limites rígidos** que seleciona apenas `HardLimit` (1) e limpa as demais escalas, em 1 clique. Clicar de novo desfaz.
7. Nenhum chip selecionado = **sem filtro de escala** (mostra tudo).

### 4.3 Busca pelo nome da prática

1. Campo de texto com ícone de lupa, rótulo acessível e botão **Limpar busca** (×) quando houver texto.
2. Normalização **sem diferenciar maiúsculas/minúsculas e sem acentos**: `normalize('NFD')` + remoção de `[\u0300-\u036f]` + `toLowerCase()` + `trim()`, igual a `normalizeGlossarySearchText`. Assim, `sensacao` encontra "Sensação" e `CORDA` encontra "corda".
3. Compara com o **rótulo traduzido da prática** no idioma atual (`texts.items[item.id].label`). Opcionalmente também com o **título da categoria** (`texts.groups[group.id].title`): se a categoria casar, todos os itens dela passam na busca (ver D3).
4. Debounce leve de **150–200 ms** entre a digitação e a aplicação, para evitar recálculo a cada tecla em listas de 185 itens.
5. A busca **não** é gravada na URL, em `localStorage` nem enviada a lugar nenhum.

### 4.4 Combinação dos filtros

**Regra geral:** resultado = **Busca E Escalas**; entre várias escalas selecionadas, **OU**.

```text
itemVisivel = passaNaBusca(item) E passaNasEscalas(item)
passaNasEscalas(item) = nenhuma escala selecionada OU alguma escala selecionada casa com o item
```

#### 4.4.1 Tratamento dos dois papéis (principal / secundário)

- **Regra padrão (recomendada): "Qualquer papel".** Um item `ScaleMatrix` entra se **o papel principal OU o papel secundário** tiver uma das escalas selecionadas.
  - Motivo de segurança: um **Limite Rígido** marcado em qualquer papel **nunca pode ficar escondido** quando o filtro é "Limite rígido".
  - Em grupos de papel único (`general`), só existe `primaryScale`.
- **Papel secundário em item de papel único** é ignorado.
- **Seletor opcional de papel** (`Qualquer` / `Papel principal` / `Papel secundário`) fica como decisão em aberto (D1). Os rótulos devem ser genéricos, porque os pares variam (Dar/Receber, Top/Bottom, Em Mim/Em Parceiro(a/e)).

#### 4.4.2 "Não respondido" e "Não se aplica"

| Chip | Casa quando |
|---|---|
| **Não se aplica / Não responder** (nível 0) | Algum papel considerado tem `primaryScale`/`secondaryScale` `=== 0`. |
| **Não respondido** | Em item `ScaleMatrix`: algum papel considerado está `undefined`. Em item de papel duplo, basta um dos dois papéis estar sem resposta (coerente com "qualquer papel"). |

#### 4.4.3 Perguntas que não são de escala

| Situação | Comportamento proposto |
|---|---|
| **Só busca ativa** (nenhuma escala selecionada) | Perguntas `SingleChoice`, `MultipleChoice` e `RestrictedText` aparecem se o nome (ou a categoria, se D3 permitir) casar com a busca. |
| **Alguma escala selecionada** | Perguntas sem escala são **ocultadas**, porque não têm escala para comparar. Isso vale mesmo que a busca case com o nome delas. |
| Pergunta sem escala com recusa (`optOut`) | Continua sendo pergunta sem escala: aparece só quando não há filtro de escala e a busca casa. A recusa **não** é tratada como escala 0 no filtro (ver D2). |

#### 4.4.4 Seção de perfil / interesses

- `app-profile-interests-preview` não é uma lista de práticas e não tem escala.
- **Proposta:** com **qualquer filtro ativo**, ocultar a seção de perfil tanto na tela filtrada quanto na impressão filtrada, para o recorte conter só o que foi filtrado. Sem filtro, mantém o comportamento atual (ver D4).

#### 4.4.5 Categorias vazias e estado vazio

1. Categoria sem nenhum item visível **some** da tela e da impressão (mesmo padrão de `filteredGroups` no preenchimento).
2. Contador sempre visível: `Exibindo {{shown}} de {{total}} itens`.
3. Se nada casar, exibir estado vazio amigável: **"Nenhuma prática corresponde aos filtros."** + botão **Limpar filtros**.
4. Com resultado vazio, o botão **Imprimir** fica desabilitado ou, ao ser acionado, mostra aviso e não abre a impressão (evita folha em branco).

#### 4.4.6 Limpar filtros

- **Limpar filtros** zera escalas, busca e seletor de papel (se existir) e volta a mostrar o checklist completo.
- Trocar o layout (Moderno/Clássico) **não** limpa os filtros.
- Recarregar a página volta ao estado sem filtros (nada é persistido).

---

## 5. Comportamento na Impressão Filtrada (`@media print`)

### 5.1 Conteúdo impresso

1. Com filtros ativos, a impressão (botão **Imprimir** ou `Ctrl+P`/`Cmd+P`) contém **exatamente o subconjunto filtrado** exibido na tela, no layout escolhido (Moderno ou Clássico).
2. Sem filtros, a impressão continua **idêntica à atual** (checklist completo + seção de perfil, se houver).
3. O objeto original (`schema()` e `answers()`) **não é alterado**. O filtro gera uma visão derivada; PDF, PNG, CSV e XLSX continuam lendo `schema()`/`answers()` completos e capturando o `#pngCaptureContainer` completo.

### 5.2 Separação entre alvo de impressão e captura de PNG

Como hoje `#pngCaptureContainer` serve ao PNG **e** à impressão (seção 3.2), a proposta é:

| Elemento | Conteúdo | PNG | Impressão |
|---|---|---|---|
| `#pngCaptureContainer` (existente) | Checklist **completo** + perfil | Capturado | **Oculto** em `@media print` |
| `#printFilteredContainer` (novo) | Subconjunto **filtrado** (ou completo, sem filtro) + faixa de contexto quando houver filtro | Não capturado | **Visível** em `@media print` |

- O novo alvo também fica fora da tela (`position: absolute; left: -10000px`) e só aparece em `@media print`.
- Para não duplicar a renderização sem necessidade, o novo alvo pode ser renderizado **somente quando houver filtro ativo**; sem filtro, a impressão segue usando o contêiner atual. Essa otimização é detalhada no plano.
- Alternativa descartada: trocar o conteúdo do `#pngCaptureContainer` durante `beforeprint` e restaurar depois. É frágil (corrida com a captura de PNG, `Ctrl+P` e pré-visualização de impressão) e pode vazar o filtro para o PNG.

### 5.3 Faixa/cabeçalho de contexto na impressão

Quando houver filtro ativo, imprimir no topo da primeira folha uma faixa discreta, por exemplo:

```text
Visualização filtrada · Escalas: Limite Rígido (Não) · Busca: "corda" · Exibindo 12 de 185 itens
```

- Só aparece quando há filtro ativo; sem filtro, nada muda.
- Inclui o seletor de papel apenas se ele existir e não estiver em `Qualquer`.
- Estilo sóbrio: borda fina, fundo claro, texto pequeno, `print-color-adjust: exact` para manter a borda.
- Deixa 100% claro no papel que aquela folha é um **recorte**, e não o checklist inteiro.

### 5.4 Controles ocultos na impressão

- `<app-shared-checklist-filters>`, o estado vazio e o contador da tela recebem `display: none !important` em `@media print`.
- A prévia visível continua oculta na impressão, como hoje.

### 5.5 `allowPartnerExport`

- Se `allowPartnerExport === false`, a impressão **continua bloqueada** exatamente como hoje (sem barra de exportação, sem alvo de impressão, aviso `sharedPrintBlockedNotice` no papel e `Ctrl+P`/`Cmd+P` cancelado).
- O **filtro visual na tela continua funcionando** normalmente nesse modo, pois é apenas leitura.
- O novo alvo de impressão só é renderizado quando `!partnerExportBlocked()`, igual ao contêiner atual.

### 5.6 Privacidade

- Filtros e busca vivem apenas em signals na memória da página.
- Nenhum evento de telemetria novo para filtros ou buscas; o evento existente `export_completed` não recebe termos de busca nem escalas.
- Nada é colocado na URL (query string ou fragmento), evitando vazamento por histórico ou compartilhamento do link filtrado.

---

## 6. Proposta de Arquitetura (resumo)

```text
schema() + answers() + texts()        ← completos, intactos (PDF, PNG, CSV, XLSX)
        │
        ├─► selectedScaleIds(), searchQuery(), roleScope()   ← estado dos filtros (só memória)
        │
        └─► filteredView = computed(...)  → { schema filtrado, answers, shownCount, totalCount, isFiltered }
                 │
                 ├─► prévia visível (tela)
                 └─► #printFilteredContainer (impressão) + faixa de contexto
```

- O filtro pode ser aplicado **ao schema** (removendo itens e grupos que não passam) e repassado ao `app-full-grid-preview` sem alterá-lo, ou por um input novo opcional de itens visíveis. A primeira opção evita mexer no componente usado pelo dono; ver plano.
- As respostas (`answers`) não precisam ser filtradas: itens removidos do schema simplesmente não são renderizados.

---

## 7. UX, Responsividade, Acessibilidade e i18n

### 7.1 UX e responsividade

- **Desktop:** chips em linha com quebra automática; busca à direita; contador e **Limpar filtros** na mesma linha.
- **Celular:** chips com rolagem horizontal ou quebra em várias linhas; busca em largura total; alvos de toque de pelo menos 44 × 44 px.
- Chip selecionado: preenchido com a cor da escala e ícone de check; não selecionado: contorno na cor da escala. A cor **nunca** é o único indicador (há rótulo e ícone).
- O atalho **Só limites rígidos** fica em destaque ao lado dos chips.

### 7.2 Acessibilidade

- Chips como `<button type="button" aria-pressed="true|false">`, agrupados com `role="group"` e `aria-label` do grupo.
- Campo de busca com `<label>` visível ou `aria-label`, `type="search"`.
- Contador e estado vazio em região `aria-live="polite"`, para leitores de tela anunciarem a mudança de resultados.
- Foco visível e navegação completa por teclado; contraste conforme WCAG AA usando `contrastColor` do catálogo nos chips preenchidos.
- Manter o padrão do projeto de `[attr.title]` nos elementos.

### 7.3 Textos sugeridos (`pt-BR`, `en-US`, `es-ES`)

Novas chaves sugeridas em `assets/i18n/pages/checklist/shared/{pt-BR,en-US,es-ES}.json`, dentro de `ui`:

| Chave sugerida | `pt-BR` | `en-US` | `es-ES` |
|---|---|---|---|
| `sharedFiltersTitle` | Filtrar práticas | Filter practices | Filtrar prácticas |
| `sharedFiltersScalesLabel` | Filtrar por escala | Filter by scale | Filtrar por escala |
| `sharedFiltersNotAnswered` | Não respondido | Not entered | Sin respuesta |
| `sharedFiltersOnlyHardLimits` | Só limites rígidos | Only hard limits | Solo límites rígidos |
| `sharedFiltersSearchLabel` | Buscar prática | Search practice | Buscar práctica |
| `sharedFiltersSearchPlaceholder` | Digite o nome da prática | Type the practice name | Escribe el nombre de la práctica |
| `sharedFiltersClearSearch` | Limpar busca | Clear search | Limpiar búsqueda |
| `sharedFiltersClearAll` | Limpar filtros | Clear filters | Limpiar filtros |
| `sharedFiltersShowingCount` | Exibindo {{shown}} de {{total}} itens | Showing {{shown}} of {{total}} items | Mostrando {{shown}} de {{total}} elementos |
| `sharedFiltersEmptyTitle` | Nenhuma prática corresponde aos filtros. | No practices match the filters. | Ninguna práctica coincide con los filtros. |
| `sharedFiltersRoleLabel` | Considerar papel | Consider role | Considerar rol |
| `sharedFiltersRoleAny` | Qualquer papel | Any role | Cualquier rol |
| `sharedFiltersRolePrimary` | Papel principal | Primary role | Rol principal |
| `sharedFiltersRoleSecondary` | Papel secundário | Secondary role | Rol secundario |
| `sharedFiltersPrintEmpty` | Não há itens filtrados para imprimir. | There are no filtered items to print. | No hay elementos filtrados para imprimir. |
| `sharedPrintFilteredBanner` | Visualização filtrada | Filtered view | Vista filtrada |
| `sharedPrintFilteredScales` | Escalas: {{scales}} | Scales: {{scales}} | Escalas: {{scales}} |
| `sharedPrintFilteredSearch` | Busca: "{{query}}" | Search: "{{query}}" | Búsqueda: "{{query}}" |
| `sharedPrintFilteredRole` | Papel: {{role}} | Role: {{role}} | Rol: {{role}} |
| `sharedPrintFilteredButton` | Imprimir filtrado | Print filtered | Imprimir filtrado |

Os rótulos das escalas e de "Não respondido" devem reaproveitar `scales.*` e `ui.notAnswered` já existentes, sem duplicar traduções.

---

## 8. Decisões em Aberto (D1–D5)

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| **D1** | Seletor de papel no filtro de escalas | (a) Sem seletor, sempre "Qualquer papel"; (b) Seletor opcional `Qualquer` / `Papel principal` / `Papel secundário` | **(a)** na primeira entrega, com "Qualquer papel", garantindo que limite rígido em qualquer papel nunca suma. (b) pode vir depois. |
| **D2** | Recusa (`optOut`) em perguntas sem escala | (a) Tratar como pergunta sem escala (oculta quando há filtro de escala); (b) Mapear `optOut = NotApplicable` para o chip "Não se aplica" | **(a)**, por simplicidade e porque recusa não é escala. |
| **D3** | Busca também pelo nome da categoria | (a) Só nome da prática; (b) Nome da prática **ou** da categoria (categoria casando mostra todos os seus itens) | **(b)**, útil para buscar "bondage" ou "impacto". |
| **D4** | Seção de perfil/interesses com filtro ativo | (a) Ocultar na tela filtrada e na impressão filtrada; (b) Manter sempre | **(a)**, para o recorte impresso conter só o que foi filtrado. |
| **D5** | Posição do painel e rótulo do botão | (a) Painel logo acima da prévia; (b) Painel dentro de uma nova etapa recolhível. Botão continua "Imprimir" ou vira "Imprimir filtrado" quando há filtro | **(a)** e trocar o rótulo para **Imprimir filtrado** quando houver filtro ativo. |

---

## 9. Fora de Escopo

- Filtrar PDF, PNG, CSV ou XLSX.
- Filtros na `export-page` ou na `checklist-page` do dono.
- Persistir filtros, compartilhar link já filtrado ou salvar preferências.
- Qualquer mudança no backend ou envio de dados de filtro.
