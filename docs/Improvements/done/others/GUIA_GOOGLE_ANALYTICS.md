# Guia: Google Analytics (GA4) no KinkConsentManager

**Status:** 🗄️ arquivado (17/12/2026). **Decisão do PO: o Google Analytics não será usado**, porque transfere ao Google o comportamento de acesso das pessoas e o produto não quer capturar dados de uso. Mantido só como registro.
**Feature de implementação:** [ConsentimentoCookies](../Features/archived/ConsentimentoCookies/PLANO_IMPLEMENTACAO_FRONTEND.md) (arquivada junto com este guia).
**Origem:** pedido do PO em 17/12/2026, depois do [guia do Search Console](./GUIA_GOOGLE_SEARCH_CONSOLE.md): "e para o Google Analytics?".
**Relacionado:** `TelemetryService` (Application Insights, `frontend/src/app/core/services/telemetry.service.ts`), CSP em `frontend/nginx.conf`, política de privacidade (`frontend/src/assets/i18n/pages/info/privacy/`), regra `R-GOV-ACCOUNT-DELETION` em [PROJECT_GUIDELINES.md](../PROJECT_GUIDELINES.md).

## 1. Search Console x Analytics

| | Google Search Console | Google Analytics 4 |
|---|---|---|
| O que mostra | Como o site aparece **na busca do Google**: consultas, impressões, cliques, posição, erros de indexação | O que as pessoas fazem **dentro do site**: visitas, páginas vistas, origem do tráfego, retenção, eventos |
| Precisa de código no site | Não (verificação por DNS) | **Sim**: script do Google (`gtag.js`) carregado no navegador |
| Usa cookies | Não | **Sim** (`_ga`, `_ga_<id>`) |
| Impacto em privacidade | Nenhum | Envia dados de navegação ao Google (terceiro) |

Para SEO, o Search Console já responde "quantas pessoas chegam pela busca e por quais termos". O GA4 só é necessário para entender o comportamento depois da chegada.

## 2. Decisões do PO antes de ligar

O GA4 entra em conflito direto com regras que o produto já promete. Nada aqui é bloqueio técnico, mas cada item precisa de decisão explícita.

1. **Consentimento (LGPD).** O tema do site (vida sexual, práticas BDSM) é **dado pessoal sensível** pela LGPD (art. 5º, II). Só visitar `/checklist` já indica interesse. O GA4 deve começar **desligado** e só carregar depois de um "Aceito" explícito num banner de cookies. Sem consentimento, nenhum script do Google é baixado.
2. **Política de privacidade.** Hoje ela diz que não há terceiros para marketing nem anúncios, e cita cookies só para "monitoramento técnico". Com GA4, é preciso acrescentar nos 3 idiomas: Google como operador, finalidade (estatística de uso), cookies `_ga`, retenção, como retirar o consentimento e que **as respostas do checklist nunca são enviadas**.
3. **Sem Google Signals e sem anúncios.** No painel do GA4, desligar Google Signals, personalização de anúncios e vínculo com Google Ads. Sem isso, os dados de navegação podem ser cruzados com o perfil da conta Google da pessoa.
4. **Já existe telemetria.** O `TelemetryService` (Application Insights) já mede páginas vistas e eventos técnicos com Zero-Knowledge e fica desligado em produção por padrão. Se o objetivo é só "quantas visitas e quais páginas", ligar o Application Insights ou uma ferramenta sem cookies (seção 8) evita o banner e a mudança na política.

Recomendação: se o objetivo for SEO, começar só com o Search Console. Ligar o GA4 só se houver uma pergunta de produto que ele responda e o Search Console não.

## 3. Criar a conta e a propriedade no GA4

1. Acesse <https://analytics.google.com> com a conta do projeto (a mesma do Search Console, de preferência).
2. **Administrador → Criar → Conta** (nome: `Kink Consent Manager`). Em "Compartilhamento de dados", **desmarque tudo** (produtos e serviços do Google, suporte técnico pode ficar, especialistas de conta, comparativo de mercado).
3. **Criar propriedade:** nome `kinkconsentmanager.com`, fuso `(GMT-03:00) São Paulo`, moeda `BRL`.
4. **Fluxo de dados → Web:** URL `https://kinkconsentmanager.com`, nome `Produção`.
   - Em **Medição otimizada**, deixe ligado só **Visualizações de página** (com "mudanças no histórico do navegador", que cobre a navegação da SPA) e **Rolagens**. Desligue **Pesquisa no site**, **Interações de formulário**, **Downloads de arquivos** e **Cliques de saída**: eles podem capturar texto e nomes de arquivo.
5. Copie o **ID da métrica**, no formato `G-XXXXXXXXXX`. É isso que o app usa. Ele não é segredo.
6. **Administrador → Coleta e modificação de dados:**
   - **Coleta de dados**: Google Signals **desligado**; "dados granulares de local e dispositivo" **desligados** para o Brasil/todas as regiões.
   - **Retenção de dados**: 2 meses (o mínimo), a não ser que o PO decida outro prazo.
7. **Administrador → Vinculações de produtos → Search Console:** vincule a propriedade de domínio criada no [guia do Search Console](./GUIA_GOOGLE_SEARCH_CONSOLE.md). Assim os relatórios de busca aparecem também no GA4.

## 4. Por que não colar o snippet do Google no `index.html`

O Google sugere colar no `<head>` um `<script async src="https://www.googletagmanager.com/gtag/js?id=G-...">` seguido de um `<script>` inline. Neste projeto isso não funciona e não deve ser feito:

- A CSP do `nginx.conf` é `script-src 'self'`: bloqueia o script inline e o domínio do Google. O `index.html` só tem um script externo, o `boot-watchdog`, justamente por isso.
- O snippet carrega o GA4 **antes** de qualquer consentimento.
- Em SPA, o `gtag` só registra a primeira página, a menos que se trate a navegação do Angular.
- A URL do link compartilhado (`/checklist/shared/<token>`) iria inteira para o Google. O token é a chave de acesso ao checklist de alguém e **nunca** pode sair do navegador.

## 5. Como integrar no projeto (quando aprovado)

Mesmo padrão do `TelemetryService`: serviço em `core/services/`, carregamento sob demanda e no-op quando desligado.

### 5.1 Configuração

| Onde | Chave | Padrão |
|---|---|---|
| `environments/` (`environment.ts` e `environment.prod.ts`) | `analytics: { enabled: boolean; measurementId: string }` | `enabled: false`, `measurementId: ''` |
| Build (CI/CD e `Dockerfile`) | `KCM_GA_ENABLED` e `KCM_GA_MEASUREMENT_ID` | vazio = desligado |

Um script `scripts/analytics-config-updater.js`, chamado pelo `environment-build-orchestrator.js`, grava os valores no environment (igual ao `external-identity-config-updater.js`). `measurementId` só é aceito se casar com `^G-[A-Z0-9]{6,12}$`; qualquer outra coisa mantém desligado.

### 5.2 Comportamento

1. **`AnalyticsService`** (`core/services/analytics.service.ts`):
   - Sem `enabled`, sem `measurementId` ou sem consentimento: não faz nada e não baixa nenhum script.
   - Com consentimento: cria `window.dataLayer` e a função `gtag` em TypeScript (não inline), define o **Consent Mode v2** com `ad_storage`, `ad_user_data` e `ad_personalization` sempre `denied` e `analytics_storage` `granted`, e injeta `https://www.googletagmanager.com/gtag/js?id=<id>`.
   - `gtag('config', id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false })`.
2. **Página vista na SPA:** em cada `NavigationEnd`, envia `page_view` com o caminho **sanitizado**:
   - Remove a query string e o fragmento.
   - Troca `/checklist/shared/<token>` por `/checklist/shared/:token`, e qualquer outro parâmetro de rota por `:param`. Reaproveitar a sanitização de URI do `TelemetryService`.
   - `page_title` vem do título da rota (já traduzido), nunca de conteúdo digitado.
3. **Nunca enviar:** respostas, notas, nome de perfil, e-mail, ID de usuário, token, conteúdo de rascunho ou texto de formulário. Eventos personalizados, se houver, só com nomes e enumerações fixas (por exemplo, `export_started` com `format: pdf`).
4. **Consentimento:** um `CookieConsentBannerComponent` (4+1, `OnPush`, textos em i18n nos 3 idiomas) com "Aceitar" e "Recusar", exibido só quando o analytics está ligado no build. A escolha fica em `localStorage` (`kcm:analytics-consent` com `{ granted, version, decidedAt }`) via `StorageService`. Um link "Preferências de cookies" no rodapé reabre o banner. Retirar o consentimento chama `gtag('consent', 'update', { analytics_storage: 'denied' })` e apaga os cookies `_ga*` do domínio.
5. **Inicialização:** `provideAppInitializer` sem `await`, como a telemetria e o aquecimento da API, para não atrasar o bootstrap.

### 5.3 CSP (nginx e qualquer outro host que aplique CSP)

Acrescentar, nas 6 ocorrências do cabeçalho em `frontend/nginx.conf`:

| Diretiva | Acrescentar |
|---|---|
| `script-src` | `https://www.googletagmanager.com` |
| `connect-src` | `https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com` |
| `img-src` | `https://*.google-analytics.com https://www.googletagmanager.com` |

Sem `'unsafe-inline'`: a função `gtag` vive no bundle.

### 5.4 Regras do projeto que precisam ser cumpridas

- **`R-GOV-ACCOUNT-DELETION`:** no logout e na exclusão de conta (`DeleteAccountPanelComponent.onConfirmDelete`), apagar os cookies `_ga*`. A chave de consentimento é do aparelho, não da conta, então pode ficar.
- **i18n:** banner, botões, `aria-label` e o texto da política nos 3 idiomas, com `npm.cmd run check:i18n` limpo.
- **Testes Jest:** sem consentimento nenhum `<script>` é injetado; com consentimento o script entra uma vez; o `page_view` sai com o token mascarado; retirar o consentimento apaga os cookies; build com ID inválido fica desligado.
- **Páginas `noindex`:** continuam medidas (é estatística de uso, não indexação), mas com o caminho sanitizado.

## 6. Como conferir depois do deploy

1. Abra o site numa aba anônima, aceite os cookies e navegue por 3 ou 4 páginas.
2. No GA4: **Relatórios → Tempo real**. Suas visitas aparecem em até 1 minuto, com as páginas visitadas.
3. Para depurar: **Administrador → DebugView**, com a extensão "Google Analytics Debugger" ligada no navegador.
4. Recuse os cookies em outra aba anônima e confira no DevTools (aba Network, filtro `google`) que nenhuma requisição ao Google sai.
5. Abra um link compartilhado e confira em **Tempo real** que a página aparece como `/checklist/shared/:token`, sem o token.

## 7. O que acompanhar no GA4

| Relatório | Pergunta que responde |
|---|---|
| **Aquisição → Aquisição de tráfego** | De onde as pessoas vêm (busca orgânica, direto, redes sociais, links) |
| **Engajamento → Páginas e telas** | Quais páginas são mais vistas e quanto tempo ficam |
| **Engajamento → Eventos** | Quantas pessoas começam o checklist e quantas exportam (se esses eventos forem criados) |
| **Retenção** | Quantas voltam depois de dias ou semanas |
| **Search Console** (depois de vincular) | Consultas de busca que trazem visitas, junto com o comportamento no site |

O número no GA4 vai ser **menor que o real**: quem recusa os cookies ou usa bloqueador de anúncios não aparece. O Search Console continua sendo a fonte confiável para o tráfego vindo da busca.

## 8. Alternativas sem cookies

Se o objetivo for só contar visitas e páginas, estas opções não usam cookies, não precisam de banner e combinam melhor com o pilar *privacy-first*:

- **Application Insights** (já integrado): ligar `telemetry.enabled` e a connection string no build. Já é Zero-Knowledge.
- **Cloudflare Web Analytics** (se o domínio passa pela Cloudflare): gratuito, sem cookies, ativado no painel.
- **Plausible** ou **Umami** (este pode ser auto-hospedado): sem cookies, com um único script leve.
