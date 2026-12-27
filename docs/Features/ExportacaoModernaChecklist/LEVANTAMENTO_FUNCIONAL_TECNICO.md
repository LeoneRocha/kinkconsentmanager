# Exportação Moderna do Checklist — Levantamento Funcional e Técnico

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

> **Feature:** Melhorias na exportação e impressão da **Visualização Moderna** do checklist do KCM: quebra em 2 ou 3 colunas (prioridade), ocultação de itens "Não respondido / Não se aplica", formatos WebP/JPEG, PDF vetorial paginado e modos Card-Resumo / Carrossel.
> **Status:** Implementado de forma simplificada, conforme a correção do PO de 27/12/2026 (aviso acima). O restante do documento é o levantamento original, mantido como histórico
> **Data:** 26/12/2026
> **Pasta da Feature:** `docs/Features/ExportacaoModernaChecklist/`
> **Escopo analisado:** `frontend/src/app/features/export/`, `frontend/src/app/shared/components/full-grid-preview/`, `frontend/src/app/features/checklist/pages/shared-checklist-page/`, `frontend/src/app/core/workers/`, `frontend/package.json`, `frontend/src/assets/schemas/` e `frontend/src/assets/i18n/` (somente leitura)
> **Idiomas suportados:** `pt-BR`, `en-US` e `es-ES`
> **Plano de implementação:** `PLANO_IMPLEMENTACAO_FRONTEND.md` (mesma pasta)

---

## 1. Contexto e Diagnóstico Atual

> **Situação anterior à entrega (histórico).** Descreve o código antes desta feature; o comportamento atual está no aviso do topo.

### 1.1 Como a exportação moderna funciona hoje

| Peça | Arquivo real | Papel atual |
|---|---|---|
| Escolha do estilo | `features/export/pages/export-page/export-page.component.html` (Etapa 1) | Dois cartões: **Visualização Moderna** (`data-layout="modern"`) e **Visualização Clássica** (`data-layout="classic"`). O sinal `previewLayout` começa `null`; sem escolha, os botões de exportação ficam bloqueados. |
| Tipo de layout | `core/models/export-config.model.ts` | `ExportSummaryLayout = 'modern' \| 'classic'` e `ExportFormat = 'png' \| 'pdf' \| 'print' \| 'json' \| 'csv' \| 'xlsx'`. |
| Pré-visualização | `shared/components/full-grid-preview/full-grid-preview.component.{ts,html,scss}` | Componente Dumb 4+1, `OnPush`. Renderiza os dois layouts a partir de `schema`, `answers` e `texts` (`ResolvedPreviewTexts`). O input `printMode` ativa a variação clara de impressão. |
| Ações | `features/export/components/export-actions-toolbar/` | Botões **Baixar em imagem**, **Baixar PDF**, **Imprimir**, CSV e XLSX. |
| Captura da imagem | `export-page.component.html` → `#pngCaptureContainer` dentro de `.export-page__offscreen-host` | Cópia fora da tela (`position: fixed; left: -9999px`) do `app-full-grid-preview` com `[printMode]="true"`, mais `app-profile-interests-preview` quando o perfil é incluído. |
| Geração do PNG | `features/export/services/png-export.service.ts` | `import('html-to-image')` dinâmico e `toPng(element, options)`. |
| Download / compartilhamento | `features/export/services/file-download.service.ts` | Download por `<a download>`; no iOS/iPadOS entrega pela Web Share API (`navigator.share({ files })`). |
| PDF | `features/export/services/pdf-export.service.ts` + `core/workers/pdf-export.processor.ts` + `core/workers/pdf-document.builder.ts` + `core/workers/pdf-classic-layout.builder.ts` | `pdfmake` ^0.3.16 em Web Worker, com fontes `Roboto` do `vfs_fonts`. |
| Impressão | `ExportPageComponent.onPrint()` → `window.print()` | Troca temporariamente `document.title` pelo nome do arquivo. |
| Página compartilhada | `features/checklist/pages/shared-checklist-page/` | Reutiliza o mesmo `app-full-grid-preview`, o mesmo `PngExportService` e a mesma superfície de captura; respeita `allowPartnerExport === false` (`partnerExportBlocked`). |

**Parâmetros reais da imagem (PNG):**

- `pixelRatio`: até **2** (`MAX_PIXEL_RATIO`); no iOS/iPadOS é reduzido para caber em ~15 MP e 16.384 px por lado (`resolvePngPixelRatio`), porque o WebKit limita a área do canvas.
- `backgroundColor: '#ffffff'`; largura `Math.max(scrollWidth, offsetWidth, 1200)`; altura `Math.max(scrollHeight, offsetHeight, 1)`.
- Espera `document.fonts.ready` por até 250 ms e, se falhar, repete com `skipFonts: true`.
- Se o canvas estourar o limite do navegador, o resultado vem `data:,` e o serviço devolve erro com a chave `exportEmptyImageError`.
- Formato: **somente PNG** (não há opção de WebP/JPEG nem de qualidade).
- Nome: `kink-consent-checklist-{modern|classic}-{AAAA-MM-DD}.png` (`buildExportFilename()`).

**Largura da superfície de captura** (`export-page.component.scss` e `shared-checklist-page.component.scss`):

- Moderna: `width: 1200px` → imagem de **2400 px** de largura com `pixelRatio = 2`.
- Clássica: `width: 1360px`.

**Layout moderno (o problema):** em `full-grid-preview.component.scss`, `.full-grid-preview__groups` é `display: flex; flex-direction: column;` — **uma única coluna** de categorias empilhadas. Cada categoria (`.preview-group`) é um cartão com cabeçalho (título + descrição) e uma `<table>` com a pergunta (46%) e, quando o grupo é de dois papéis, as colunas **Em Mim** e **Em Parceiro(a/e)** (27% cada), com etiquetas coloridas (`.preview-pill`) por escala.

**Layout clássico (referência que já resolve colunas):** `.classic-preview__columns` usa `column-count: 1`, `2` a partir de 640 px e `3` a partir de 960 px; em impressão (`.full-grid-preview--print.full-grid-preview--classic`) usa **`column-count: 4`**. Cada `.classic-preview__group` tem `break-inside: avoid`. A descrição do próprio i18n diz: *"Folha compacta em múltiplas colunas com círculos coloridos no estilo tradicional."*

**PDF atual:**

- Moderno (`pdf-document.builder.ts`): `pageSize: 'A4'`, `pageOrientation: 'portrait'`, tabelas detalhadas por categoria com células coloridas, **uma coluna**.
- Clássico (`pdf-classic-layout.builder.ts`): contrato travado — *"Landscape A4 with 4 balanced columns (same visual density as PNG print `column-count: 4`)"*. Já existe a função `distributeGroupsIntoColumns(groups, columnCount, estimateWeight)`, que distribui categorias inteiras entre colunas por peso estimado, preservando a ordem.

**Impressão atual:** `@media print` global em `src/styles.scss` define `@page { margin: 10mm; }`, força fundo branco e texto escuro em todos os temas (`sober`, `light`, `dark-mono`, `dark-red`) e `print-color-adjust: exact`. Em `export-page.component.scss`, a impressão esconde cabeçalho, etapas e prévia e mostra a superfície de captura em `width: 100%`. Ou seja, **a impressão moderna imprime a mesma coluna única**. A seção de perfil, quando incluída, começa em página nova (`break-before: page` em `profile-interests-preview.component.scss`).

**Tema da exportação:** com `printMode`, `.full-grid-preview--print` redefine os tokens para uma paleta clara fixa (`--kcm-surface-card: #ffffff`, `--kcm-text-primary: #0f172a` etc.). Portanto, **a imagem e a impressão saem sempre claras**, independentemente do tema ativo. Os 4 temas (`core/themes/theme-preset.model.ts`: `sober`, `light`, `dark-mono`, `dark-red`) afetam a prévia na tela, não o arquivo gerado.

### 1.2 Catálogos e escalas

| Catálogo | Grupos | Itens | Tipos de pergunta | Tamanhos dos grupos (itens) |
|---|---:|---:|---|---|
| `assets/schemas/checklist-v1.json` (Edição Mínima) | 9 | 51 | 45 matriz de escala, 4 escolha única, 2 escolha múltipla | 4, 2, 7, 8, 6, 7, 7, 6, 4 |
| `assets/schemas/checklist-v1-complete.json` (Edição Completa) | 14 | 185 | 166 matriz de escala, 9 escolha única, 8 escolha múltipla, 2 texto restrito | 9, 2, 14, 15, 8, 17, 14, 23, 9, 8, 13, 13, 19, 21 |

Escalas (`ChecklistScaleLevelType`): `0 NotApplicable` ("Não se aplica / Não responder"), `1 HardLimit` ("Limite Rígido (Não)"), `2 SoftLimit`, `3 Curious`, `4 Enjoy` ("Gosto"), `5 Favorite` ("Favorito"). **`NotApplicable = 0` é resposta válida**, nunca ausência — o próprio `FullGridPreviewComponent` comenta isso. Ausência (`undefined`) aparece como `notAnswered` = **"Não respondido"**.

Grupos de dois papéis na Edição Completa: 10 dos 14 (`defaultDualRole: true`); "Segurança e saúde", "Materiais e ferramentas preferidos", "Atração e fantasia" e "Grupo e exibição" usam uma coluna só.

### 1.3 Por que a imagem moderna da Edição Completa fica ruim

1. **Altura gigante:** 185 itens + 14 cabeçalhos de categoria + cabeçalhos de papéis, todos em **1 coluna** de 1200 px. Estimativa: ~40–46 px por linha + cabeçalhos ≈ **8.500–9.500 px CSS** de altura; com `pixelRatio = 2`, a imagem sai com cerca de **2400 × 17.000–19.000 px**.
2. **Peso:** o PNG relatado pelo PO tem **~4,2 MB**. PNG é sem perdas e ótimo para texto, mas uma imagem tão alta gera um arquivo grande.
3. **Espaço desperdiçado:** cada linha usa a largura toda para um rótulo e duas etiquetas curtas; sobra muito branco à direita das etiquetas.
4. **Leitura no celular e em mensageiros:** WhatsApp/Telegram reduzem e recomprimem imagens muito altas/grandes; ao ajustar a imagem inteira na tela, o texto fica minúsculo, e o zoom vira uma rolagem interminável.
5. **Risco no iOS:** quanto maior a altura, menor o `pixelRatio` aplicado pelo limite de ~15 MP, o que reduz a nitidez justamente nos aparelhos móveis.
6. **Impressão:** a coluna única gera muitas folhas A4 com metade da largura vazia.

A **Visualização Clássica já prova** que colunas funcionam no KCM (3 na tela, 4 na impressão e no PDF paisagem). A proposta é levar esse ganho para a Moderna, preservando as etiquetas coloridas e os dois papéis.

---

## 2. As 5 Melhorias Detalhadas

> **Parcialmente substituída** (Correção do PO de 27/12/2026): das cinco melhorias ficaram só as 2 colunas fixas, a imagem em JPEG e o PDF A4 retrato em 2 colunas.

### 2.1 Grid em 2 ou 3 colunas na impressão e na exportação de imagem (PRIORIDADE)

> **Parcialmente cancelada:** não há 3 colunas nem escolha de colunas; a Moderna usa sempre 2.

#### 2.1.1 Opções de layout

| Opção | Colunas | Uso recomendado | Largura sugerida da captura | Redução estimada de altura* |
|---|---:|---|---:|---|
| **1 coluna (Clássico moderno)** | 1 | Comportamento atual; leitura em telas estreitas; textos longos | 1200 px | — |
| **2 colunas (Recomendado)** | 2 | Padrão para imagem e impressão A4 retrato | 1600 px (≈ 780 px por coluna) | ~45–50% |
| **3 colunas (Compacto / Pôster)** | 3 | Pôster, A4 paisagem, Edição Mínima ou lista filtrada | 2100 px (≈ 680 px por coluna) | ~60–65% |

\* Estimativa para a Edição Completa sem filtro; com o toggle da seção 2.2 a redução se soma.

Cada coluna da Moderna contém uma tabela com pergunta + até 2 papéis. Por isso a largura total da captura precisa crescer com o número de colunas; caso contrário as etiquetas ("Limite Flexível (Ressalvas)", "Interesse / Curiosidade") quebram em várias linhas. Em 3 colunas, sugere-se empilhar as etiquetas dos dois papéis ou usar fonte um pouco menor (mínimo 12 px CSS), nunca cortar texto.

#### 2.1.2 Estratégia de balanceamento

Recomendação: **distribuição explícita em TypeScript**, e não `column-count` do CSS, porque `column-count` depende do navegador para fragmentar, pode cortar cartões e é menos previsível dentro do `html-to-image`.

1. **Unidade básica = categoria inteira.** Uma categoria pequena ou média nunca é dividida entre colunas.
2. **Peso estimado da categoria** = altura do cabeçalho + nº de linhas visíveis × altura média da linha + linhas extras para rótulos longos (estimar pela quantidade de caracteres e pela largura da coluna) + descrição.
3. **Algoritmo:** reaproveitar a ideia de `distributeGroupsIntoColumns` do PDF clássico (preenchimento sequencial até o peso-alvo `total / colunas`, mantendo a ordem das categorias). Como as categorias da Moderna têm alturas bem diferentes (2 a 23 itens), acrescentar um refinamento de *partição linear ótima* (programação dinâmica sobre grupos consecutivos) que minimize a altura da coluna mais alta.
4. **Categorias muito longas** (ex.: "Dominação e poder" com 23, "Roleplay e acessórios" com 21, "Sensações e dor" com 19): se uma categoria sozinha passar de ~45% do peso total, permitir **dividi-la entre linhas**, repetindo o cabeçalho com sufixo localizado "(continuação)" / "(continued)" / "(continuación)" e repetindo o cabeçalho de papéis (Em Mim / Em Parceiro(a/e)). A divisão só acontece entre linhas, nunca no meio de uma linha.
5. **Cabeçalho, legenda e rodapé ficam fora das colunas:** metadados (autor, data, edição), `app-legend-bar` com as cores das escalas e o rodapé (badge de itens ocultos, observações, link do KCM) ocupam a largura inteira acima/abaixo do grid.
6. **Ordem de leitura:** coluna da esquerda de cima para baixo, depois a próxima coluna (igual ao clássico), respeitando a ordem de grupos do idioma (`orderGroupsForTexts`).
7. **Seção de perfil** (`app-profile-interests-preview`), quando incluída, continua abaixo do grid em largura total (na impressão, em página nova, como hoje).
8. **Medição real (opcional, recomendado para imagem):** após renderizar a superfície de captura, medir `offsetHeight` de cada categoria e redistribuir com as alturas reais antes de chamar o `html-to-image`. Isso evita desequilíbrio causado por rótulos que quebram linha em `es-ES`/`en-US`.

#### 2.1.3 Adaptação aos 4 temas

- **Arquivo gerado (imagem/impressão):** manter a regra atual de `printMode` (paleta clara fixa, fundo branco) para todos os temas, garantindo legibilidade e economia de tinta. As cores das escalas (`#546E7A`, `#D32F2F`, `#F57C00`, `#FBC02D`, `#388E3C`, `#7B1FA2`) e seus `contrastColor` continuam iguais.
- **Prévia na tela:** o grid em colunas deve respeitar os tokens do tema ativo (`sober`, `light`, `dark-mono`, `dark-red`) — bordas `--kcm-border-color`, cartões `--kcm-surface-card`, cabeçalhos `--kcm-surface-subtle`.
- **Opcional (decisão D5):** permitir exportar imagem no tema escuro (`dark-mono`/`dark-red`) como escolha explícita; padrão continua claro.

#### 2.1.4 `@media print` vs exportação de imagem

| Aspecto | Exportação de imagem | Impressão (`@media print`) |
|---|---|---|
| Largura | Fixa pela superfície de captura (1200 / 1600 / 2100 px) | `width: 100%` da folha; A4 retrato útil ≈ 190 mm, paisagem ≈ 277 mm |
| Colunas | 1 / 2 / 3 conforme escolha | 2 em A4 retrato (padrão), 3 em A4 paisagem; 3 em retrato só com fonte reduzida |
| Quebra | Imagem única (sem páginas) | `break-inside: avoid` em categorias pequenas; categorias longas podem quebrar **entre linhas**; `break-after: avoid` no título da categoria e no cabeçalho de papéis |
| Orientação | — | `@page { size: A4 portrait; }` ou `A4 landscape` conforme a escolha (hoje só há `margin: 10mm`) |
| Repetição | — | Cabeçalho/legenda apenas na primeira página; rodapé com badge de itens ocultos na última |

Observação: `@page size` não pode ser alternado por classe de forma confiável em todos os navegadores; a alternativa é injetar uma regra `@page` temporária antes de `window.print()` ou aceitar a orientação escolhida pela pessoa no diálogo de impressão (decisão D3).

#### 2.1.5 Esboço visual (2 colunas)

```text
┌──────────────────────────────────────────────────────────────────────┐
│ Checklist preenchido por: ...      Gerado em: ...     Edição Completa │
│ ● Não se aplica  ● Limite Rígido  ● Limite Flexível  ● Curiosidade …  │
├──────────────────────────────────┬───────────────────────────────────┤
│ SEGURANÇA E SAÚDE                │ DOMINAÇÃO E PODER                 │
│ pergunta .............. [Gosto]  │ pergunta .... [Em Mim] [Parceiro] │
│ ...                              │ ...                               │
│ AFETO E GERAL                    │ (continuação)                     │
│ pergunta .... [Em Mim] [Parceiro]│ FLUIDOS CORPORAIS                 │
│ ...                              │ ...                               │
├──────────────────────────────────┴───────────────────────────────────┤
│ Exibindo 94 de 185 itens · kinkchecklist...                          │
└──────────────────────────────────────────────────────────────────────┘
```

---

### 2.2 Toggle "Ocultar Não respondido / Não se aplica" na exportação

> **Substituída pela Correção do PO de 27/12/2026** (aviso no topo). Mantida apenas como histórico: o toggle foi cancelado.

#### 2.2.1 Regra de ocultação por tipo de pergunta

| Tipo | Ocultar a linha quando... |
|---|---|
| Matriz de escala com dois papéis (Em Mim / Em Parceiro(a/e)) | **Os dois lados** estão sem resposta (`undefined` → "Não respondido") ou marcados como `NotApplicable` (0). Se **um** lado tiver Limite Rígido, Limite Flexível, Curiosidade, Gosto ou Favorito, a linha **permanece**. |
| Matriz de escala com um papel | O único valor está sem resposta ou é `NotApplicable`. |
| Escolha única / múltipla | Sem opção selecionada ("Não respondido") **ou** resposta de recusa `optOut` ("Não se aplica" / "Prefiro não responder"). |
| Texto restrito | Texto vazio ("Não respondido") **ou** recusa `optOut`. |

Cuidado obrigatório: comparar ausência por `=== undefined`, nunca por valor falsy, porque `NotApplicable` vale `0`.

#### 2.2.2 Categorias vazias e contagem

- Categoria cujas linhas foram todas ocultadas **não aparece** (nem o cabeçalho).
- Contagem: `total` = itens do checklist ativo; `visíveis` = itens que permanecem. Badge discreto no rodapé (e opcionalmente no cabeçalho): **"Exibindo 94 de 185 itens"** / "Showing 94 of 185 items" / "Mostrando 94 de 185 elementos". Quando nada foi ocultado, o badge não aparece.
- **Pré-visualização imediata:** a prévia da página e a contagem mudam assim que o toggle é marcado, antes de baixar. A superfície de captura fora da tela recebe o mesmo estado, para que PNG, impressão e PDF reflitam exatamente a prévia.
- Padrão: **desligado** (a exportação continua completa como hoje), salvo decisão D2.
- Combina com colunas: menos linhas → colunas mais curtas → imagem menor e mais leve.
- Privacidade: ocultar "Não se aplica" também reduz a exposição de respostas neutras; o toggle não altera dados salvos, só a saída exportada.
- Aplicar também na página compartilhada, respeitando `partnerExportBlocked`.

---

### 2.3 Exportação em WebP e JPEG (qualidade 85–90%) além de PNG

> **Substituída pela Correção do PO de 27/12/2026** (aviso no topo). Mantida apenas como histórico: não há WebP nem escolha de formato; a Moderna baixa JPEG e a Clássica PNG.

#### 2.3.1 Comparativo técnico

| Formato | Compressão | Transparência | Texto nítido | Peso esperado (Edição Completa, 1 coluna)* | Peso esperado (2 colunas)* |
|---|---|---|---|---|---|
| PNG (atual) | Sem perdas | Sim | Excelente | ~4,2 MB (relatado) | ~2,2–2,6 MB |
| WebP qualidade 0,88 | Com perdas (ou sem perdas) | Sim | Muito bom em 0,85–0,90 | ~700 KB–1 MB | **~350–600 KB** |
| JPEG qualidade 0,88 | Com perdas | **Não** | Bom; pode gerar halo em bordas de etiquetas | ~900 KB–1,3 MB | ~450–750 KB |

\* Estimativas; validar com medições reais na implementação.

#### 2.3.2 Implementação sugerida

- `html-to-image` já oferece `toBlob`, `toJpeg` e `toCanvas`; a troca é de formato, não de biblioteca.
- Preferir `toCanvas` + `canvas.toBlob(cb, mime, quality)` para controlar o tipo retornado.
- **Detecção de WebP:** navegadores que não codificam WebP devolvem PNG silenciosamente. Verificar `blob.type === 'image/webp'`; se não for, cair para **JPEG** (ou PNG, conforme D4) e ajustar a extensão do arquivo.
- **JPEG sem transparência:** preencher o canvas com fundo sólido (branco, como o `backgroundColor: '#ffffff'` atual) antes de desenhar; nunca exportar JPEG com áreas transparentes (viram preto).
- Manter a lógica de `pixelRatio` e dos limites do iOS (`resolvePngPixelRatio`) para todos os formatos.
- Nome do arquivo: `kink-consent-checklist-modern-{AAAA-MM-DD}.webp|.jpg|.png`.
- Entrega no iOS/iPadOS continua pela Web Share API; conferir `normalizeShareMimeType` para `image/webp` e `image/jpeg`.
- PNG continua disponível para quem precisa de qualidade máxima ou edição posterior.

---

### 2.4 PDF vetorial paginado (A4 e formato celular)

> **Parcialmente cancelada:** só A4 retrato em 2 colunas; sem paisagem, celular ou escolha de formato.

#### 2.4.1 Duas abordagens

| Critério | A) Impressão nativa → "Salvar como PDF" | B) PDF gerado no navegador com `pdfmake` (já instalado) |
|---|---|---|
| Vetorial | Sim (texto selecionável) | Sim (texto selecionável) |
| Dependência nova | Nenhuma | Nenhuma (`pdfmake ^0.3.16` já está em `package.json`; `pdf-lib`/`jsPDF` seriam novas dependências) |
| Esforço | Baixo: CSS de colunas + quebras | Médio: novo layout moderno em colunas no builder |
| Consistência entre navegadores | Média (cada navegador pagina diferente; cabeçalhos do navegador) | Alta (mesmo resultado em todos) |
| Celular | iOS/Android salvam em PDF pelo diálogo, mas com menos controle | Download direto do arquivo |
| Fontes / acentos | Fonte do sistema, acentos pt-BR/es-ES OK | `Roboto` do `vfs_fonts` já cobre Latin-1 (á, ã, ç, ñ, ¿, ¡) |
| Manutenção | CSS | Builder + testes de contrato (como o clássico já tem) |

**Recomendação:** evoluir a **abordagem B** com `pdfmake`, criando um layout moderno em colunas (2 ou 3) análogo ao clássico, e melhorar a **abordagem A** com CSS de impressão em colunas para quem prefere imprimir em papel. Não adicionar `pdf-lib` nem `jsPDF`.

#### 2.4.2 Formatos

| Formato | Orientação | Colunas | Observação |
|---|---|---:|---|
| **A4** | Retrato | 2 | Padrão recomendado para impressão |
| **A4** | Paisagem | 3 | Pôster / leitura em mesa |
| **Celular / vertical paginado** | Página estreita (ex.: 1080 × 1920 px em pontos, ou 90 × 160 mm) | 1–2 | Fonte legível sem zoom (≥ 11 pt), uma ou duas categorias por página, numeração "Página 2/9" |

- Quebras: `pageBreak` / `unbreakable` do `pdfmake` por categoria pequena; categorias longas divididas entre linhas com cabeçalho repetido.
- Peso esperado: **~150–300 KB** para a Edição Completa.
- Respeitar o filtro de itens ocultos (2.2) e o badge de contagem.

---

### 2.5 Modo Carrossel (várias imagens) e Card-Resumo

> **Substituída pela Correção do PO de 27/12/2026** (aviso no topo). Mantida apenas como histórico: Carrossel e Card-Resumo cancelados.

#### 2.5.1 Card-Resumo (1 imagem curta)

Conteúdo sugerido (1080 × 1350 px, proporção 4:5):

1. Título/edição e autor (se houver), data.
2. **Destaques "Favorito" e "Gosto"** (os níveis mais altos; o PO chamou de "Amo / Quero muito") — Top 5 a 10 itens, indicando o papel quando for dois papéis.
3. **Limites rígidos** — **ocultos por padrão**, com toggle de privacidade "Incluir limites rígidos".
4. Barras de contagem por categoria (quantos Favorito/Gosto/Curiosidade/Limites), desenhadas em HTML/CSS ou SVG inline.
5. Rodapé com o endereço do KCM para compartilhar junto.

Sem bibliotecas de gráfico externas; tudo renderizado no DOM e capturado pelo mesmo mecanismo de imagem.

#### 2.5.2 Carrossel por categoria

- Cards de **1080 × 1350** (feed) ou **1080 × 1920** (stories), com 1–2 categorias por card, conforme a quantidade de itens visíveis.
- Numeração visível: `1/8`, `2/8`, … e título da categoria.
- Cabeçalho curto (edição/autor) no primeiro card e legenda de cores repetida em cada card ou só no primeiro (decisão de design).
- `pixelRatio` 1 quando o card já é desenhado em 1080 px de largura, ou 2 se desenhado em 540 px; manter o limite do iOS.
- Formato padrão WebP/JPEG 0,88 para ficar bem abaixo do limite de recompressão dos mensageiros.
- **Download em lote:**
  - Opção 1: downloads sequenciais (sem dependência; alguns navegadores pedem permissão para múltiplos downloads).
  - Opção 2: ZIP **store-only** gerado no navegador (imagens já são comprimidas; um escritor ZIP sem compressão tem poucas dezenas de linhas) ou `fflate` (dependência pequena, ~8 KB).
  - No iOS/iPadOS: `navigator.share({ files: [...] })` com vários arquivos quando `canShare` permitir.
- Aplicar o filtro de itens ocultos e pular categorias vazias; renumerar os cards.

---

## 3. UX do Modal/Painel de Exportação

> **Substituída pela Correção do PO de 27/12/2026** (aviso no topo). Mantida apenas como histórico: não há painel, presets nem ajustes avançados.

Fluxo proposto dentro da Etapa 2 da página de exportação, sem mudar as Etapas 1, 3 e 4:

1. **Presets rápidos** (cartões grandes, um clique):
   - **Pôster 2 colunas (WebP)** — imagem moderna em 2 colunas, WebP 0,88.
   - **PDF A4 em colunas** — PDF moderno, A4 retrato, 2 colunas.
   - **Card-Resumo** — imagem curta 4:5.
   - **Carrossel para mensageiros** — cards 1080 × 1350 por categoria.
2. **Ajustes avançados (colapsável):**
   - Colunas: 1 / 2 / 3.
   - Formato: PNG / WebP / JPEG + qualidade (85–90%).
   - Toggle "Ocultar Não respondido / Não se aplica" + contagem "Exibindo X de Y itens".
   - PDF: A4 retrato / A4 paisagem / Celular.
   - Card-Resumo: incluir limites rígidos (desligado por padrão).
   - Carrossel: 4:5 ou 9:16; ZIP ou arquivos separados.
3. **Prévia ao vivo** com as opções escolhidas (a mesma prévia já existente, agora em colunas).
4. **Estimativa de tamanho** aproximada antes de baixar (opcional).
5. Lembrar a última escolha em `localStorage` (somente preferências de layout, nunca respostas).

**Acessibilidade:** presets como `radiogroup`, toggles com `aria-checked`, foco visível, leitura em voz alta já existente (`app-read-aloud-button`), alvos de toque ≥ 44 px.

**Textos nos 3 idiomas** (namespace `pages/export`, dentro de `ui`):

| Chave sugerida | pt-BR | en-US | es-ES |
|---|---|---|---|
| `exportColumnsLabel` | Colunas | Columns | Columnas |
| `exportColumnsOne` | 1 coluna (Clássico) | 1 column (Classic) | 1 columna (Clásico) |
| `exportColumnsTwo` | 2 colunas (Recomendado) | 2 columns (Recommended) | 2 columnas (Recomendado) |
| `exportColumnsThree` | 3 colunas (Compacto / Pôster) | 3 columns (Compact / Poster) | 3 columnas (Compacto / Póster) |
| `exportHideUnanswered` | Ocultar Não respondido / Não se aplica | Hide unanswered / not applicable | Ocultar sin responder / no aplica |
| `exportShowingItems` | Exibindo {{visible}} de {{total}} itens | Showing {{visible}} of {{total}} items | Mostrando {{visible}} de {{total}} elementos |
| `exportImageFormatLabel` | Formato da imagem | Image format | Formato de imagen |
| `exportPresetPosterWebp` | Pôster 2 colunas (WebP) | 2-column poster (WebP) | Póster de 2 columnas (WebP) |
| `exportPresetPdfColumns` | PDF A4 em colunas | A4 PDF in columns | PDF A4 en columnas |
| `exportPresetSummaryCard` | Card-Resumo | Summary card | Tarjeta resumen |
| `exportPresetCarousel` | Carrossel para mensageiros | Carousel for messaging apps | Carrusel para mensajería |
| `exportContinuedSuffix` | (continuação) | (continued) | (continuación) |
| `exportIncludeHardLimits` | Incluir limites rígidos | Include hard limits | Incluir límites rígidos |
| `exportAdvancedOptions` | Ajustes avançados | Advanced options | Ajustes avanzados |

---

## 4. Privacidade e Requisitos Não Funcionais

- **100% client-side:** toda geração (imagem, PDF, ZIP) acontece no navegador; nenhuma resposta é enviada a servidor externo.
- **Sem CDN nem analytics de terceiros:** `html-to-image` e `pdfmake` já são empacotados pelo build; qualquer dependência nova (ex.: `fflate`) deve ser instalada via npm e empacotada localmente.
- Não registrar conteúdo das respostas em telemetria; se houver evento de exportação, apenas formato/layout.
- Acentos corretos em pt-BR e es-ES em todos os formatos (fontes locais já carregadas; `document.fonts.ready`).
- Compatível com iOS/iPadOS (limites de canvas e entrega por Web Share API).

---

## 5. Decisões em Aberto (D1–D6)

> **Decisões substituídas** (Correção do PO de 27/12/2026): **D1** 2 colunas fixas, sem 1 ou 3; **D2** cancelada; **D3** impressão em 2 colunas, sem injetar orientação; **D4** JPEG fixo, sem WebP; **D5** mantida (arquivo sempre claro); **D6** só o PDF em colunas permanece (sem Card-Resumo, Carrossel ou ZIP).

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| **D1** | Padrão de colunas da Moderna na imagem e na impressão | 1 (atual) / **2** / 3 | **2 colunas** como padrão; 1 e 3 disponíveis nos ajustes |
| **D2** | Toggle "Ocultar Não respondido / Não se aplica" | Desligado por padrão / ligado por padrão; ocultar `NotApplicable` junto ou só "Não respondido" | Desligado por padrão; ocultar ambos quando ativado |
| **D3** | Impressão em colunas e orientação | Só CSS mantendo orientação do diálogo / injetar `@page size` A4 retrato ou paisagem | CSS em 2 colunas no retrato; paisagem com 3 colunas se o navegador aceitar `@page size` |
| **D4** | Formato padrão da imagem e fallback de WebP | PNG (atual) / WebP; fallback JPEG / PNG | WebP 0,88 no preset pôster, PNG continua disponível; fallback JPEG |
| **D5** | Tema do arquivo exportado | Sempre claro (atual) / permitir tema escuro | Sempre claro |
| **D6** | PDF, Card-Resumo e Carrossel | `pdfmake` em colunas vs só impressão nativa; limites rígidos no resumo; ZIP store-only vs `fflate` vs downloads sequenciais | `pdfmake` em colunas + CSS de impressão; limites rígidos ocultos por padrão; ZIP store-only próprio ou downloads sequenciais, sem dependência nova |
