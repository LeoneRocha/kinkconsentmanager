# Melhoria: animações do mascote e versões das datas festivas

**Status:** ✅ fase de criação dos mascotes concluída em 21/12/2026. O `app-mascot-checklist` está pronto, sem uso em páginas (B3), e a marca do header e do rodapé mostra as versões das datas comemorativas (`app-brand-mark`, B7 a B9). As integrações (D2) e as novas animações (D5) ficam para uma fase futura.
**Origem:** pedido do PO em 20/12/2026, continuando `docs/Improvements/done/others/loading animado.md`.
**Fluxo:** arquiteto → implementador → [ux, só com aprovação do PO] → auxiliar → qa (quando aplicável) → revisor → commit manual.

## Objetivo

Ampliar o mascote (diabinho) com novas animações e com versões estáticas temáticas das datas festivas. A primeira versão mostra o diabinho segurando um checklist (questionário), que é o produto central do app.

## Levantamento do que já existe (20/12/2026)

### Componentes do diabinho

| Componente | Pasta | O que faz | Onde é usado |
| --- | --- | --- | --- |
| `app-devil-figure` | `frontend/src/app/shared/components/app-loading/devil-figure/` | Boneco animado. Variantes `whip` (chicote, padrão) e `trident` (tridente). Template `.svg` externo, gradiente com id único por instância. | `app-loading`, marca do `app-header` e do `app-footer` (tridente), `mascot-easter-egg` |
| `app-mascot` | `frontend/src/app/shared/components/app-mascot/` | Mascote das páginas de status. Sete poses num único template com `@switch`: `lost`, `forbidden`, `error`, `offline`, `maintenance`, `rate-limit`, `sleepy`. `aria-label` por pose (chaves `statusMascot*`). | `not-found-page`, `forbidden-page`, `fatal-error-page`, `signin-page` (`sleepy`) |
| `app-loading` | `frontend/src/app/shared/components/app-loading/` | Loading com variantes `auto`, `spinner`, `devil` e `abstract`, tamanhos e frase sorteada. | `app.component` (navegação, overlay inicial, easter egg) e `activate-account-page` |
| `app-mascot-easter-egg` | `frontend/src/app/shared/components/mascot-easter-egg/` | Easter egg de duplo clique na marca, com o diabinho e uma frase. | `app.component` |

### Geometria compartilhada

`app-devil-figure` e `app-mascot` repetem o mesmo corpo (cauda, chifres, pés, tronco, cabeça, gradiente `#ef4444`→`#b91c1c` e contorno `#7f1d1d`). Só muda o enquadramento: `viewBox` `0 0 96 96` no boneco e `0 0 120 100` no mascote, que reserva espaço à direita para o objeto da pose.

### Datas festivas já mapeadas

`frontend/src/app/core/config/loading-seasons.json` define as temporadas das frases do loading:

| Temporada | Datas (inclusivas) |
| --- | --- |
| `christmas` | 12-20 a 12-26 |
| `new-year` | 12-30 a 01-02 |
| `valentine` | 02-14 e 06-12 |
| `halloween` | 10-29 a 10-31 |
| `fetish-day` | 01-15 |
| `bdsm-day` | 07-24 |

Hoje, nessas datas, muda só a frase: a figura continua a mesma. As versões temáticas do mascote podem reaproveitar essa mesma configuração.

### Regras herdadas do loading animado

- Só SVG e CSS, com o desenho em `nome.component.svg` (`PROJECT_GUIDELINES.md`, §4.2.1). Sem bibliotecas novas (Lottie, GSAP etc.) e sem imagens externas.
- Animar só `transform`, `opacity` e `stroke-dashoffset`, com `transform-origin` correto.
- Respeitar `prefers-reduced-motion` e `html.app-reduced-motion`: figura parada no estado final.
- Fundo transparente, legível nos temas claro e escuro.
- `aria-label` e textos só por i18n, com paridade em `pt-BR`, `en-US` e `es-ES`.
- O splash do `index.html` não ganha JS (risco do bug de tela preta).
- O modo `sober`/`festive` continua decidindo onde o diabinho aparece.

## Decisões do PO

| Data | Decisão |
| --- | --- |
| 20/12/2026 | Criar o mascote em várias animações e em versões estáticas temáticas das datas festivas. |
| 20/12/2026 | A primeira versão é o diabinho segurando um checklist (questionário). |
| 20/12/2026 | Cada animação ou pose temática é um componente isolado no padrão 4+1, sem acrescentar casos ao `@switch` do `app-mascot`. |
| 20/12/2026 | D1: protótipo do checklist aprovado como está. |
| 20/12/2026 | D2: os componentes ficam só criados e prontos, sem entrar em nenhuma página por enquanto. |
| 20/12/2026 | D6: o PO não escolheu arquivo; vale o recomendado, `statusMascotChecklist` em `pages/status`. |
| 20/12/2026 | D7: a extração do corpo comum fica para B5. |
| 20/12/2026 | D8: exportar o componente no barrel `shared/components/index.ts`. |
| 20/12/2026 | D3: fazer todas as datas comemorativas, ou seja, as temporadas de `loading-seasons.json` e as campanhas `brandCampaign*` do tooltip da marca. |
| 20/12/2026 | D4: as versões das datas aparecem só na marca: `.app-shell__brand-badge` (header) e `.app-shell__footer-brand-mark` (rodapé). |
| 21/12/2026 | D9: protótipo das 15 versões aprovado como está. |
| 21/12/2026 | D10: aprovadas as regras de 11-20 (Consciência Negra na marca, as duas campanhas no tooltip), a precedência dia > temporada > mês e a validade nos modos sóbrio e festivo. **Hover:** continua como hoje, trocando pelo diabinho animado com tridente também nas datas. |
| 21/12/2026 | Estrutura: um componente da marca com o corpo compartilhado escolhe a versão do dia, e cada acessório é uma peça isolada e reaproveitável. Não serão 15 componentes completos. |
| 21/12/2026 | D11: `frontend/public/brand-mark.svg` fica no projeto como referência, sem uso nos templates. |
| 21/12/2026 | D12: o enquadramento passa a `-6 -9 100 100` na marca e no trident do hover. O diabinho padrão fica cerca de 2% menor. |
| 21/12/2026 | D13: a marca é decorativa para leitor de tela. O link anuncia o nome do app, e a campanha continua só no tooltip. |
| 21/12/2026 | D14: o laço do Dia da Mulher passa de roxo (`#9333ea`) para rosa `#ec4899`. |
| 21/12/2026 | D15: a bandeira LGBTQIA+ (junho, 05-17, 06-28) passa a ser a Progress Pride: arco-íris com triângulo no mastro (branco, rosa, azul, marrom, preto). Protótipo em [prototipo-ajuste-rosa.html](prototipo-ajuste-rosa.html) e [prototipo-ajuste-rosa.png](prototipo-ajuste-rosa.png). |
| 21/12/2026 | D16: criar a campanha de tooltip `brandCampaign0612` (Dia dos Namorados no Brasil) nos três idiomas, para o tooltip de 06-12 combinar com o desenho. |
| 21/12/2026 | Escopo desta fase: só a criação dos mascotes. O `app-mascot-checklist` fica pronto, sem uso em páginas (D2). Novas animações (D5) e demais integrações ficam para depois. |
| 21/12/2026 | `app-brand-mark` não injeta serviço (componente de apresentação em `shared/`). A versão do dia vem do `BrandVersionService`, chamado pelo header e pelo footer. |

## Protótipo das datas comemorativas (B5)

- Arquivos: [prototipo-datas-festivas.html](prototipo-datas-festivas.html) e [prototipo-datas-festivas.png](prototipo-datas-festivas.png). Cada versão aparece grande e nos tamanhos reais da marca (36 px e 28 px).
- Base: o corpo do `public/brand-mark.svg` (diabinho com tridente). Em cada data, ele troca o objeto da mão ou ganha um acessório na cabeça.
- Datas de comemoração usam o sorriso aberto. Datas de conscientização e memória usam um sorriso discreto e um símbolo respeitoso (bandeira ou laço), sem chapéu.

![Protótipo das datas comemorativas](prototipo-datas-festivas.png)

| Versão | Datas | Acessório |
| --- | --- | --- |
| Natal | 12-20 a 12-26 | Gorro de Papai Noel + tridente |
| Ano Novo | 12-30 a 01-02 | Chapéu de festa e confete + tridente |
| Namorados | 02-14 e 06-12 | Cetro com coração no lugar do tridente |
| Halloween | 10-29 a 10-31 | Chapéu de bruxa + tridente |
| Dia do Fetiche | 01-15 | Quepe de couro + tridente |
| BDSM Day | 07-24 | Bandeira BDSM |
| Orgulho LGBTQIA+ | junho, 05-17, 06-28 | Bandeira Progress Pride (arco-íris com chevron) |
| Visibilidade e Memória Trans | 01-29, 03-31, 11-20 | Bandeira trans |
| Visibilidade Lésbica | 08-29 | Bandeira lésbica |
| Visibilidade Bissexual | 09-23 | Bandeira bissexual |
| Consciência Negra | 11-20 | Bandeira pan-africana |
| Dia da Mulher | 03-08 | Laço rosa (`#ec4899`) |
| Fim da violência contra mulheres | 11-25 | Laço laranja (campanha "Orange the World" da ONU) |
| Luta contra a AIDS | 12-01 | Laço vermelho |
| Trabalhadoras e trabalhadores do sexo | 12-17 | Guarda-chuva vermelho |

Regras aprovadas pelo PO (D10):
- **Conflito em 11-20:** Consciência Negra e Memória Trans caem no mesmo dia. A marca mostra a Consciência Negra, e o tooltip continua listando as duas campanhas.
- **Precedência:** dia exato, depois temporada (intervalo), depois mês. Assim, 06-12 mostra Namorados e o resto de junho mostra Orgulho.
- **Hover:** hoje o hover troca o ícone pelo diabinho animado com tridente. Decisão do PO (D10): continua assim também nas datas.
- **Modos:** a marca já é o diabinho nos modos `sober` e `festive`, então as datas valem nos dois.
- **Movimento reduzido:** não muda nada, porque as versões são estáticas.
- **Fora desta entrega:** Carnaval e festa junina, porque não têm data fixa nem campanha configurada.

## Protótipo da versão checklist

- Arquivos: [prototipo-checklist.html](prototipo-checklist.html) (abra no navegador para ver a animação) e [prototipo-checklist.png](prototipo-checklist.png).
- Visual: mesmo corpo do `app-mascot`, `viewBox` `0 0 120 100`, olhos virados para a prancheta, que é clara (`#f8fafc`), com prendedor vermelho-escuro e três itens marcados com check vermelho (`#dc2626`).
- Animação (ciclo de 2,4 s): os checks se desenham em sequência (`stroke-dashoffset`), a prancheta balança de leve com pivô na mão, a cauda abana e os olhos piscam.
- Movimento reduzido: figura parada com os três itens marcados.

![Protótipo do mascote com checklist](prototipo-checklist.png)

## Proposta técnica (a confirmar pelo arquiteto)

1. Extrair o corpo comum do diabinho para uma peça compartilhada (componente de corpo ou constantes de path), para os componentes novos não copiarem a geometria.
2. Criar um componente por animação ou pose temática, por exemplo `app-mascot-checklist`, cada um com `.ts`, template, `.scss`, `.spec.ts` e `index.ts`, com `OnPush`.
3. Cada componente com `aria-label` próprio em i18n, nos três idiomas.
4. Versões das datas festivas como componentes estáticos (por exemplo, gorro de Natal ou abóbora de Halloween), escolhidos pela temporada de `loading-seasons.json`.
5. Avaliar se as poses atuais do `app-mascot` também migram para componentes isolados. Isso fica fora do escopo desta entrega, salvo decisão do PO.

## Plano do arquiteto para B3 (20/12/2026)

- **Componente:** `app-mascot-checklist` (`MascotChecklistComponent`) em `frontend/src/app/shared/components/mascot-checklist/`, com `.ts`, `.component.svg` (como o `app-mascot`; até `2026-12-24` era `.html`), `.scss`, `.spec.ts` e `index.ts`. `OnPush`, sem serviço injetado, sem `pose` e sem `@switch`.
- **Inputs:** `size` (vira `--mascot-size`, mesmo `clamp()` padrão do `app-mascot`) e `animated` (padrão `true`; com `false`, figura parada no estado final).
- **Gradiente:** id único por instância (`app-mascot-checklist-g-N`). O id fixo do protótipo colidiria entre instâncias.
- **Movimento reduzido:** mixin `still` em `:host-context(html.app-reduced-motion)` e em `@media (prefers-reduced-motion: reduce)`. O estado base dos checks é "marcado" (`stroke-dashoffset: 0`) e a animação parte do traço apagado, para os checks nunca sumirem sem animação.
- **i18n:** chave `statusMascotChecklist` em `frontend/src/assets/i18n/pages/status/{pt-BR,en-US,es-ES}.json`, usada literalmente no template para o `check:i18n` validar.
  - pt-BR: "Diabinho segurando uma prancheta com um checklist"
  - en-US: "Little devil holding a clipboard with a checklist"
  - es-ES: "Diablillo con una tablilla sujetapapeles y una lista de verificación"
- **Corpo compartilhado:** não extrair agora. Um componente filho dentro do `<svg>` perderia o encapsulamento de estilo das animações e arriscaria o visual e os testes atuais. A extração (`svg:g[appMascotBody]`) fica para B5, quando houver dois ou mais componentes isolados.
- **Barrel:** exportar o componente em `shared/components/index.ts`, sem integrar em nenhuma página.
- **Testes:** aria-label traduzido, três checks, tamanho por variável CSS, classe parada com `animated=false`, gradiente único por instância e SVG sem texto.
- **Riscos:** corpo duplicado pela terceira vez (dívida para B5); pivôs com `transform-box: view-box` a validar no Safari/iPhone; o visual depende da D1.

## Plano do arquiteto para B7 (21/12/2026)

São 16 desenhos: o padrão e mais 15 datas (a tabela acima lista as 15 datas).

- **Componente da marca:** `app-brand-mark` (`BrandMarkComponent`) em `frontend/src/app/shared/components/brand-mark/`, com template `.svg` externo e o corpo desenhado uma vez. Recebe `version` por input; o header e o footer passam a versão do dia.
- **Peças isoladas:** ficam em `brand-mark/pieces/`, cada uma com o 4+1 e usada como `<svg:g appBrandX>`:
  - `trident`, `christmas-hat`, `party-hat`, `witch-hat`, `leather-cap`, `heart-scepter` e `umbrella`;
  - `flag`, uma peça só com input `stripes` (e `emblem` para o coração do BDSM);
  - `ribbon`, uma peça só com input `color`.
- **Escolha da data:** `BrandVersionService` (`core/services/`) com `resolveBrandVersionId(date)`.
  - Reaproveita `loading-seasons.json` para as temporadas. As campanhas ficam num JSON novo, `core/config/brand-versions.json`, para a versão não depender de chave de i18n.
  - Usa o relógio injetado pelo token `LOADING_TAGLINE_CLOCK`.
  - Um teste de alinhamento garante que toda data `brandCampaign*` tem versão.
- **Header e footer:** o `<img src="brand-mark.svg">` vira `<app-brand-mark>` com as mesmas classes, `title` e tooltip. O hover com `app-devil-figure` trident continua igual.
- **Enquadramento:** `-6 -9 100 100` na marca e no trident do hover, para não cortar os chapéus e as bandeiras e não haver salto no hover. O diabinho padrão fica cerca de 2% menor.
- **Acessibilidade:** o SVG da marca é decorativo (`aria-hidden`). O nome do link continua no `aria-label` do `<a>`, e a campanha continua no `title` e no tooltip. Nenhuma chave de i18n nova.
- **Blocos:**
  - B7.1: config e serviço.
  - B7.2: componente e peças, começando por um teste rápido do namespace SVG. Se ele falhar, o plano B é um componente único com `@switch`.
  - B7.3: header e footer.
  - B7.4: documentação, limpeza e validação completa.
- **Riscos:**
  - Namespace SVG das peças.
  - Com o app aberto na virada do dia, a marca só muda ao recarregar, igual ao tooltip.
  - Corpo do diabinho em quatro lugares (dívida futura).

## Pendências de decisão do PO

| # | Pergunta | Opções |
| --- | --- | --- |
| D2 | Onde o mascote do checklist vai aparecer quando for integrado? | Adiado (21/12/2026): nesta fase o `app-mascot-checklist` não entra em nenhuma página. |
| D5 | Quais outras animações entram na série? | Adiado (21/12/2026): fica para uma fase futura. |

## Checklist de progresso

| Bloco | Descrição | Status |
| --- | --- | --- |
| B0 | Levantamento, protótipo do checklist e este documento | ✅ |
| B1 | Plano do arquiteto (componentes, corpo compartilhado, i18n, testes) | ✅ |
| B2 | Decisões D1, D2 (sem integrar por ora), D6, D7 e D8 do PO | ✅ |
| B3 | Implementação do componente do checklist | ✅ |
| B4 | Validação (auxiliar), revisão (aprovado) e ajustes das observações do revisor; QA não se aplica (componente fora de páginas) | ✅ |
| B5 | Decisões D3 e D4 do PO e protótipo das datas comemorativas | ✅ |
| B6 | Aprovação do protótipo (D9, D10), plano do arquiteto e decisões D11 a D13 | ✅ |
| B7.1 | Config e `BrandVersionService` | ✅ |
| B7.2 | `app-brand-mark` e peças isoladas | ✅ |
| B7.3 | Header e footer usando `app-brand-mark` | ✅ |
| B7.4 | Documentação e validação do escopo | ✅ |
| B8 | Validação (`test:ci` 1654/1654, `build:prod` ok), revisão aprovada após ajuste AAA, QA E2E aprovado (11 datas, header e footer, temas claro e escuro) e stage parcial | ✅ |
| B9 | Ajustes D14 a D16 (laço rosa, Progress Pride, tooltip de 06-12), validação e revisão | ✅ |

Observações em aberto, sem bloquear a entrega:
- O teste do `profile-page` é instável por uma espera fixa de 20 ms. Já existia antes desta entrega e tem correção sugerida em sessão à parte.
- O `frontend/src/environments/build-info.ts` muda só pelo `build:prod` e não faz parte da entrega.

## Onde ficam as datas

As datas estão em quatro arquivos, cada um com uma função. Para mudar uma data, edite o arquivo da linha certa. Datas no formato `MM-DD` são inclusivas, e um intervalo com `from` maior que `to` cruza a virada do ano.

| O que muda na data | Arquivo responsável | Conteúdo |
| --- | --- | --- |
| Desenho da marca (temporadas) e frases do loading | `frontend/src/app/core/config/loading-seasons.json` | Temporadas com intervalos `from`/`to`: `christmas`, `new-year`, `valentine`, `halloween`, `fetish-day` e `bdsm-day`. O id da temporada é o id da versão da marca. |
| Desenho da marca (campanhas) | `frontend/src/app/core/config/brand-versions.json` | Campanhas por dia (`days`) e por mês (`months`): `black-consciousness`, `trans`, `pride`, `lesbian`, `bisexual`, `women`, `violence-women`, `aids` e `sex-workers`. A ordem da lista desempata o mesmo dia (por isso 11-20 mostra `black-consciousness`). |
| Texto do tooltip da marca | `frontend/src/assets/i18n/brand-campaigns/{pt-BR,en-US,es-ES}.json` | Chaves `brandCampaignMMDD` (dia), `brandCampaignMM` (mês) e sufixo `_N` para mais de uma campanha no mesmo dia. |
| Frases do loading por data específica | `frontend/src/assets/i18n/loading-mascot/{pt-BR,en-US,es-ES}.json` | Chaves `loadingTaglineDateYYYYMMDD` (dia) e `loadingTaglineDateYYYYMM` (mês), com sufixo `_N`. Não mudam o desenho da marca. |

Regras:
- **Precedência do desenho:** dia exato, depois temporada com intervalo, depois mês, depois o padrão. Ela está em `resolveBrandVersionId`, em `frontend/src/app/core/services/brand-version.config.ts`.
- **Desenho e tooltip são independentes:** uma data nova de campanha precisa entrar em `brand-versions.json` (desenho) e em `brand-campaigns` (tooltip). O teste de alinhamento em `brand-version.config.spec.ts` falha se uma campanha do tooltip ficar sem desenho.
- **Acessórios e cores de cada versão:** ficam em `frontend/src/app/shared/components/brand-mark/brand-mark.config.ts`.
- **Guia completo:** a seção 3.3 de `frontend/src/app/core/config/README.md` explica como adicionar uma versão nova.
