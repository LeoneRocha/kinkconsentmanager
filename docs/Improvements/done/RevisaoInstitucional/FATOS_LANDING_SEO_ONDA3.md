# Onda 3 (B3 Landing + B6 SEO): fatos conferidos no código (18/12/2026)

Levantamento do `arquiteto`, somente leitura. V = verdadeiro, F = falso/impreciso, I = não confirmado. "FP1" = fato já conferido em [FATOS_PRIVACIDADE_ONDA1.md](FATOS_PRIVACIDADE_ONDA1.md).

## Decisões do PO

Ver a seção "Decisões do PO (onda 3)" no fim deste arquivo.

## 1. Pontos que mudam o texto

1. **"Criptografia / cifrado / encrypted"** aparece em quase todas as descrições de SEO (`seoLanding`, `seoChecklistStart`, `seoAbout`, `seoHelp`, `seoDownload`, `seoPrivacy`, `seoTerms`), no `index.html` (description, keywords, JSON-LD, noscript) e no `site.webmanifest`. É só parcialmente verdadeiro: o conteúdo fica embaralhado, mas o servidor abre a cópia on-line (D9). Em 160 caracteres não cabe a ressalva.
2. **D5 ("sim, talvez e não"):** pt-BR `landingFeatureLimitsTagline`, `landingStoryStructureBody`, `landingStoryExperienceBody`; `seoChecklistStartTitle`, `seoChecklistStartDescription`. O mesmo vale para en-US ("Yes, maybe, and no", "yes/no/maybe") e es-ES ("sí, no, quizás").
3. **Escala real** (rótulos de `assets/i18n/common/*.json`, bloco `scales`):

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `not_applicable` | Não se aplica | Not Applicable (N/A) | No aplica |
| `hard_limit` | Limite Rígido (Não) | Hard Limit (No) | Límite Rígido (No) |
| `soft_limit` | Limite Flexível (Ressalvas) | Soft Limit (With caveats) | Límite Flexible (Con reservas) |
| `curious` | Curiosidade / Talvez | Curious / Maybe | Curiosidad / Tal vez |
| `enjoy` | Gosto / Apreciado | Enjoy / Like | Me gusta / Apreciado |
| `favorite` | Favorito | Favorite | Favorito |

4. **Link:** os botões reais são "Gerar novo link" (apaga o anterior) e "Excluir link". "Renove ou encerre/cancele" deve seguir os botões. "Link protegido/seguro" é impreciso: qualquer pessoa com o link vê, sem conta. Usar "link privado: só quem recebe o link vê".
5. **Comparação:** não existe função que compare dois checklists. Slide `landingStoryMutual*` ("Compare marcações reais…", "interesses em comum ficam evidentes") e `landingFeatureLimitsBody` ("Os dois consultam o mesmo registro") precisam dizer que cada pessoa preenche o seu e vocês comparam juntos, na conversa.
6. **Salvamento:** sem conta, tudo fica só no aparelho (rascunho embaralhado). Com conta, o salvamento on-line vem LIGADO por padrão; há um único interruptor para ligar/desligar (não é escolha item a item). `landingHeroPrivacy` ("Dados ficam no aparelho por padrão; sincronize só se quiser") e `landingFeaturePrivacyBody` ("Você escolhe o que sobe") estão imprecisos.
7. **Modos de preenchimento (nomes da tela):** "Por etapas", "Folha compacta (Modo Clássico)", "Página única (Visão Completa)" (`pages/checklist/start/pt-BR.json:13-21`). Trocar "guiado", "clássico", "visão ampla", "completo".
8. **Exportar:** PDF, imagem (PNG), planilha (Excel), CSV, imprimir e arquivo de backup (JSON). Link só com conta, checklist salvo on-line e completo.
9. **Histórico (`landingStoryRevise*`, "mantenha o histórico útil"):** existe histórico de checklists só no plano pago (iniciar novo cria outro e o anterior fica no histórico); no plano grátis, iniciar novo substitui o atual (`docs/README.md:89`, `docs/Features/done/HistoricoChecklists`). Não há histórico de versões do mesmo checklist.
10. **Grátis:** existe `PlanTier.Free` e `Paid`, sem cobrança nesta fase (`UserKink.cs:22-23`). O sistema não pede cartão. Ver decisão do PO.
11. **Instalar:** não há app de loja. É um app web instalável (PWA) pelo navegador ("Apps nativos em breve; no Chrome, já funciona como app", `pages/download`). "Baixe o app", "Get the app", "Descarga la app" e en-US `seoDownloadTitle` "Download your checklist as PDF" estão imprecisos.
12. en-US `seoDownloadDescription` "secure sharing with partners": o link abre para qualquer pessoa que o tenha, não só parceiros.

## 2. Depoimentos (D6)

| Slide | Quote | QuoteFoot atual |
|---|---|---|
| problem | "Preferências num app, limites noutro, combinados só na cabeça…" | "Relato frequente entre casais e dinâmicas" |
| structure | "Com o mesmo painel aberto, a gente parou de brigar…" | "Sobre alinhar a leitura" |
| privacy | "Precisava de um lugar sério para preferências…" | "Sobre soberania dos dados" |
| share | "Um link objetivo encerrou dias de mensagens cruzadas…" | "Sobre reduzir ruído" |
| revise | "O que era firme ontem pode ficar em pausa amanhã…" | "Sobre revisão contínua" |
| conversation | "Em vez de ‘talvez um dia…’, abrimos o painel…" | "Sobre destravar o diálogo" |
| mutual | "Descobrimos sobreposições que a gente nunca tinha colocado na mesa." | "Sobre leituras cruzadas" |
| experience | "Deixou de ser um formulário isolado e virou a referência…" | "Sobre uso recorrente" |

- Render: `landing-story.config.ts:24-105` (chaves fixas `quoteKey`, `quoteFootKey`), `landing-story-band.component.html:59-73` (`<blockquote>` + `<footer>` opcional), leitura em voz alta junta quote + quoteFoot (`landing-story-band.component.ts:51-60`).
- Marcar no próprio `QuoteFoot` não exige TS/HTML. Uma nota única exige chave nova + HTML (+ TS se entrar na leitura em voz alta).
- `landingStoryProblemQuote` usa "app" e "play" (jargão).
- `landing-page.component.spec.ts` usa textos mockados: mudar o JSON real não quebra.

## 3. Textos fixos fora do i18n

| Arquivo | Texto | Observação |
|---|---|---|
| `frontend/src/index.html:5,38,57` | `<title>`, `og:title`, `twitter:title` = `seoLandingTitle` pt-BR | Manter igual ao i18n pt-BR, na mão (nenhum spec confere) |
| `index.html:17,41,60` | `description`, `og:description`, `twitter:description` = `seoLandingDescription` pt-BR | Idem |
| `index.html:21` | `keywords` (contém "criptografia") | — |
| `index.html:52,65` | `og:image:alt`, `twitter:image:alt` (diferentes entre si, "consentimento consensual", "navegação segura") | Uniformizar |
| `index.html:87,89-92` | JSON-LD `description` e `featureList` ("criptografia", "seguro", "download fácil do checklist") | — |
| `index.html:479-481` | Falha de inicialização: "Seus dados continuam guardados neste aparelho." | Sugerir "Suas respostas guardadas neste aparelho continuam lá." |
| `index.html:493-496` | `<noscript>` ("gratuito", "criptografia") | — |
| `index.html:473` | Splash festivo em inglês | Fora do escopo (mascote, seção 9) |
| `frontend/public/site.webmanifest` | `description` em inglês: "…safe browsing, encrypted data protection…"; `lang` en-US | Um único arquivo, não por cultura |
| `frontend/scripts/seo-files-generator.js` | Sem texto de marketing (só sitemap e robots) | Nada a revisar |
| `checklist.routes.ts:15` | `title: 'Checklist Compartilhado — Kink Consent Manager'` | Rota noindex; fora do escopo |

## 4. Limites e testes de SEO

- `frontend/src/app/core/seo/seo-routes.parity.spec.ts:84-94`: nas 3 culturas, **título com 50 a 60 caracteres** e **descrição com 140 a 160**, para as 7 rotas (`/`, `/checklist`, `/about`, `/help`, `/download`, `/privacy`, `/terms`). Título + descrição não pode conter "kinksheet".
- O sufixo " — Kink Consent Manager" ocupa 23 caracteres: sobram cerca de 27 a 37 para o resto do título.
- O redator deve contar os caracteres de cada título e descrição nas 3 culturas antes de entregar.
- `seoPrivacy*` e `seoTerms*` entram nesta onda (SEO), mas devem ficar coerentes com a Privacidade e os Termos, que serão reescritos por último.

## 5. Jargão a trocar

| Termo | Trocar por |
|---|---|
| criptografia, cifrado, sincronização protegida | "guardado de forma embaralhada", "salvo na sua conta"; em SEO, ver decisão do PO |
| sincronize / sincronização | "salve na sua conta para abrir em outros aparelhos" |
| link protegido/seguro, renove ou encerre/cancele | "link privado", "Gerar novo link", "Excluir link" |
| backup | "arquivo de backup" |
| soberania dos dados | "controle dos seus dados" |
| app, play (depoimento) | "aplicativo", "cena" |
| navegação cuidadosa / navegação segura | retirar (vago) |

## Decisões do PO (onda 3, 18/12/2026)

- **Preço:** não prometer "grátis/gratuito" sem contexto. Dizer que dá para usar livremente, sem cadastro e sem plano pago; criar conta (login) libera salvar on-line e compartilhar por link.
- **Criptografia no SEO e no `index.html`:** trocar por "privado" (ex.: "privado: sem conta, fica só no seu aparelho"). Não usar "criptografia" onde não cabe a ressalva.
- **Comparação:** reescrever o slide "Sobreposição" e `landingFeatureLimitsBody`: cada pessoa preenche o seu, e vocês comparam juntos na conversa. O slide fica.
- **Depoimentos fictícios:** uma nota única abaixo do carrossel (chave nova nas 3 culturas, mais ajuste no HTML; avaliar se entra na leitura em voz alta). Os `QuoteFoot` ficam sem a marca.
