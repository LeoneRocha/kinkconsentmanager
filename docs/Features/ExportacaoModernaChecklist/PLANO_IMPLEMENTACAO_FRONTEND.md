# Exportação Moderna do Checklist — Plano de Implementação Frontend

> [!IMPORTANT]
> **IMPORTANTE — Correção do PO (27/12/2026)**
>
> O usuário **só escolhe o estilo (Moderna ou Clássica) e baixa**. Não há opções, presets nem escolha de formato, colunas ou qualidade.
>
> **Foram removidos e não devem voltar sem novo pedido do PO:**
> 1. Pôster 2 colunas (WebP)
> 2. PDF A4 em colunas (como preset/cartão)
> 3. Card-Resumo
> 4. Carrossel para mensageiros
> 5. Ajustes avançados (colunas, formato, qualidade, formato do PDF, proporção e entrega)
>
> Também saíram o toggle "Ocultar Não respondido / Não se aplica" (perguntas sem resposta continuam aparecendo), a contagem "Exibindo X de Y", o ZIP e a persistência dessas preferências.
>
> **Comportamento fixo da Moderna** (página de exportação e link compartilhado): prévia em 2 colunas em tela larga (a partir de cerca de 1200 px) e 1 coluna abaixo disso; captura e impressão em 2 colunas; "Baixar em imagem" gera JPEG (`.jpg`) com fundo branco; "Baixar PDF" gera A4 retrato em 2 colunas. A categoria na fronteira das colunas pode ser dividida, com o cabeçalho "(continuação)" e ao menos 2 linhas em cada parte. A Clássica não mudou (PNG, PDF paisagem em 4 colunas, impressão).

> **Stack:** Angular 22 (`@angular/core ^22.3.4`, componentes standalone, signals, `ChangeDetectionStrategy.OnPush`, padrão 4+1) + `@ngx-translate/core ^18.2.0` + Jest `^30.5.2` (`jest-preset-angular`)
> **Pré-requisito:** nenhum pendente; as decisões `D1`–`D6` foram substituídas pela correção do PO de 27/12/2026 (aviso acima)
> **Escopo deste plano:** somente **frontend**. Nenhuma alteração no backend, nenhuma API nova e nenhuma dependência externa carregada por CDN.
> **Pasta da Feature:** `docs/Features/ExportacaoModernaChecklist/`
> **Idiomas suportados:** `pt-BR`, `en-US` e `es-ES`

---

## 1. Estado Atual Verificado no Repositório (`frontend/`)

> **Situação anterior à entrega (histórico).** Descreve o código antes desta feature; o comportamento atual está no aviso do topo.

| Item | Situação atual |
|---|---|
| Prévia moderna/clássica | `shared/components/full-grid-preview/` (4+1, `OnPush`), inputs `schema`, `answers`, `texts`, `layout`, `printMode`, `expiresAtLabel`, `expiresAtValue` |
| Moderna em colunas | Não existe: `.full-grid-preview__groups` é `flex-direction: column` |
| Clássica em colunas | Existe: `column-count` 1/2/3 na tela e 4 em `.full-grid-preview--print.full-grid-preview--classic` |
| Imagem | `features/export/services/png-export.service.ts` com `html-to-image` `toPng`, `pixelRatio` até 2, fundo branco, token `PNG_RENDERER` |
| Captura | `#pngCaptureContainer` fora da tela em `export-page.component.html` e `shared-checklist-page.component.html`; 1200 px (moderna) / 1360 px (clássica) |
| PDF | `pdfmake ^0.3.16` em Web Worker; moderno A4 retrato em 1 coluna; clássico A4 paisagem em 4 colunas com `distributeGroupsIntoColumns` |
| Impressão | `window.print()`; `@media print` com `@page { margin: 10mm; }` e fundo branco em todos os temas |
| Download | `file-download.service.ts` (`downloadDataUrl`, `downloadBlob`; Web Share API no iOS/iPadOS) |
| Bibliotecas | `html-to-image ^1.11.13`, `pdfmake ^0.3.16`. Não há `html2canvas`, `jsPDF`, `pdf-lib` nem biblioteca ZIP |
| i18n | `assets/i18n/pages/export/{pt-BR,en-US,es-ES}.json`, chaves dentro de `ui`; verificação por `npm run check:i18n` |
| Temas | `sober`, `light`, `dark-mono`, `dark-red`; a captura usa `printMode` com paleta clara fixa |

---

## 2. Estrutura de Arquivos Proposta

> **Parcialmente substituída** (Correção do PO de 27/12/2026). O helper de balanceamento ficou em `core/utils/modern-column-balance.helper.ts`; dos arquivos novos sugeridos restam ele e `core/workers/pdf-modern-columns-layout.builder.ts`.

### 2.1 Arquivos existentes a evoluir

| Arquivo | Mudança |
|---|---|
| `shared/components/full-grid-preview/full-grid-preview.component.ts` | Novos inputs `columns: 1 \| 2 \| 3`, `hideUnanswered: boolean`; computed `visibleGroups` (filtro + remoção de categorias vazias), `columnGroups` (balanceamento), `visibilitySummary` (visíveis/total) |
| `shared/components/full-grid-preview/full-grid-preview.component.html` | Grid moderno em colunas (`modernColumns()`), cabeçalho repetido "(continuação)" quando a categoria for dividida, badge "Exibindo X de Y itens" |
| `shared/components/full-grid-preview/full-grid-preview.component.scss` | Estilos do grid em 2/3 colunas, ajustes de fonte/etiquetas por coluna, regras `@media print` de quebra |
| `shared/components/full-grid-preview/full-grid-preview.component.spec.ts` | Casos de colunas, filtro, continuação e badge |
| `features/export/pages/export-page/export-page.component.{ts,html,scss}` | Estado das opções de exportação, presets, repasse das opções à prévia e à captura, largura da superfície por número de colunas, impressão em colunas |
| `features/checklist/pages/shared-checklist-page/shared-checklist-page.component.{ts,html,scss}` | Mesmas opções na página compartilhada, respeitando `partnerExportBlocked` |
| `features/export/services/png-export.service.ts` | Generalizar para `ImageExportService` (ou estender) com formato `png \| webp \| jpeg`, qualidade e fallback; manter `resolvePngPixelRatio` |
| `features/export/services/file-download.service.ts` | Conferir MIME `image/webp`/`image/jpeg` no compartilhamento iOS; suporte a múltiplos arquivos se o carrossel usar Web Share |
| `features/export/services/pdf-export.service.ts`, `core/workers/pdf-document.builder.ts`, `core/workers/background-task-worker.types.ts` | Opções de colunas, formato de página e filtro repassadas ao worker; novo layout moderno em colunas |
| `core/models/export-config.model.ts` | `ExportFormat` ganha `'webp' \| 'jpeg'`; tipos de opções de exportação |
| `assets/i18n/pages/export/{pt-BR,en-US,es-ES}.json` | Novas chaves (tabela da seção 3 do levantamento) |
| `src/styles.scss` | Apenas se for necessário `@page size` global; preferir regra local da página de exportação |

### 2.2 Novos arquivos sugeridos

| Arquivo | Responsabilidade |
|---|---|
| `core/models/export-options.model.ts` | `ExportColumnCount = 1 \| 2 \| 3`, `ExportImageFormat = 'png' \| 'webp' \| 'jpeg'`, `ExportPdfPageFormat = 'a4-portrait' \| 'a4-landscape' \| 'mobile'`, `ExportPreset`, `ExportVisualOptions` |
| `shared/components/full-grid-preview/modern-column-balance.helper.ts` (+ `.spec.ts`) | Peso estimado por categoria, distribuição sequencial (inspirada em `distributeGroupsIntoColumns`), partição linear ótima e divisão de categorias longas com continuação |
| `shared/components/full-grid-preview/preview-visibility.helper.ts` (+ `.spec.ts`) | Regra de "sem resposta / não se aplica" por tipo de pergunta e contagem visível/total |
| `features/export/components/export-options-panel/` (4+1) | Presets rápidos + ajustes avançados colapsáveis; Dumb, recebe opções por `input()` e emite `output()` |
| `features/export/services/image-format.helper.ts` (+ `.spec.ts`) | Detecção de codificação WebP (`blob.type === 'image/webp'`), fallback, extensão e MIME |
| `features/export/services/summary-card-export.service.ts` | Monta e captura o Card-Resumo |
| `features/export/components/export-summary-card/` (4+1) | Card-Resumo: destaques Favorito/Gosto, limites rígidos opcionais, barras por categoria |
| `features/export/components/export-carousel-card/` (4+1) | Card do carrossel (1080 × 1350 ou 1080 × 1920) com numeração |
| `features/export/services/carousel-export.service.ts` | Divide categorias em cards, captura cada card, entrega em lote |
| `features/export/utils/zip-store.util.ts` (+ `.spec.ts`) | ZIP store-only client-side (se D6 aprovar lote em ZIP) |
| `core/workers/pdf-modern-columns-layout.builder.ts` (+ `.spec.ts`) | PDF moderno em 2/3 colunas, A4 retrato/paisagem e formato celular |

---

## 3. Ondas de Implementação (`FE-1` a `FE-5`)

### Onda `FE-1` — Modelos, filtro de visibilidade e balanceamento de colunas

> **Parcialmente cancelada:** ficou só o balanceamento em 2 colunas; sem `export-options.model` nem filtro de visibilidade.
**Objetivo:** lógica pura, testável, sem UI.

1. Criar `export-options.model.ts` com os tipos da seção 2.2 e valores padrão conforme `D1`, `D2` e `D4`.
2. `preview-visibility.helper.ts`:
   - `isRowHiddenWhenUnanswered(row)` conforme a tabela 2.2.1 do levantamento;
   - dois papéis: oculta só se **ambos** os lados forem `undefined` ou `NotApplicable` (0);
   - ausência sempre comparada com `=== undefined`;
   - recusas `optOut` de escolha/texto tratadas como "não se aplica / prefiro não responder";
   - remove categorias sem linhas visíveis e devolve `{ visible, total }`.
3. `modern-column-balance.helper.ts`:
   - `estimateGroupWeight(group, columnWidth)`;
   - `distributeGroupsIntoColumns` sequencial + refinamento por partição linear ótima;
   - divisão de categoria longa (> ~45% do peso total) entre linhas, marcando `continuation: true` no segundo pedaço;
   - 1 coluna devolve a lista original (comportamento atual intacto).
4. Testes Jest cobrindo Edição Mínima (51/9) e Completa (185/14), inclusive grupos de 2 e 23 itens.

### Onda `FE-2` — Grid moderno em colunas e toggle na prévia (PRIORIDADE)

> **Parcialmente cancelada:** 2 colunas fixas; sem inputs `columns`/`hideUnanswered`, painel, toggle ou contagem.
**Objetivo:** a quebra em colunas na prévia, na imagem e na impressão.

1. `FullGridPreviewComponent`: inputs `columns` e `hideUnanswered`; computed `visibleGroups`, `modernColumns` e `visibilitySummary`.
2. Template: quando `layout() === 'modern'` e `columns() > 1`, renderizar `modernColumns()` como colunas lado a lado (flex/grid), cada uma com suas categorias; manter o template atual quando `columns() === 1`.
3. Cabeçalho, `app-legend-bar` e rodapé/badge fora do grid, em largura total.
4. SCSS: larguras por coluna, etiquetas sem corte (`overflow-wrap: anywhere` já existe), fonte mínima de 12 px CSS em 3 colunas; tokens de tema na prévia; paleta clara de `printMode` mantida na captura.
5. Superfície de captura: largura 1200 px (1 coluna), 1600 px (2), 2100 px (3), via classe no contêiner das duas páginas.
6. Medição real opcional: após renderizar, medir alturas das categorias na captura e redistribuir antes do `toPng`.
7. Impressão: `@media print` com `break-inside: avoid` nas categorias pequenas, quebra entre linhas nas longas, `break-after: avoid` em títulos e cabeçalhos de papéis; orientação conforme `D3`.
8. Painel `export-options-panel` com o seletor de colunas e o toggle, com contagem imediata "Exibindo X de Y itens".
9. Regressão: a Visualização Clássica não muda (contrato de 4 colunas na impressão preservado).

### Onda `FE-3` — Formatos WebP/JPEG e PDF moderno em colunas

> **Substituída:** imagem JPEG fixa (sem WebP ou fallback) e PDF somente A4 retrato em 2 colunas, que substitui o antigo PDF moderno de 1 coluna.
1. Generalizar o serviço de imagem:
   - `toCanvas` + `canvas.toBlob(mime, quality)`;
   - qualidade padrão 0,88 (faixa 0,85–0,90);
   - JPEG: fundo sólido branco antes de desenhar;
   - fallback quando WebP não é codificado (verificar `blob.type`);
   - manter limites do iOS e o erro `exportEmptyImageError`;
   - nome de arquivo com a extensão correta.
2. PDF com `pdfmake` (sem dependência nova):
   - `pdf-modern-columns-layout.builder.ts` com 2 colunas em A4 retrato, 3 em A4 paisagem e formato celular vertical paginado (1–2 colunas, fonte ≥ 11 pt, "Página X/Y");
   - reaproveitar a estratégia de balanceamento da `FE-1`;
   - aplicar o filtro de itens ocultos e o badge;
   - manter intactos o PDF moderno atual (1 coluna) e o contrato do PDF clássico.
3. Impressão nativa continua disponível como caminho alternativo para "Salvar como PDF".

### Onda `FE-4` — Card-Resumo, Carrossel, i18n e temas

> **Substituída pela Correção do PO de 27/12/2026** (aviso no topo). Mantida apenas como histórico: onda cancelada.
1. `export-summary-card` (4+1): destaques Favorito/Gosto, limites rígidos ocultos por padrão com toggle "Incluir limites rígidos", barras por categoria em HTML/SVG inline, rodapé com o endereço do KCM; saída 1080 × 1350.
2. `export-carousel-card` (4+1) + `carousel-export.service.ts`: 1–2 categorias por card, numeração `1/N`, formato 4:5 ou 9:16, pula categorias vazias.
3. Download em lote conforme `D6`: downloads sequenciais, ZIP store-only próprio ou Web Share com vários arquivos no iOS.
4. Presets rápidos no painel: *Pôster 2 colunas (WebP)*, *PDF A4 em colunas*, *Card-Resumo*, *Carrossel para mensageiros*; ajustes avançados colapsáveis.
5. i18n: adicionar todas as chaves em `pt-BR`, `en-US` e `es-ES` e rodar `npm run check:i18n`.
6. Temas: prévia, painel e cards respeitam `sober`, `light`, `dark-mono`, `dark-red`; arquivos gerados seguem `D5` (padrão claro).
7. Persistir apenas preferências de layout em `localStorage` (nunca respostas).

### Onda `FE-5` — Testes automatizados e verificação de qualidade

> **Ajustada:** não se aplicam as verificações de 1/3 colunas, paisagem, Card-Resumo e Carrossel.
1. `npm test` (Jest) com todos os specs novos e existentes verdes.
2. `npm run check:i18n` sem chaves faltantes nos 3 idiomas.
3. `npm run build:prod` sem erros e sem aumento relevante do bundle inicial (novos serviços com `import()` dinâmico, como já é feito com `html-to-image` e `pdfmake`).
4. Verificação manual em Chrome, Edge, Firefox e Safari/iOS:
   - imagem 1/2/3 colunas nas duas edições;
   - impressão A4 retrato/paisagem;
   - PDF;
   - Card-Resumo e Carrossel;
   - página compartilhada com e sem `allowPartnerExport`.
5. Medir peso e dimensões dos arquivos gerados e registrar na documentação da feature.

---

## 4. Estratégia de Testes Unitários (Jest)

> **Parcialmente substituída:** valem os specs do código final; os de opções, filtro, formatos, ZIP, Card-Resumo e Carrossel foram removidos.

| Alvo | Casos principais |
|---|---|
| `preview-visibility.helper.spec.ts` | Dois papéis com um lado respondido permanece; ambos `undefined` oculta; ambos `0` oculta; `0` + `undefined` oculta; escolha sem seleção oculta; `optOut` oculta; texto vazio oculta; categoria toda oculta some; contagem `visible/total` |
| `modern-column-balance.helper.spec.ts` | 1 coluna = ordem original; 2 e 3 colunas preservam ordem e todas as categorias; nenhuma categoria pequena dividida; categoria longa dividida só entre linhas com continuação; equilíbrio de altura; grupos de 2 itens |
| `full-grid-preview.component.spec.ts` | Renderiza N colunas conforme input; badge aparece só com filtro ativo; "(continuação)" traduzido; clássica inalterada; `printMode` mantém paleta clara |
| `image-format.helper.spec.ts` | WebP suportado → `image/webp`; não suportado (blob PNG) → fallback; extensão e MIME corretos |
| `png-export.service.spec.ts` (ou novo serviço de imagem) | Qualidade repassada; fundo branco no JPEG; erro de imagem vazia; `pixelRatio` do iOS preservado |
| `export-options-panel.component.spec.ts` | Presets emitem opções corretas; avançado colapsa/expande; acessibilidade (`radiogroup`, `aria-checked`) |
| `export-page.component.spec.ts` / `shared-checklist-page.component.spec.ts` | Opções chegam à prévia e à captura; largura da captura por colunas; `partnerExportBlocked` respeitado |
| `pdf-modern-columns-layout.builder.spec.ts` | A4 retrato 2 colunas, paisagem 3 colunas, celular; quebras; filtro e badge; acentos pt-BR/es-ES |
| `zip-store.util.spec.ts` | ZIP válido com N arquivos, nomes UTF-8 (flag de idioma), CRC correto |

---

## 5. Critérios de Aceite

> **Substituídos em parte:** os itens 1 (1 ou 3 colunas), 2 (WebP < 800 KB) e 5 (filtro) estão cancelados. Critérios atuais: sem opções na tela; 2 colunas; JPEG menor que os 4,0 MB anteriores na Edição Completa; diferença de altura entre colunas de até 5% na Completa.

1. **Colunas:** a Visualização Moderna exporta e imprime em 1, 2 ou 3 colunas; com 2 colunas a altura da imagem da Edição Completa cai pelo menos ~45% em relação ao atual.
2. **Peso:** Edição Completa em **WebP 2 colunas < 800 KB** (meta ~350–600 KB); PDF A4 em colunas ~150–300 KB.
3. **Zero corte de texto:** nenhum rótulo, etiqueta, título de categoria ou cabeçalho de papel cortado ou sobreposto em qualquer número de colunas e nos 3 idiomas.
4. **Zero erro de acentuação:** pt-BR e es-ES corretos em imagem, impressão, PDF, Card-Resumo e Carrossel.
5. **Filtro:** o toggle oculta apenas itens sem resposta / não se aplica conforme a regra, remove categorias vazias e mostra "Exibindo X de Y itens" na prévia e no arquivo.
6. **Temas:** prévia e painel corretos em `sober`, `light`, `dark-mono` e `dark-red`; arquivo gerado conforme `D5`.
7. **Sem regressão:** Visualização Clássica (tela, impressão com 4 colunas e PDF paisagem) e exportações CSV/XLSX/JSON inalteradas.
8. **Privacidade:** nenhuma requisição externa durante a geração; nenhuma dependência via CDN; nenhuma resposta enviada a servidor.
9. **Qualidade:** `npm test`, `npm run check:i18n` e `npm run build:prod` verdes; componentes novos no padrão 4+1 com `OnPush`.

---

## 6. Critérios de Pronto (Definition of Done)

> **Ajustados:** valem as decisões e critérios substituídos acima; D1–D6 e a onda `FE-4` não são mais requisitos.

- Decisões `D1`–`D6` registradas e aplicadas.
- Ondas `FE-1` a `FE-5` concluídas e revisadas.
- Medições reais de peso/dimensão anexadas ao levantamento.
- Página de exportação e página compartilhada com comportamento equivalente.
- Nenhum arquivo de backend alterado.
