achar infantil. Uma loja de aplicativos também pode olhar com mais rigor.
Detalhe demais para ícone pequeno. Em 16 e 32 px, que vimos nas renderizações, o diabinho com tridente vira uma mancha vermelha. Um logo precisa funcionar nesse tamanho.
Por que vale manter o diabinho

Dá personalidade e alivia o tema. Erros, loading e easter eggs ficam mais acolhedores, e a comunidade kink responde bem a humor.
Marca forte nesse nicho costuma ter algum humor. O FetLife é bem informal. Mas o logo deles é sóbrio, e o tom brincalhão fica no conteúdo e nas campanhas.
O que eu recomendaria

Logo sóbrio no favicon, no ícone do PWA e do iPhone, no header e no rodapé: um símbolo simples e geométrico, legível em 16 px. Pode guardar um traço sutil da marca, como a ponta da cauda ou um chifre estilizado, sem ser um personagem.
Diabinho como mascote, aparecendo só em momentos de pausa e de alívio:
no loading do modo festivo;
nas páginas 404, 403 e de erro;
na sessão expirada;
no hover da marca;
no easter egg da página Sobre.
Opcional: usar o modo sober/festive, que já existe no build, para decidir também se o hover da marca mostra o diabinho.
Assim o app parece sério onde precisa transmitir confiança e mantém o humor onde ele ajuda. Os ícones antigos estão no histórico, então dá para voltar ou testar alternativas sem perder nada.











Prompt para o Claude Code: novo loading animado (Kink Consent Manager)


Contexto
Você está no repositório do Kink Consent Manager (site kinkconsentmanager.com). Quero substituir o indicador de loading atual do frontend por uma animação temática, leve e acessível. Identidade visual: fundo escuro #0f172a, vermelho #dc2626, claro #f8fafc. Público adulto, tom BDSM/kink elegante e bem-humorado, sem nudez nem nada explícito.

Passo 1: investigar antes de mudar
- Encontre TODOS os pontos onde existe loading: o carregamento inicial (index.html/splash, antes do bundle JS), o fallback de rotas lazy (Suspense ou equivalente) e os spinners de botões e chamadas à API.
- Me mostre a lista com os caminhos dos arquivos e o plano antes de editar.
- Atenção: já houve um bug de tela preta no carregamento mobile (veja docs/bug/ANALISE_TELA_PRETA_CARREGAMENTO_MOBILE.md). O novo loading não pode piorar isso. O splash inicial deve aparecer mesmo antes do JS carregar, então use HTML + CSS inline no index.html, sem depender do framework.

Passo 2: criar um componente de loading com duas variantes, selecionáveis por prop ou config
Variante A, "Diabinho do chicote" (padrão):
- Um boneco em SVG de traço simples (estilo stick figure arredondado, linha #f8fafc): cabeça com dois chifres pequenos vermelhos, corpo, braços e pernas, e uma cauda de diabo com ponta em seta, vermelha.
- Loop de cerca de 1,6 s: o braço do chicote sobe por trás da cabeça, desce num arco rápido, e o chicote (um path curvo) se estica e "estala" na ponta.
- O estalo é um flash curto na ponta (círculo vermelho escalando de 0 a 1 com opacidade 1 a 0) mais 3 ou 4 linhas de impacto radiais.
- Detalhes secundários: a cauda balança suavemente e o corpo dá um pequeno "quique" no estalo.
- Abaixo, o texto opcional "Carregando…" (i18n) com três pontinhos animados.

Variante B, "Abstrata":
- Um chicote/corda em SVG que desenha um laço com stroke-dasharray/stroke-dashoffset, se aperta num nó e estala, com o mesmo flash vermelho. Depois desfaz e repete.
- Alternativa aceitável: algemas/anéis entrelaçados pulsando.

Requisitos técnicos
- Apenas SVG inline + CSS (keyframes). Sem bibliotecas novas (nada de Lottie, GSAP ou framer-motion) e sem imagens externas.
- Animar só transform e opacity (e stroke-dashoffset na variante B), para rodar fluido em celular fraco. Use transform-origin correto nos membros (ombro, quadril, base da cauda).
- Tamanho total do componente abaixo de 6 KB.
- Acessibilidade: role="status", aria-live="polite" e texto acessível "Carregando" traduzido. Com @media (prefers-reduced-motion: reduce), mostre o boneco parado com um pulso de opacidade bem sutil, ou estático.
- i18n: o texto precisa existir nos três idiomas do sistema, e SÓ neles: pt-BR "Carregando…", en-US "Loading…", es-ES "Cargando…". Siga o padrão de i18n que já existe no projeto.
- Responsivo: ~96 px no mobile e ~128 px no desktop, centralizado, com fundo #0f172a para evitar flash branco.
- O spinner pequeno de botões pode continuar simples: crie uma versão mini (só a ponta do chicote estalando, 16 a 20 px) ou mantenha o atual. Me diga o que você recomenda.
- Arquivos em UTF-8 sem BOM, conferindo os acentos.

Passo 3: integrar
- Use o componente no fallback de rotas e nos estados de carregamento de página.
- Coloque a versão HTML/CSS equivalente da variante A no splash do index.html e remova o splash assim que o app montar.
- Não altere lógica de negócio, rotas nem API.

Passo 4: validar
- Rode o build e os testes afetados. Se houver testes de snapshot ou de UI do loading, atualize-os.
- Não rode fluxos que enviem e-mail.
- Me entregue: a lista de arquivos alterados, o tamanho final do SVG/CSS, e como testar no celular (incluindo prefers-reduced-motion).

Regras
- NÃO faça commit, push nem PR. Eu reviso e commito.
- Não imprima segredos nem abra arquivos de credenciais.
- Se tiver dúvida de design, siga a variante A como padrão e anote as alternativas.


Status de implementação (2026-12-16)

Entregue
- Componente `app-loading` (`frontend/src/app/shared/components/app-loading/`): variantes `devil` (padrão) e `abstract`, tamanhos `sm`/`md`/`lg`, `showLabel`, `role="status"`, reduced motion (`prefers-reduced-motion` e `html.app-reduced-motion`).
- Splash do `index.html` em HTML + CSS inline (variante A), com `.kcm-boot-loader` preservado e textos fixos em inglês ("Loading…" e "Kneel, server. We have guests arriving…"); as frases sazonais existem só no componente. Exceção de i18n registrada no `index.html` e em `docs/ARCHITECTURE.md`.
- i18n: `loadingGeneric` e as frases `loadingTagline*` (tabela abaixo) em `loading-mascot/{pt-BR,en-US,es-ES}.json` (pasta própria, carregada no bloco inicial junto de `common/`), namespace `ui`. A mesma pasta guarda as chaves `mascotEasterEgg*` do easter egg do mascote; `aboutMeetMascotCta` fica em `pages/info/about/` por ser texto da página Sobre.
- Frase de apoio sorteada por `LoadingTaglineService` (`frontend/src/app/core/services/loading-tagline.service.ts`), com relógio e aleatoriedade injetados por token (`LOADING_TAGLINE_CLOCK`, `LOADING_TAGLINE_RANDOM`). O componente `app-loading` sorteia uma única vez, na criação. Config em `core/services/loading-taglines.config.ts` (`LOADING_TAGLINE_SEASONS`, `DEFAULT_LOADING_TAGLINE_KEYS`, `resolveLoadingTaglineKeys`).
- Fallback global de navegação no `app.component` (150 ms de atraso). Desde 2026-12-17 usa sempre o spinner sóbrio (`variant="spinner"`), mesmo no modo festivo; o diabinho fica no loading inicial e no easter egg.
- Integrações: o `app-loading` é usado só no fallback de navegação, no easter egg e na `activate-account-page`. Decisão do PO: as telas de importação (`shared-checklist-page`, `export-page`, `import-loading-overlay`) mantêm o loading existente.
- Easter egg (escopo extra aprovado): duplo clique no badge ou no título da marca mostra o loading em tela cheia por 15 s (`LoadingEasterEggService`); fecha com Esc ou clique.
- Testes Jest do componente, do serviço, do header, do `app.component` e do `index.html`.
- Tempos configuráveis em `frontend/src/app/core/config/ui-behavior.json` (token `UI_BEHAVIOR_CONFIG`): `loading.navigationDelayMs` (150) e `loading.easterEggDurationMs` (15000). Importado no bundle, sem fetch.
- Tempo mínimo inicial (decisão do PO): `loading.initialMinDisplayMs` (1600 ms, um ciclo do chicote). No modo festivo, em toda entrada e reload, fora das páginas públicas indexáveis, o `app.component` mantém um overlay (`initialLoadingVisible`) até a primeira navegação terminar E o tempo desde o início da página (`performance.now()`, via token `APP_CLOCK_NOW`) chegar a 1600 ms. Em conexão lenta que já passou disso, não acrescenta espera. Some com fade de 200 ms (só `opacity`). Com movimento reduzido (`prefers-reduced-motion` ou `app-reduced-motion`) não espera nem faz fade. O overlay usa a frase `loadingTaglineDefault2` (via `taglineKey` do `app-loading`) para dar continuidade ao splash, e o fallback de navegação não aparece junto. Os demais tempos ficam como estão.
- Histórico: em 2026-12-16 outra sessão passou o mínimo para "só no primeiro carregamento da sessão (`sessionStorage`, chave `kcm:initial-loading-seen`), em todas as rotas e modos". **Revertido por decisão do PO em 2026-12-17:** o mínimo (`loading.initialMinDisplayMs`, hoje 1500 ms no `ui-behavior.json`) vale **só no modo festivo**, em toda entrada e reload, contado desde o início da página (`APP_CLOCK_NOW`). Não vale em páginas públicas indexáveis (`data.seo` / `public-seo-routes.json`), no modo sóbrio nem com movimento reduzido. A chave `kcm:initial-loading-seen` deixou de ser usada.
- Risco de SEO: o overlay pode atrasar a pintura do conteúdo da landing (LCP) em até 1,6 s em conexão rápida. Mitigação: o limite de 1,6 s é contado desde o início da página (não soma ao carregamento), o splash do `index.html` continua sendo o primeiro paint, e movimento reduzido pula a espera.

Modos do loading (decisão do PO, 2026-12-16)
- `loading.mode` em `ui-behavior.json`: `sober` (padrão) ou `festive`.
- `sober`: spinner neutro (`spinner-figure`, anel que respeita o tema do app via tokens `--kcm-accent-primary`, `--kcm-border-strong` e `--kcm-text-primary`) com "Carregando…", sem boneco, sem frase e sem tempo mínimo: o loading só aparece enquanto o site realmente carrega (primeiro load e reload após erro de chunk). O fallback de navegação segue em 150 ms.
- `festive`: comportamento anterior (diabinho, frase sorteada e tempo mínimo de 1600 ms fora das rotas indexáveis).
- `app-loading`: `variant` aceita `auto` (padrão, segue o modo), `spinner`, `devil` e `abstract`; a frase só aparece com a figura devil/abstract ou com `taglineKey`.
- Splash do `index.html`: só HTML e CSS, sem JS. Segue o modo no build (`scripts/boot-loader-mode-updater.js` grava `data-kcm-loader` no `<html>`, no `prebuild` e no `prestart`). O splash não conhece o tema salvo (exigiria JS), então o spinner sóbrio é neutro (cor do texto, claro/escuro pelo sistema).
- Como ligar o festivo: `loading.mode` = `"festive"` no JSON, ou a variável de build `KCM_LOADING_MODE`.
- Easter egg: sempre ativo em qualquer modo, com o diabinho e a frase.

Decisões do PO
- Fundo do splash adaptativo ao tema; o boneco tem fundo transparente (sem cartão). Visual: diabinho flat vetorial chibi (cabeça grande, corpo pequeno), gradiente vermelho `#ef4444`-`#b91c1c`, chifres e cauda curvos preenchidos, braço em cápsula e chicote afilado em `currentColor` (legível nos dois temas); estalo com flash, anel e faíscas; squash and stretch no estalo e piscar dos olhos. A variante `abstract` usa corda grossa com gradiente e duas argolas.
- Criar o fallback global de navegação.
- Texto do splash fixo em inglês, com uma frase bem-humorada fixa; no componente, a frase é sorteada entre as padrão ou as da data comemorativa (decisão posterior do PO).
- Spinner de botão (`fa-spinner`): mantido.
- Defaults: skeletons dos checklists e `import-loading-overlay` mantidos; as duas variantes implementadas.

Alternativas anotadas
- Variante `abstract` (laço) disponível via `variant="abstract"`; alternativa de algemas/anéis não implementada.
- Mini versão do spinner de botões (ponta do chicote) não implementada; recomendação: manter o atual.
- Como testar no celular: abrir o app, aplicar throttling lento e navegar entre rotas; ativar "Reduzir movimento" no sistema ou "Reduzir animações" no painel de acessibilidade para ver o boneco parado.

Temporadas (datas inclusivas, data local do navegador)

| Temporada | Datas | Chaves |
| --- | --- | --- |
| Padrão | qualquer outra data | `loadingTaglineDefault1..5` |
| Natal | 12-20 a 12-26 | `loadingTaglineChristmas1..2` |
| Ano Novo | 12-30 a 01-02 (cruza o ano) | `loadingTaglineNewYear1..2` |
| Dia dos Namorados / Valentine | 02-14 e 06-12 | `loadingTaglineValentine1` |
| Halloween | 10-29 a 10-31 | `loadingTaglineHalloween1` |
| Dia Internacional do Fetiche | 01-15 | `loadingTaglineFetishDay1` |
| BDSM Day (24/7) | 07-24 | `loadingTaglineBdsmDay1` |

Frases (pt-BR / en-US / es-ES)

| Chave | pt-BR | en-US | es-ES |
| --- | --- | --- | --- |
| Default1 | Chamando nosso escravo (servidor) para te servir… | Calling our slave (the server) to serve you… | Llamando a nuestro esclavo (el servidor) para servirte… |
| Default2 | Ajoelhe-se, servidor. Temos visitas chegando… | Kneel, server. We have guests arriving… | Arrodíllate, servidor. Llegan visitas… |
| Default3 | Apertando os nós… com consentimento, claro. | Tightening the knots… with consent, of course. | Apretando los nudos… con consentimiento, claro. |
| Default4 | O servidor pediu mais uns segundinhos amarrado… | The server begged for a few more seconds tied up… | El servidor pidió unos segundos más atado… |
| Default5 | Conferindo a palavra de segurança… | Checking the safeword… | Comprobando la palabra de seguridad… |
| Christmas1 | O Papai Noel sabe quem foi safado este ano… | Santa knows who's been naughty this year… | Papá Noel sabe quién se portó mal este año… |
| Christmas2 | Desembrulhando seus presentes… devagarinho. | Unwrapping your presents… slowly. | Desenvolviendo tus regalos… despacito. |
| NewYear1 | Ano novo, limites novos (negociados)… | New year, new (negotiated) limits… | Año nuevo, límites nuevos (negociados)… |
| NewYear2 | Estourando o champanhe e o chicote… | Popping the champagne and cracking the whip… | Descorchando el champán y chasqueando el látigo… |
| Valentine1 | Amarrando corações… com nó de segurança. | Tying hearts together… with a safety knot. | Atando corazones… con nudo de seguridad. |
| Halloween1 | O diabinho escapou da coleira. Aguarde… | The little devil slipped its collar. Hold on… | El diablillo se soltó del collar. Espera… |
| FetishDay1 | Feliz Dia Internacional do Fetiche! Preparando a cena… | Happy International Fetish Day! Setting the scene… | ¡Feliz Día Internacional del Fetiche! Preparando la escena… |
| BdsmDay1 | 24/7 de consentimento. Carregando… | 24/7 consent. Loading… | Consentimiento 24/7. Cargando… |

Como adicionar uma temporada nova
1. Crie as chaves `loadingTagline<Nome><N>` nos três JSONs de `frontend/src/assets/i18n/common/` (namespace `ui`), com paridade.
2. Acrescente `{ id, keys, ranges }` em `LOADING_TAGLINE_SEASONS` (`core/services/loading-taglines.config.ts`), com datas `MM-DD` inclusivas (`from > to` cruza o ano). Em sobreposição, vale a primeira da lista.
3. Rode `npm.cmd run check:i18n` e os specs de `loading-tagline.service.spec.ts`, que validam que toda chave configurada existe nos três idiomas.

Modo só no build, sem `auto` e sem JS no splash (decisão do PO, 2026-12-17)

- O modo `auto` (alternância por recarregamento, com script inline no `index.html`, hash na CSP e `localStorage`) foi removido: o splash não pode ter JS antes do bundle (risco do bug de tela preta). Ficam só `sober` e `festive`.
- O modo vem apenas do build: `boot-loader-mode-updater` grava `data-kcm-loader` no `<html>` (`prebuild` e `prestart`); o Angular lê o mesmo `loading.mode`, então splash e app mostram o mesmo modo.
- No `festive`, nos dias festivos de `loading-seasons.json` muda só a frase; a figura continua o diabinho.
- Correção mantida: o `prestart` roda o orquestrador, como o `prebuild`, para o `npm start` aplicar o modo.
- A chave `kcm:loading-auto-mode` pode ficar órfã no storage de quem já a tinha; nenhum código a lê ou grava.

Frases por data no resource (decisão do PO, 2026-12-17)

- Frase de data específica entra só no resource `loading-mascot/{pt-BR,en-US,es-ES}.json`, sem código nem `loading-seasons.json`: `loadingTaglineDateYYYYMMDD` (dia) ou `loadingTaglineDateYYYYMM` (mês), com sufixo `_N` para várias frases.
- Precedência: dia, mês, temporada, padrão. O mascote usa o mesmo pool. Detalhes e exemplos em `frontend/src/app/core/config/README.md`.
- O resource traz exemplos (Natal 2026, Ano Novo 2027, Carnaval e junho de 2027) que podem ser apagados depois da data.

Sem repetir a última frase (decisão do PO, 2026-12-17)

- O sorteio das frases não repete a última mostrada: a chave escolhida é gravada em `localStorage` e excluída do pool no próximo sorteio (`pickExcluding` em `loading-taglines.config.ts`; `pickAndRemember` em `loading-tagline.service.ts`).
- Chaves separadas por contexto: `kcm:last-loading-tagline` (loading festivo e easter egg de duplo clique) e `kcm:last-mascot-message` (mascote). Escolha de `localStorage` (e não `sessionStorage`) para o "não repete" valer entre recarregamentos e visitas. Não são dados sensíveis nem vinculados ao usuário, por isso ficam fora da exclusão de conta.
- Pool com um só item devolve esse item; storage indisponível, bloqueado ou com lixo segue sem filtro e sem erro.

Sorteio em ciclo sem repetição — "saco embaralhado" (decisão do PO, 2026-12-17)

- Substitui o "não repete só a última": `pickFromBag` (em `loading-taglines.config.ts`) mantém duas pilhas, as pendentes (pool atual menos as já mostradas) e as mostradas. Cada sorteio tira uma frase aleatória das pendentes e a move para as mostradas; quando as pendentes zeram, novo ciclo com o pool inteiro exceto a última mostrada, para a virada não repetir.
- Pool que muda (chave de dia/mês, temporada) é tratado: mostradas fora do pool atual são descartadas.
- Estado `{ shown, last }` em `localStorage`, por contexto: `kcm:loading-tagline-bag` (loading festivo e duplo clique) e `kcm:mascot-message-bag` (mascote). Substituem `kcm:last-loading-tagline` e `kcm:last-mascot-message`, que deixam de ser usadas. Valor inválido no storage vira ciclo novo; storage bloqueado não gera erro.
