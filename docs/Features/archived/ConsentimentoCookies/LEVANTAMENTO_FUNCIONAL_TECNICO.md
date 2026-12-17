# Levantamento Funcional e Técnico — ConsentimentoCookies

**Projeto:** KinkConsentManager · **Feature:** `ConsentimentoCookies`
**Objetivo:** exibir o aviso de cookies ("aceitar/recusar") e só carregar ferramentas de estatística que gravam cookies (Google Analytics 4 e, se usado com cookies, o Application Insights) depois do consentimento explícito da pessoa, em conformidade com a LGPD.
**Data do levantamento:** 17/12/2026
**Status:** 🗄️ arquivada (17/12/2026). Não implementada.

> 🗄️ **Arquivada em 17/12/2026 por decisão do PO.** Não será implementada. Motivo: o Google Analytics transfere ao Google o comportamento de acesso das pessoas, e o produto não quer capturar dados de uso (referência do PO: a FetLife não usa isso). Sem ferramenta de estatística com cookies, o aviso de cookies também não é necessário. Mantida só como registro; para reabrir, o PO precisa rever essa decisão.

**Referências:** [`PLANO_IMPLEMENTACAO_FRONTEND.md`](./PLANO_IMPLEMENTACAO_FRONTEND.md), [`CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md), [Guia do Google Analytics](../../../Improvements/GUIA_GOOGLE_ANALYTICS.md), [Guia do Search Console](../../../Improvements/GUIA_GOOGLE_SEARCH_CONSOLE.md), [SeoIndexacao](../../done/SeoIndexacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md), [PROJECT_GUIDELINES.md](../../../PROJECT_GUIDELINES.md)

## 1. Contexto

- O PO quer medir o uso do site com o **Google Analytics 4**. O GA4 grava cookies (`_ga`, `_ga_<id>`) e envia dados de navegação ao Google.
- O tema do site (vida sexual, práticas BDSM) é **dado pessoal sensível** pela LGPD (art. 5º, II, e art. 11). Só visitar `/checklist` já revela interesse. Para estatística não essencial, a base legal adequada é o **consentimento** livre, informado e inequívoco, que pode ser retirado a qualquer momento (art. 8º, § 5º).
- O produto promete *privacy-first*: o checklist funciona 100% no navegador, sem conta, e a política diz que não há terceiros para marketing nem anúncios.
- Conclusão: nenhuma ferramenta de estatística com cookies pode carregar antes de um "Aceitar" explícito, e recusar tem de ser tão fácil quanto aceitar.

## 2. Estado atual (lido no código em 17/12/2026)

| Item | Estado |
|---|---|
| Aviso de cookies | Não existe. |
| Google Analytics | Não existe. Nenhum script do Google no `index.html`. |
| Application Insights | `TelemetryService` (`core/services/telemetry.service.ts`), carregado sob demanda por `TELEMETRY_SDK_LOADER`. Desligado por padrão (`environment.telemetry.enabled: false`, connection string vazia). Quando ligado, o SDK grava os cookies `ai_user` e `ai_session` (a config atual não usa `disableCookiesUsage`). |
| Cookies próprios | Só o refresh token, em cookie `HttpOnly; Secure; SameSite=Strict`, emitido pela API para quem faz login. É estritamente necessário (autenticação), não precisa de consentimento. |
| `localStorage` / IndexedDB | Preferências (idioma, tema, acessibilidade), rascunho cifrado do checklist, chave AES-GCM não extraível, sacos de frases do loading/mascote, última arma do mascote, data do aquecimento da API. Tudo funcional, local e sem envio a terceiros. |
| CSP | `frontend/nginx.conf`: `script-src 'self' https://accounts.google.com/gsi/client` e `connect-src` sem domínios do Google Analytics. Bloqueia o snippet padrão do GA4. O `staticwebapp.config.json` não define CSP. |
| Política de privacidade | `assets/i18n/pages/info/privacy/{pt-BR,en-US,es-ES}.json`. Seção 9 (`privacySecCookiesTitle` / `privacySecCookiesBody`): "O navegador guarda sua sessão, preferências [...]. Se o monitoramento técnico estiver ativado, ele pode usar cookies para medir o funcionamento do serviço." Não cita Google nem consentimento. |
| Rodapé | `layouts/app-footer` com colunas de links (`shell-footer.config.ts`), incluindo Privacidade e Termos. |
| Avisos existentes | `app-status-banner` fixo no topo (rede, manutenção, 429, sessão expirada). `app-toast-container` fixo em canto inferior (`z-index: 90`). Overlay de acessibilidade, loading e easter eggs. |
| Armazenamento | Todo acesso a storage passa pelo `StorageService` (adapters em `core/storage/`). |

## 3. Requisitos funcionais

| ID | Requisito |
|---|---|
| RF-01 | Na primeira visita (ou quando o consentimento expirar ou a versão mudar), exibir um aviso de cookies **não bloqueante** na parte de baixo da tela, em todas as rotas. |
| RF-02 | O aviso tem dois botões de **mesmo peso visual**: "Aceitar" e "Recusar", e um link para a política de privacidade. Fechar sem escolher (se houver "x") conta como **recusa**. |
| RF-03 | Antes da escolha, nenhuma ferramenta de estatística com cookies é carregada. "Recusar" mantém tudo desligado. "Aceitar" carrega as ferramentas habilitadas no build, sem recarregar a página. |
| RF-04 | A escolha fica gravada no aparelho e vale até expirar (`renewAfterDays`) ou até a versão do consentimento mudar. |
| RF-05 | Um link **"Preferências de cookies"** no rodapé reabre o aviso a qualquer momento, mostrando a escolha atual. |
| RF-06 | Retirar o consentimento (mudar de "Aceitar" para "Recusar") desliga a coleta na hora e apaga os cookies de estatística do domínio (`_ga*` e, se aplicável, `ai_user`/`ai_session`). |
| RF-07 | Se o build não tiver nenhuma ferramenta opcional ligada, o aviso **não aparece** e o link do rodapé fica oculto (decisão D-01). |
| RF-08 | O aviso não aparece por cima do loading inicial, do easter egg nem de diálogos modais, e não cobre o botão principal das telas no celular. |
| RF-09 | Textos, `aria-label` e `title` em i18n nos 3 idiomas. A política de privacidade passa a descrever as ferramentas, os cookies, a finalidade, a retenção e como retirar o consentimento. |

## 4. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF-01 | **Privacidade:** nenhum dado do checklist, nota, perfil, e-mail, ID de usuário ou token sai para terceiros. URLs enviadas ao GA4 são sanitizadas (`/checklist/shared/<token>` vira `/checklist/shared/:token`, sem query string). |
| RNF-02 | **Desempenho:** a checagem do consentimento é síncrona e local (sem rede). O script do GA4 só é baixado depois do "Aceitar". O aviso não atrasa o bootstrap. |
| RNF-03 | **Acessibilidade:** `role="region"` com `aria-label`, foco não aprisionado (não é modal), navegável por teclado, contraste AA nos 4 temas e AAA no alto contraste, respeita movimento reduzido, leitura em voz alta pelo `(focusin)` existente. |
| RNF-04 | **Responsivo/PWA:** largura total no celular com `env(safe-area-inset-bottom)`; cartão no canto em telas largas; não sobrepõe o toast nem o banner de status. |
| RNF-05 | **Padrões do projeto:** componentes 4+1 com `OnPush`, sem template inline; estado em Signals; storage via `StorageService`; Jest com AAA; `check:i18n` limpo; Prettier; Sonar sem novos code smells. |
| RNF-06 | **Segurança:** CSP ampliada só com os domínios necessários do GA4, sem `'unsafe-inline'`. |
| RNF-07 | **`R-GOV-ACCOUNT-DELETION`:** a chave de consentimento é do aparelho, não da conta (decisão D-06); os cookies de estatística são apagados ao retirar o consentimento e na exclusão de conta. |

## 5. Contratos propostos

### 5.1 Configuração

| Onde | Chave | Tipo | Padrão | Uso |
|---|---|---|---|---|
| `core/config/ui-behavior.json` (novo bloco `cookieConsent`) | `policyVersion` | string | `"1"` | Versão do texto de consentimento. Mudou: pergunta de novo. |
| | `renewAfterDays` | integer ≥ 1 | `365` | Depois disso, pergunta de novo. |
| `environments/` (`analytics`) | `enabled` | boolean | `false` | Liga o GA4 no build. |
| | `measurementId` | string | `''` | ID `G-XXXXXXXXXX`. Inválido ou vazio = desligado. |
| Build (CI/CD e `Dockerfile`) | `KCM_GA_ENABLED`, `KCM_GA_MEASUREMENT_ID` | env | vazio | Gravados no environment por `scripts/analytics-config-updater.js`. |
| Build | `KCM_COOKIE_CONSENT_POLICY_VERSION` | env | vazio | Opcional: sobe a versão sem editar o JSON (via `ui-behavior-config-updater.js`). |

### 5.2 Estado gravado

Chave `kcm:cookie-consent` em `localStorage`, via `StorageService`:

```json
{ "analytics": true, "policyVersion": "1", "decidedAt": 1797000000000 }
```

- Ausente, corrompida, com `policyVersion` diferente da atual ou com `decidedAt` mais antigo que `renewAfterDays`: estado `unknown` (mostra o aviso).
- `analytics: false` é uma recusa válida e não volta a perguntar até expirar.

### 5.3 Serviços e componentes (frontend)

| Peça | Local | Responsabilidade |
|---|---|---|
| `CookieConsentService` | `core/services/cookie-consent.service.ts` | Estende `BaseStateService`. Expõe `status` (`unknown`/`granted`/`denied`), `bannerVisible`, `hasOptionalTools`; métodos `accept()`, `reject()`, `openPreferences()`. Lê/grava via `StorageService`. |
| `AnalyticsService` | `core/services/analytics.service.ts` | Carrega o GA4 só com `granted` e build ligado; Consent Mode v2; `page_view` sanitizado em `NavigationEnd`; `revoke()` desliga e apaga cookies. Detalhes no [guia do GA4](../../../Improvements/GUIA_GOOGLE_ANALYTICS.md), seção 5. |
| `CookieConsentBannerComponent` | `layouts/app-cookie-consent-banner/` | Componente do shell (4+1, `OnPush`), lê o serviço e chama `accept()`/`reject()`. |
| Utilitário de cookies | `core/utils/cookie-cleanup.helper.ts` | Apaga cookies por prefixo no domínio atual e no domínio pai (`.kinkconsentmanager.com`), sem regex com backtracking. |
| Sanitizador de URL | reaproveitar a sanitização de URI do `TelemetryService` (extrair para `core/utils/` se preciso) | Mascarar tokens e parâmetros de rota antes de enviar. |

## 6. Decisões do PO pendentes

| ID | Pergunta | Proposta |
|---|---|---|
| D-01 | Mostrar o aviso mesmo sem nenhuma ferramenta opcional ligada no build? | **Não.** Sem cookie opcional não há o que consentir; o aviso só aparece com GA4 (ou telemetria com cookies) ligado. |
| D-02 | Ter um terceiro botão "Personalizar" com categorias? | **Não, por enquanto.** Uma única categoria opcional ("Estatísticas"). "Personalizar" entra se surgir outra categoria. |
| D-03 | Application Insights também pede consentimento? | **Não; deixá-lo sem cookies** (`disableCookiesUsage: true`). Ele é técnico, Zero-Knowledge e por interesse legítimo; sem cookie, não precisa de aviso. |
| D-04 | `renewAfterDays` | **365 dias.** |
| D-05 | Onde fica o link de reabrir? | **Rodapé**, coluna de Privacidade/Termos: "Preferências de cookies". E um botão dentro da página `/privacy`, seção 9. |
| D-06 | A escolha é do aparelho ou da conta? | **Do aparelho** (`localStorage`). Logout não apaga. Exclusão de conta não apaga a escolha, só os cookies de estatística. |
| D-07 | Texto do aviso | Proposta pt-BR: "Usamos cookies de estatística (Google Analytics) para entender como o site é usado. Suas respostas do checklist nunca são enviadas. Você aceita?" Botões "Aceitar" e "Recusar"; link "Política de privacidade". |
| D-08 | O aviso aparece no link público `/checklist/shared/:token`? | **Sim**, como em qualquer rota. A página continua com `noindex`. |

## 7. Fora de escopo

- Backend: nenhum endpoint novo. O consentimento não é gravado no servidor (ver D-06).
- Plataforma de gestão de consentimento de terceiros (CMP do Google, OneTrust, Cookiebot).
- Anúncios, remarketing, Google Ads, Google Signals.
- Medir o conteúdo do checklist ou criar perfil de comportamento.

## 8. Riscos

| Risco | Mitigação |
|---|---|
| Vazamento do token do link compartilhado para o Google | Sanitização obrigatória com teste específico (RNF-01). |
| GA4 carregar antes do consentimento por erro de ordem | O único ponto que injeta o script é o `AnalyticsService`, condicionado a `granted`; teste "sem consentimento, nenhum `<script>` do Google". |
| Aviso cobrindo botões no celular | Layout com `safe-area`, altura mínima, teste visual com o agente `ux` (se aprovado) e QA em Android/iPhone/PWA. |
| CSP divergente entre SWA e nginx | Ajustar o `nginx.conf` (6 ocorrências) e documentar; o SWA não define CSP hoje. |
| Números do GA4 menores que o real (recusa, bloqueadores) | Esperado. O Search Console continua sendo a fonte do tráfego vindo da busca. |
| Cookies do GA4 no domínio pai não serem apagados | Utilitário apaga no domínio atual e no pai; teste com `document.cookie` simulado. |
