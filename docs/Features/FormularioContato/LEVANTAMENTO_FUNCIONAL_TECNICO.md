# Formulário de Contato — Levantamento Funcional e Técnico

> **Feature:** Página pública de Contato com envio de e-mail via `AccountEmailDispatchService`, editor rico `@toast-ui/editor` + 5 plugins, componente isolado de categorias com i18n (`pt-BR`, `en-US`, `es-ES`) e proteção anti-bot / anti-flood (> 3 envios em 1 minuto por conteúdo + origem).
> **Status:** Levantamento e Especificação (com protótipo visual em `prototipo-contato.html`)
> **Data:** 26/12/2026
> **Pasta da Feature:** `docs/Features/FormularioContato/`

---

## 1. Visão Geral e Objetivos

O **Kink Consent Manager (KCM)** precisa de uma página dedicada de **Contato** acessível tanto para visitantes anônimos quanto para usuários autenticados, permitindo enviar mensagens estruturadas para a equipe de suporte/operação por e-mail sem depender de serviços externos de formulários ou scripts de rastreamento de terceiros.

### 1.1 Objetivos Principais
- Disponibilizar um formulário nativo, acessível e responsivo em `/contact` (com alias em português `/contato`), integrado ao tema visual do KCM (`light`, `dark`, `sober`) e aos 3 idiomas suportados (`pt-BR`, `en-US`, `es-ES`).
- Isolar a seleção de **Categoria de Suporte** em um componente reutilizável no padrão 4+1 do Angular 22 (`ChangeDetectionStrategy.OnPush`), guiado por um `enum` centralizado com traduções via i18n.
- Permitir que o usuário escreva descrições detalhadas com formatação rica utilizando `@toast-ui/editor` e os 5 plugins solicitados, garantindo compatibilidade com Angular 22, privacidade estrita (zero-tracking) e sanitização rigorosa no backend.
- Reutilizar a infraestrutura de despacho de e-mails existente em `KinkConsentManager.Core` (`AccountEmailDispatchService` → `INotificationDispatchClient` do SmartCoreHub com retry Polly).
- Proteger o endpoint contra bots, spam e ataques de disparo recorrente por meio de:
  1. **Desafio anti-bot (Captcha Proof-of-Work zero-tracking)** assinado pelo próprio backend + honeypot + tempo mínimo de preenchimento;
  2. **Detecção de duplicidade por conteúdo + origem** com **bloqueio automático ao ultrapassar 3 envios em 1 minuto** (janela móvel de 60 segundos);
  3. **Rate limiting global por origem** para mitigar flood com conteúdos variados.

### 1.2 Relação com `features/support/pages/support-feedback-page`
Na análise do código ativo foi identificado que já existe `frontend/src/app/features/support/pages/support-feedback-page` (rota `APP_ROUTE_SEGMENTS.supportFeedback`), que hoje funciona como um embed Tally protegido por senha (`SupportFeedbackGateComponent` + `SupportTallyEmbedComponent`) controlado pela flag `environment.supportFeedback.enabled`.
- A nova página de **Contato** (`/contact` e `/contato`) **não substitui** automaticamente o feedback fechado por senha: ela é um canal público, 100% nativo, zero-tracking e integrado ao `AccountEmailDispatchService`.
- Caso o time decida futuramente unificar ambos os canais, o componente isolado de categoria e o formulário podem ser reaproveitados diretamente.

---

## 2. Estado Atual do Código (Análise Real do Repositório)

Caminhos relativos à raiz `C:\git\kinkconsentmanager`:

| Área | Situação atual | Onde |
|---|---|---|
| Frontend | SPA **Angular 22** (`@angular/core ^22.3.4`, `@angular/material ^22.3.5`, `typescript ~6.0.2`, `jest ^30.5.2`) | `frontend/package.json` |
| Rotas | Rotas centralizadas em `APP_ROUTE_SEGMENTS` e `APP_ROUTE_COMMANDS`, com aliases em PT (`privacidade`, `termos`) | `frontend/src/app/app.routes.ts`; `frontend/src/app/core/routes/` |
| Navegação / Rodapé | Coluna `support` em `SHELL_FOOTER_COLUMNS` com `about`, `help` e `feedback` | `frontend/src/app/layouts/app-footer/` |
| i18n Frontend | `@ngx-translate/core ^18.2.0` + `SchemaTranslatePipe`, arquivos organizados em `assets/i18n/{brand-campaigns,common,loading-mascot,pages,questions}/` para `pt-BR`, `en-US` e `es-ES` (`npm run check:i18n`) | `frontend/src/assets/i18n/` |
| Tema Visual | Tokens CSS `--kcm-*` em `styles.scss` (`light`, `dark`, `sober`), fonte `Nunito`, accent `#dc2626`, CTA verde `#16a34a`, superfícies escuras `#0b0f16` / `#121826` | `frontend/src/styles.scss` |
| Backend API | **.NET 10** com controllers versionados em `Controllers/V1/` (`Accounts`, `Auth`, `Checklists`, `Profiles`, `SharedChecklists`) | `backend/APIs/KinkConsentManager.API/` |
| Envio de E-mail | `AccountEmailDispatchService` (`IAccountEmailDispatchService`) despacha via `INotificationDispatchClient` (SmartCoreHub Notification Dispatch) com retry Polly; nunca loga PII, e-mail ou segredos | `backend/Core/KinkConsentManager.Core/Service/Notifications/AccountEmailDispatchService.cs` |
| Templates de E-mail | Templates HTML do SmartCoreHub com prefixo `kcm_`, paleta `#0a0a0a` + `#e11d48`, ícones inline em base64 e variáveis comuns `{{AppName}}` e `{{Year}}` | `docs/others/tamplateemail/README.md` |
| Cache Multi-Tier | `IResilientMultiTierCacheService` (L1 `IMemoryCache` + L2 Redis TCP/TLS) por perfis nomeados, com hash SHA-256 da chave e proteção Zstd + AES-GCM | `backend/Core/KinkConsentManager.Core/Domain/Interfaces/Services/IResilientMultiTierCacheService.cs` |
| Rate Limiting | `SecurityAndRateLimitingExtensions` + `ApiRateLimitingOptions.cs` com políticas nomeadas (`Auth`: 10 req/60s, `SharedPublic`: 30 req/60s) via SmartCoreHub SDK | `backend/Core/KinkConsentManager.Core/Domain/Options/ApiRateLimitingOptions.cs` |

---

## 3. Fluxos, Rotas e Pontos de Entrada

### 3.1 Rotas
- Rota canônica: `/contact` (`APP_ROUTE_SEGMENTS.contact = 'contact'`)
- Alias em português: `/contato` (seguindo exatamente o padrão já usado em `/privacy` + `/privacidade` e `/terms` + `/termos` em `app.routes.ts`).
- Rota pública (não exige autenticação). Indexável por buscadores (sem `NOINDEX_ROUTE_DATA`).

### 3.2 Pontos de Entrada
1. **Rodapé (`SHELL_FOOTER_COLUMNS`)**: adicionar item `contact` na coluna `support`, logo após `help`, visível para anônimos e autenticados.
2. **Página de Ajuda (`/help`)**: adicionar CTA/link direto "Não encontrou o que procurava? Fale conosco" apontando para `/contact`.
3. **Menu/Header (opcional)**: acessível no menu mobile/secundário de suporte.

### 3.3 Jornadas de Usuário
- **Visitante anônimo**: acessa `/contact`, escolhe uma categoria, preenche assunto, opcionalmente informa um apelido/login e um e-mail para retorno, escreve a descrição no editor, resolve o desafio anti-bot zero-tracking e envia.
- **Usuário autenticado**: acessa `/contact`; o campo **Nome / Perfil / Login (opcional)** pode receber sugestão automática do login/perfil atual (editável ou limpável pelo usuário para manter anonimato se preferir).
- **Falha no envio**: exibe alerta claro em i18n preservando todos os campos digitados e renovando o desafio anti-bot para nova tentativa.
- **Bloqueio anti-flood (> 3 envios em 1 minuto)**: exibe alerta amigável informando o tempo restante (`Retry-After`) e desabilita temporariamente o botão de envio até o término da contagem regressiva.

---

## 4. Categoria de Suporte — Enum com i18n e Componente Isolado

### 4.1 Enum de Categorias no Frontend
Deve existir um `enum` tipado em inglês (conforme regra do projeto: símbolos e código em inglês, textos visíveis somente em i18n) acompanhado de um mapa declarativo que associa cada valor à sua chave de tradução, ícone FontAwesome e ordem de exibição. Para adicionar uma nova categoria no futuro, basta incluir o valor no `enum`, o item no catálogo e as 3 chaves em `pt-BR`, `en-US` e `es-ES`.

```ts
export enum ContactSupportCategory {
  Suggestion = 'suggestion',
  Complaint = 'complaint',
  Help = 'help',
  UsageQuestion = 'usage_question',
  TechnicalBug = 'technical_bug',
  AccountAccess = 'account_access',
  PrivacyLgpd = 'privacy_lgpd',
  SecurityAbuse = 'security_abuse',
  PartnershipPress = 'partnership_press',
  Other = 'other',
}
```

### 4.2 Tabela Completa de Categorias e Traduções (`pt-BR`, `en-US`, `es-ES`)

| Código (`enum`) | Obrigatória / Nova | `pt-BR` | `en-US` | `es-ES` | Descrição curta (`pt-BR`) |
|---|---|---|---|---|---|
| `suggestion` | Solicitada | Sugestão | Suggestion | Sugerencia | Ideias de melhorias, novos recursos ou ajustes na plataforma |
| `complaint` | Solicitada | Reclamação | Complaint | Queja / Reclamo | Insatisfação com funcionamento, experiência ou atendimento |
| `help` | Solicitada | Ajuda | Help | Ayuda | Suporte geral para resolver alguma dificuldade no KCM |
| `usage_question` | Nova (KCM) | Dúvida sobre Uso | Usage Question | Duda sobre el Uso | Perguntas sobre checklists, compartilhamento ou recursos |
| `technical_bug` | Nova (KCM) | Erro / Bug Técnico | Technical Bug | Error / Bug Técnico | Relato de falhas, travamentos ou comportamento inesperado |
| `account_access` | Nova (KCM) | Conta e Acesso | Account & Access | Cuenta y Acceso | Login, ativação de conta, recuperação de senha ou 2FA |
| `privacy_lgpd` | Nova (KCM) | Privacidade / LGPD / Exclusão | Privacy / Data Deletion | Privacidad / Eliminación de Datos | Direitos de titular, criptografia E2EE ou exclusão de dados |
| `security_abuse` | Nova (KCM) | Segurança / Denúncia de Abuso | Security / Abuse Report | Seguridad / Denuncia de Abuso | Vulnerabilidades de segurança ou uso indevido da plataforma |
| `partnership_press` | Nova (KCM) | Parceria / Imprensa | Partnership / Press | Alianzas / Prensa | Comunidades, educadores, eventos ou contato de mídia |
| `other` | Nova (KCM) | Outro | Other | Otro | Assuntos que não se encaixam nas categorias anteriores |

### 4.3 Componente Isolado (`ContactCategorySelectComponent`)
Para garantir isolamento real e reutilização em outras telas (ex.: futuros modais de suporte rápido ou painel), o seletor deve ser criado como componente standalone no **padrão 4+1** do KCM:
- Pasta: `frontend/src/app/shared/components/contact-category-select/`
  - `contact-category-select.component.ts` (`ChangeDetectionStrategy.OnPush`, sem template inline)
  - `contact-category-select.component.html`
  - `contact-category-select.component.scss`
  - `contact-category-select.component.spec.ts` (Jest com `fixture.componentRef.setInput(...)`)
  - `index.ts` (barrel exportando componente, `ContactSupportCategory` e catálogo)
- **Interface de Entrada/Saída (Signals Angular 22)**:
  - `selectedCategory = input<ContactSupportCategory | null>(null)`
  - `disabled = input<boolean>(false)`
  - `required = input<boolean>(true)`
  - `layout = input<'grid' | 'select'>('grid')` (grade de cards acessíveis no desktop/mobile ou `<select>` compacto para espaços reduzidos)
  - `excludedCategories = input<readonly ContactSupportCategory[]>([])`
  - `categoryChange = output<ContactSupportCategory>()`
- **Acessibilidade (WCAG AA)**: `role="radiogroup"` com `role="radio"`, `aria-checked`, navegação por setas do teclado (`ArrowLeft`/`ArrowRight`/`ArrowUp`/`ArrowDown`), foco visível com contraste ≥ 4,5:1 e `aria-label` via i18n.
- **Paridade de Idiomas**: todas as chaves registradas em `frontend/src/assets/i18n/pages/contact/{pt-BR,en-US,es-ES}.json` (ou conforme estrutura do script `scripts/check-i18n-keys.mjs`), validadas por `npm.cmd run check:i18n`.

---

## 5. Campos do Formulário e Editor Rico (`@toast-ui/editor` + 5 Plugins)

### 5.1 Especificação dos Campos

| Campo | Obrigatório | Tipo / Regras | Observações de UX e LGPD |
|---|---|---|---|
| **Categoria** | Sim | `ContactSupportCategory` (validado contra enum no backend) | Componente isolado `ContactCategorySelectComponent` |
| **Assunto** | Sim | `string` (5 a 150 caracteres, `trim`) | Contador de caracteres visível; rejeita string só com espaços |
| **Nome / Perfil / Login** | Não | `string?` (até 120 caracteres) | Opcional. Se autenticado, pode sugerir o login/perfil atual, permitindo apagar para envio anônimo |
| **E-mail para Retorno** *(recomendado opcional)* | Não | `email?` (até 254 caracteres, formato válido se preenchido) | Permite que o suporte responda ao usuário se ele desejar retorno; nunca persistido em banco de dados |
| **Descrição** | Sim | Markdown / HTML rico via `@toast-ui/editor` (20 a 10.000 caracteres em Markdown) | Editor encapsulado em componente isolado; sanitização estrita no backend |
| **Desafio Anti-Bot** | Sim | Token PoW assinado + solução (`challengeToken`, `nonce`) | Widget zero-tracking self-hosted |
| **Honeypot (`website`)** | Invisível | Campo oculto (`aria-hidden="true"`, `tabindex="-1"`) | Deve chegar sempre vazio; se preenchido, identifica bot |

### 5.2 Análise Real de Compatibilidade do `@toast-ui/editor` com o KCM (Angular 22 + TS 6.0.2)

O usuário solicitou o uso de `@toast-ui/editor` com os 5 plugins:
- `@toast-ui/editor` (`^3.2.2`)
- `@toast-ui/editor-plugin-chart` (`^3.0.2`)
- `@toast-ui/editor-plugin-code-syntax-highlight` (`^3.1.0`)
- `@toast-ui/editor-plugin-color-syntax` (`^3.1.0`)
- `@toast-ui/editor-plugin-table-merged-cell` (`^3.1.0`)
- `@toast-ui/editor-plugin-uml` (`^3.0.1`)

#### Veredito Técnico de Compatibilidade
1. **Framework Angular 22 (sem wrapper React/Angular de terceiros)**:
   - O KCM é **Angular 22**, não React. Portanto **não** se utiliza `@toast-ui/react-editor` nem wrappers antigos abandonados para Angular.
   - A forma mais segura, estável e compatível é usar diretamente o núcleo framework-agnostic `@toast-ui/editor` encapsulado em um componente isolado Angular 22 (`ToastUiEditorComponent` no padrão 4+1, `OnPush`), montando a instância em um `viewChild<ElementRef<HTMLDivElement>>('editorHost')` com `afterNextRender(...)` e destruindo corretamente no `DestroyRef.onDestroy(() => editor?.destroy())`.
2. **Lazy Loading e Tamanho de Bundle**:
   - O `@toast-ui/editor` somado aos 5 plugins (`prosemirror`, `prismjs`, `@toast-ui/chart`, `tui-color-picker`) adiciona ~450–650 KB minificados (antes de gzip).
   - Como a rota `/contact` já é carregada com `loadChildren` (lazy-loaded) em `app.routes.ts`, o editor **não impacta o bundle inicial** da landing page nem do checklist. Ainda assim, recomenda-se importar o editor dinamicamente (`await import('@toast-ui/editor')`) dentro do componente para manter o chunk principal da rota enxuto.
3. **Peer Dependencies, CSS e Build (`@angular/build` + TypeScript ~6.0.2)**:
   - Alguns pacotes v3 do ecossistema Toast UI (`@toast-ui/chart`, `tui-color-picker`, `prismjs`) publicam módulos CommonJS e declarações `.d.ts` escritas para TypeScript 4/5.
   - **Ações necessárias na implementação**:
     - Declarar os pacotes CommonJS em `allowedCommonJsDependencies` no `angular.json` para evitar warnings de build.
     - Importar os CSS necessários apenas no escopo do editor/rota (`@toast-ui/editor/dist/toastui-editor.css`, `@toast-ui/editor/dist/theme/toastui-editor-dark.css`, `tui-color-picker/dist/tui-color-picker.css`, `@toast-ui/editor-plugin-color-syntax/dist/toastui-editor-plugin-color-syntax.css`, `prismjs/themes/prism.css`, `@toast-ui/editor-plugin-code-syntax-highlight/dist/toastui-editor-plugin-code-syntax-highlight.css`, `@toast-ui/chart/dist/toastui-chart.css`, `@toast-ui/editor-plugin-table-merged-cell/dist/toastui-editor-plugin-table-merged-cell.css`).
     - Criar arquivo de ambient types `frontend/src/types/toast-ui-editor.d.ts` caso algum plugin apresente incompatibilidade de tipagem estrita sob TypeScript `~6.0.2`.
     - Em testes unitários Jest (`jsdom`), criar mock leve para `@toast-ui/editor` (pois `ProseMirror` depende de APIs de layout/range não implementadas integralmente no `jsdom`).
4. **ALERTA CRÍTICO DE PRIVACIDADE — Plugin `@toast-ui/editor-plugin-uml`**:
   - Por padrão, `@toast-ui/editor-plugin-uml` envia o texto do diagrama para o servidor público externo `http://www.plantuml.com/plantuml/png/` para renderizar a imagem.
   - **Isso viola a política de privacidade estrita (zero-tracking / sem envio de conteúdo do usuário a terceiros) do KCM!**
   - **Solução obrigatória**: configurar `umlOptions = { rendererURL: '/api/v1/contact/uml-disabled' }` ou usar um servidor PlantUML **100% self-hosted** em container interno se diagramas renderizados forem realmente necessários; caso contrário, manter o plugin registrado apenas com renderização local/texto (sem requisições externas) e bloquear `www.plantuml.com` na CSP (`Content-Security-Policy`).
5. **Sincronização de Tema Escuro**:
   - Sincronizar a classe `.toastui-editor-dark` dinamicamente com o tema ativo do KCM (`dark` / `dark-mono`), sobrescrevendo superfícies e bordas com as variáveis `--kcm-surface-card`, `--kcm-surface-elevated`, `--kcm-border-color`, `--kcm-text-primary` e `--kcm-accent-primary`.
6. **Configuração Recomendada de Toolbar e Segurança de Conteúdo**:
   - **Desabilitar upload/paste de imagem base64 gigante** (`hooks: { addImageBlobHook: () => false }`) para evitar payloads de vários megabytes no e-mail e abuso de memória.
   - Toolbar recomendada: `heading`, `bold`, `italic`, `strike` | `hr`, `quote` | `ul`, `ol`, `task` | `table` (com `tableMergedCell`), `link` | `code`, `codeblock` (com `codeSyntaxHighlight`) | `colorSyntax`, `chart`, `uml`.
   - **Envio preferencial em Markdown (`editor.getMarkdown()`)**: o frontend envia o Markdown puro (limite de 10.000 chars) para a API; o backend converte Markdown → HTML usando `Markdig` com `.DisableHtml()` (bloqueando qualquer HTML bruto digitado) e passa o resultado por uma allowlist estrita de sanitização (`Ganss.Xss.HtmlSanitizer`) antes de compor o e-mail.
   - Bloquear explicitamente `<script>`, `<iframe>`, `<object>`, `<embed>`, `<form>`, atributos `on*`, URLs `javascript:`/`data:` e imagens remotas (`<img>` de domínios externos, evitando tracking pixels no cliente de e-mail da equipe de suporte).

---

## 6. Envio de E-mail via `AccountEmailDispatchService` (`KinkConsentManager.Core`)

### 6.1 Reutilização do Processo Existente
Atualmente, `AccountEmailDispatchService` (`backend/Core/KinkConsentManager.Core/Service/Notifications/AccountEmailDispatchService.cs`) já encapsula:
- O cliente `INotificationDispatchClient` (SmartCoreHub Notification Dispatch, com fallback automático para `NullNotificationDispatchClient` quando não configurado localmente);
- A política de resiliência Polly (`AsyncRetryPolicy` via `IResiliencePolicyConfig`, padrão 3 retries com 5s para cold start do App Service);
- O método interno `DispatchAsync(templateKey, purpose, email, variables, cultureCode, cancellationToken)`;
- A disciplina de segurança: **nunca** logar e-mail destinatário, corpo da mensagem, variáveis ou ApiKey.

### 6.2 Extensão Proposta em `KinkConsentManager.Core`
1. **Nova classe de opções `ContactSupportOptions`** (`Domain/Options/ContactSupportOptions.cs`, seção `ContactSupport` do `appsettings.json` / variáveis de ambiente do Container App):
   - `RecipientEmail` (`string`, obrigatório via env var `ContactSupport__RecipientEmail` — **nunca** hardcoded no código);
   - `TemplateKey` (`string`, default: `"kcm_ContactSupportMessage"`);
   - `MaxSubjectLength` (`int`, default: `150`);
   - `MaxDescriptionLength` (`int`, default: `10000`);
   - `MinSubmitElapsedSeconds` (`int`, default: `3`);
   - `DuplicateWindowSeconds` (`int`, default: `60`);
   - `MaxDuplicateSubmissionsPerWindow` (`int`, default: `3`);
   - `ChallengeDifficulty` (`int`, default: `18` bits leading zero — ~150–400ms no navegador);
   - `ChallengeTtlSeconds` (`int`, default: `300`).
2. **Novo método em `IAccountEmailDispatchService` e `AccountEmailDispatchService`**:
   ```csharp
   Task<AccountEmailDispatchResult> SendContactSupportMessageAsync(
       ContactEmailPayload payload,
       string? cultureCode,
       CancellationToken cancellationToken = default);
   ```
   - Valida se `_contactOptions.RecipientEmail` está configurado (se não estiver, registra aviso sem segredos e retorna `AccountEmailDispatchResult(false)`).
   - Monta o dicionário `variables` e invoca o mesmo `DispatchAsync(_contactOptions.TemplateKey, "contact-support", _contactOptions.RecipientEmail, variables, cultureCode, cancellationToken)`.
   - Registrado em `AccountNotificationExtensions.AddAccountNotifications(...)` com `services.Configure<ContactSupportOptions>(...)`.

### 6.3 Novo Template de E-mail (`docs/others/tamplateemail/kcm_ContactSupportMessage/`)
Seguindo exatamente a convenção de `docs/others/tamplateemail/README.md`:
- **TemplateKey**: `kcm_ContactSupportMessage`
- **Arquivos iniciais (nos 3 idiomas oficiais do KCM)**:
  - `kcm_ContactSupportMessage.pt-BR.html`
  - `kcm_ContactSupportMessage.en-US.html`
  - `kcm_ContactSupportMessage.es-ES.html`
- **Identidade visual**: paleta `#0a0a0a` + `#e11d48` / `#9f1239`, texto do corpo `#111111`, ícones em base64 inline.
- **Variáveis enviadas no despacho**:
  - `AppName` (`"Kink Consent Manager"`)
  - `Year` (ano UTC atual)
  - `CategoryCode` e `CategoryLabel` (traduzido conforme cultura)
  - `Subject` (HTML-encoded)
  - `SenderIdentity` (Nome/Perfil/Login informado ou fallback localizado `"Anônimo"` / `"Anonymous"` / `"Anónimo"`, HTML-encoded)
  - `ReplyEmail` (e-mail de retorno opcional ou `"Não informado"`)
  - `MessageHtml` (HTML gerado a partir do Markdown e sanitizado com allowlist estrita)
  - `SubmittedAtUtc` (ISO-8601 UTC)
  - `OriginFingerprintShort` (primeiros 12 chars do hash HMAC da origem — para correlação de abuso sem expor IP em claro)
  - `CultureCode` (`pt-BR`, `en-US` ou `es-ES`)

### 6.4 Comportamento em Caso de Falha no Envio
- Se `SendContactSupportMessageAsync` retornar `Success == false` (SmartCoreHub indisponível após retries Polly ou falha de configuração):
  - A API retorna **HTTP `503 Service Unavailable`** com código `CONTACT_EMAIL_DISPATCH_FAILED` e mensagem amigável localizada.
  - A entrada no contador de duplicidade **não** deve penalizar o usuário caso o despacho real nem tenha sido concluído (ou só incrementa o contador após validação bem-sucedida, evitando falso bloqueio em queda temporária; para ataques que tentam forçar 503 em loop, o rate limiter global da camada 3 já barra o IP).
  - O frontend mantém os campos preenchidos e solicita apenas um novo desafio anti-bot.

---

## 7. Proteção contra Ataques, Spam e Envio Recorrente

A proteção é estruturada em **3 camadas independentes de defesa em profundidade**, 100% compatíveis com a política de privacidade zero-tracking do KCM.

### 7.1 Camada 1 — Desafio Anti-Bot Zero-Tracking (Captcha Self-Hosted PoW)

#### Comparação de Alternativas
| Solução | Zero-Tracking / Sem 3rd-party? | Custo | UX | Aderência ao KCM |
|---|---|---|---|---|
| **PoW SHA-256 Self-Hosted (estilo ALTCHA)** | **Sim (100% próprio, zero cookies, zero scripts externos)** | Gratuito | 1 clique (resolve em ~200ms no navegador via Web Crypto) | **Recomendada** |
| Cloudflare Turnstile | Não (envia telemetria e script de `challenges.cloudflare.com`) | Gratuito c/ limites | Automático | Baixa (viola zero-tracking) |
| hCaptcha | Não (script externo + cookies/fingerprinting) | Freemium | Desafios visuais chatos | Baixa |
| Google reCAPTCHA | Não (coleta intensa de dados Google) | Freemium | Intrusivo | **Incompatível** com política do KCM |

#### Fluxo Técnico do Desafio Proof-of-Work (Zero-Tracking)
1. **Emissão (`GET /api/v1/contact/challenge`)**:
   - Backend gera `salt` aleatório (16 bytes hex), `issuedAtUtc`, `expiresAtUtc` (+5 min), `difficulty` (ex.: `18` bits ou faixa de número secreto estilo ALTCHA, `maxNumber = 200_000`) e `challengeHash = SHA256(salt + secretNumber)`.
   - Backend assina o payload com `HMAC-SHA256(serverPepper, payload)` gerando `signature`.
   - Retorna `{ algorithm: 'SHA-256', challenge, salt, maxNumber, issuedAtUtc, expiresAtUtc, signature }`.
2. **Resolução no Frontend (Web Worker / `crypto.subtle`)**:
   - Quando o usuário clica em "Verificar que sou humano", o navegador executa o cálculo SHA-256 em segundo plano (Web Worker para não travar a UI) encontrando `number` tal que `SHA256(salt + number) == challenge` (~150–400ms em dispositivos comuns, mas caro para botnets disparando milhares de requisições/segundo).
3. **Validação no Backend (`POST /api/v1/contact`)**:
   - Verifica assinatura HMAC-SHA256 (garante que o desafio foi emitido pelo backend e não adulterado).
   - Verifica expiração (`now <= expiresAtUtc`).
   - **Tempo mínimo humano**: verifica `now - issuedAtUtc >= MinSubmitElapsedSeconds` (padrão 3s). Submissões instantâneas são rejeitadas (`400 CONTACT_CHALLENGE_TOO_FAST`).
   - **Honeypot**: se o campo oculto `website` vier preenchido, rejeita (`400 CONTACT_BOT_DETECTED`) sem chamar o serviço de e-mail.
   - Verifica `SHA256(salt + submittedNumber) == challenge`.
   - **Uso único (Anti-Replay)**: grava o hash do `challenge` no `IResilientMultiTierCacheService` (perfil `ContactAntiAbuse`, TTL restante do desafio). Se o mesmo desafio já foi consumido, rejeita (`400 CONTACT_CHALLENGE_ALREADY_USED`).

### 7.2 Camada 2 — Detecção de Conteúdo Duplicado + Mesma Origem (> 3 Envios em 1 Minuto)

Esta camada implementa exatamente a regra de negócio solicitada: **identificar se o mesmo conteúdo e a mesma origem foram enviados e, se ultrapassar 3 envios em 1 minuto, bloquear o envio**.

#### 7.2.1 Extração Confiável e Privada da Origem
1. **IP Real do Cliente (Azure Container Apps / Reverse Proxy)**:
   - Garantir `UseForwardedHeaders(...)` configurado no `Program.cs` (aceitando `ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto` dos proxies confiáveis do Azure Container Apps) para que `HttpContext.Connection.RemoteIpAddress` reflita o IP real do visitante e não o IP interno do load balancer.
   - Normalizar IPv4/IPv6 (`MapToIPv4()` quando IPv4-mapped IPv6). Nunca armazenar IP em claro.
2. **Fingerprint de Origem (`OriginFingerprint`)**:
   - Combinar sinais de origem normalizados: `ipNormalized`, header `Origin` (ou `Referer` host se ausente) e `UserId` (se autenticado; caso contrário `"anon"`).
   - Calcular `OriginFingerprint = HMAC-SHA256(KcmPepper, $"{ipNormalized}|{originHost}|{userIdOrAnon}")` em hex minúsculo.
   - *Observação*: o `User-Agent` pode ser usado como sinal auxiliar de telemetria, mas **não** deve isolar a chave de bloqueio sozinho, para impedir que um atacante burle o limite apenas alternando o `User-Agent` a cada requisição.

#### 7.2.2 Normalização e Hash do Conteúdo (`ContentHash`)
Para impedir bypass trivial com espaços extras ou maiúsculas/minúsculas:
1. Normalizar cada campo textual (`subject`, `description`):
   - `Trim()`, converter para minúsculas (`ToLowerInvariant()`), normalizar quebras de linha (`\r\n` → `\n`) e colapsar múltiplos espaços consecutivos em um único espaço (`Regex.Replace(..., @"\s+", " ")`).
2. Compor payload canônico: `canonicalContent = $"{category}|{normalizedSubject}|{normalizedDescription}"`.
3. Calcular `ContentHash = SHA256(canonicalContent)` em hex minúsculo.

#### 7.2.3 Algoritmo de Janela Móvel (60 Segundos) — Regra `> 3 Envios em 1 Minuto`
- **Chave no Cache Multi-Tier** (`IResilientMultiTierCacheService`, novo perfil `ContactAntiAbuse` com L1 `IMemoryCache` + L2 Redis TCP/TLS, TTL = 60s):
  - `rawKeyPart = $"contact:dedup:{OriginFingerprint}:{ContentHash}"` (o próprio serviço já aplica SHA-256 + proteção Zstd/AES-GCM no L2).
- **Estrutura armazenada**: `ContactSubmissionWindowEntry { List<long> TimestampsUnixMs }`.
- **Fluxo a cada tentativa válida**:
  1. Ler entrada atual do cache para `(OriginFingerprint, ContentHash)`.
  2. Filtrar apenas timestamps dentro da janela móvel de 60 segundos: `cutoff = nowUnixMs - 60_000`.
  3. Verificar contagem: **se `validTimestamps.Count >= 3`** (ou seja, esta tentativa seria o **4º envio ou superior** dentro de 1 minuto):
     - Calcular `retryAfterSeconds = Math.Ceiling((validTimestamps.Min() + 60_000 - nowUnixMs) / 1000.0)` (mínimo `1`, máximo `60`).
     - **BLOQUEAR o envio** (não invocar `AccountEmailDispatchService`).
     - Registrar log estruturado de segurança sem PII (`Event=ContactDuplicateFloodBlocked`, `OriginHashShort`, `ContentHashShort`, `CountInWindow`, `RetryAfterSeconds`).
     - Retornar **HTTP `429 Too Many Requests`** com header `Retry-After: <retryAfterSeconds>` e corpo padronizado (`CONTACT_DUPLICATE_FLOOD_BLOCKED`).
  4. Se `validTimestamps.Count < 3` (envios 1, 2 ou 3):
     - Despachar o e-mail via `AccountEmailDispatchService.SendContactSupportMessageAsync(...)`.
     - Adicionar `nowUnixMs` em `validTimestamps` e gravar no cache com TTL de 60s.
     - Retornar **HTTP `202 Accepted`** (ou `200 OK`) com `{ accepted: true, remainingInWindow: 3 - validTimestamps.Count }`.
- **Atenção à concorrência em múltiplas réplicas**: no L2 Redis, para evitar *race condition* de requisições paralelas simultâneas disparadas no mesmo milissegundo por um script atacante, recomenda-se usar operação atômica (`INCR` + `EXPIRE 60` ou Lua script de sliding window quando Redis estiver ativo, com fallback para `ConcurrentDictionary` + lock por chave no L1 em modo single-instance).

### 7.3 Camada 3 — Rate Limiting Global por Origem (Conteúdos Diferentes)
Se um atacante variar uma letra na mensagem a cada envio para gerar hashes de conteúdo diferentes, a Camada 3 o bloqueia:
- Adicionar duas políticas em `ApiRateLimitingOptions.cs` (`ApiRateLimitPolicies`):
  - `ContactSubmit = "contact-submit"`: **5 requisições / 60 segundos por IP** (e opcionalmente janela secundária de 20 req / hora).
  - `ContactChallenge = "contact-challenge"`: **30 requisições / 60 segundos por IP**.
- Aplicadas via `[EnableRateLimiting(ApiRateLimitPolicies.ContactSubmit)]` e `[EnableRateLimiting(ApiRateLimitPolicies.ContactChallenge)]` no novo `ContactController`.

---

## 8. Contratos de API (V1)

Controller proposto: `backend/APIs/KinkConsentManager.API/Controllers/V1/ContactController.cs` (`[Route("api/v1/contact")]`, `[AllowAnonymous]`).

### 8.1 `GET /api/v1/contact/challenge`
- **Rate Limit**: `contact-challenge` (30 req/60s por IP).
- **Response `200 OK`**:
```json
{
  "algorithm": "SHA-256",
  "challenge": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  "salt": "a4c91f20e87b33d190441c82b7e50a19",
  "maxNumber": 200000,
  "issuedAtUtc": "2026-12-26T16:40:00Z",
  "expiresAtUtc": "2026-12-26T16:45:00Z",
  "signature": "hmac-sha256-hex..."
}
```

### 8.2 `POST /api/v1/contact`
- **Rate Limit**: `contact-submit` (5 req/60s por IP).
- **Headers**: `Accept-Language: pt-BR | en-US | es-ES`, opcional `Authorization: Bearer <jwt>` (para identificar `UserId` quando logado).
- **Request Body**:
```json
{
  "category": "suggestion",
  "subject": "Sugestão de atalho no checklist",
  "senderIdentity": "leone_cr",
  "replyEmail": "opcional@exemplo.com",
  "descriptionMarkdown": "## Ideia\nSeria ótimo ter confirmação nos botões Limpar...",
  "website": "",
  "challenge": {
    "algorithm": "SHA-256",
    "challenge": "9f86d081...",
    "salt": "a4c91f20...",
    "number": 48291,
    "issuedAtUtc": "2026-12-26T16:40:00Z",
    "expiresAtUtc": "2026-12-26T16:45:00Z",
    "signature": "hmac-sha256-hex..."
  }
}
```

- **Respostas**:
  - **`202 Accepted`**: mensagem validada e enfileirada no `AccountEmailDispatchService`.
    ```json
    { "accepted": true, "message": "Sua mensagem foi enviada com sucesso." }
    ```
  - **`400 Bad Request`**: falha de validação de campos, categoria inválida, desafio inválido/expirado/já usado/rápido demais ou honeypot preenchido.
  - **`429 Too Many Requests`** (Header `Retry-After: 47`): bloqueio por duplicidade (> 3 envios em 1 minuto com mesmo conteúdo e mesma origem) ou rate limit global.
    ```json
    {
      "code": "CONTACT_DUPLICATE_FLOOD_BLOCKED",
      "retryAfterSeconds": 47,
      "message": "Limite de envios repetidos atingido. Aguarde 47 segundos antes de tentar novamente."
    }
    ```
  - **`503 Service Unavailable`**: falha temporária no despacho de e-mail via SmartCoreHub (`CONTACT_EMAIL_DISPATCH_FAILED`).

---

## 9. Arquitetura de Arquivos a Criar / Alterar

### 9.1 Frontend (`frontend/src/app/`)
- **Criar**:
  - `shared/components/contact-category-select/` (4+1: `.ts`, `.html`, `.scss`, `.spec.ts`, `index.ts` + `contact-support-category.enum.ts`)
  - `shared/components/toast-ui-editor/` (4+1 encapsulando `@toast-ui/editor` + 5 plugins com lazy import, sync de tema e mock Jest)
  - `shared/components/pow-challenge/` (4+1 do widget anti-bot PoW zero-tracking + Web Worker)
  - `features/contact/pages/contact-page/` (4+1 + `contact-page.routes.ts`)
  - `features/contact/services/contact-api.service.ts` (+ `.spec.ts`)
  - `types/toast-ui-editor.d.ts` (se necessário para TypeScript 6.0.2)
- **Alterar**:
  - `core/routes/` (`APP_ROUTE_SEGMENTS.contact`, `APP_ROUTE_COMMANDS.contact`, `APP_ROUTE_TITLES.contact`)
  - `app.routes.ts` (registrar `/contact` e alias `/contato`)
  - `layouts/app-footer/` (adicionar link `contact` na coluna `support`)
  - `assets/i18n/` (adicionar chaves em `pt-BR`, `en-US` e `es-ES` e validar com `npm.cmd run check:i18n`)
  - `package.json` e `angular.json` (dependências do Toast UI + CSS + `allowedCommonJsDependencies`)

### 9.2 Backend (`backend/`)
- **Criar**:
  - `Core/KinkConsentManager.Core/Domain/Options/ContactSupportOptions.cs`
  - `Core/KinkConsentManager.Core/Domain/Enums/ContactSupportCategory.cs`
  - `Core/KinkConsentManager.Core/Domain/DTOs/Contact/` (`ContactChallengeDto.cs`, `ContactSubmissionRequestDto.cs`, `ContactSubmissionResultDto.cs`, `ContactEmailPayload.cs`)
  - `Core/KinkConsentManager.Core/Domain/Interfaces/Services/IContactSupportService.cs`
  - `Core/KinkConsentManager.Core/Domain/Interfaces/Services/IContactChallengeService.cs`
  - `Core/KinkConsentManager.Core/Domain/Interfaces/Services/IContactAntiAbuseService.cs`
  - `Core/KinkConsentManager.Core/Service/Services/ContactSupportService.cs`
  - `Core/KinkConsentManager.Core/Service/Security/ContactChallengeService.cs`
  - `Core/KinkConsentManager.Core/Service/Security/ContactAntiAbuseService.cs`
  - `Core/KinkConsentManager.Core/Service/Security/ContactMarkdownSanitizer.cs`
  - `APIs/KinkConsentManager.API/Controllers/V1/ContactController.cs`
  - `docs/others/tamplateemail/kcm_ContactSupportMessage/` (HTMLs em `pt-BR`, `en-US`, `es-ES`)
- **Alterar**:
  - `Core/KinkConsentManager.Core/Domain/Interfaces/Services/IAccountEmailDispatchService.cs` (adicionar `SendContactSupportMessageAsync`)
  - `Core/KinkConsentManager.Core/Service/Notifications/AccountEmailDispatchService.cs` (implementar `SendContactSupportMessageAsync`)
  - `Core/KinkConsentManager.Core/Service/API/DI/AccountNotificationExtensions.cs` (registrar `ContactSupportOptions` e serviços de contato)
  - `Core/KinkConsentManager.Core/Domain/Options/ApiRateLimitingOptions.cs` (adicionar políticas `ContactSubmit` e `ContactChallenge`)
  - `Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/` (mensagens de erro e sucesso em `pt-BR`, `en-US`, `es-ES`)

---

## 10. Checklist de Segurança, Privacidade e Plano de Testes

### 10.1 Checklist de Segurança & LGPD
- [ ] Zero scripts de terceiros (sem reCAPTCHA, sem Turnstile, sem Google Analytics, sem envio de diagramas ao `plantuml.com`).
- [ ] `ContactSupport:RecipientEmail` lido exclusivamente de configuração/variável de ambiente (nunca hardcoded).
- [ ] IP real extraído com `ForwardedHeaders` confiáveis e sempre transformado em `HMAC-SHA256(pepper, ip)` — nunca persistido ou logado em claro.
- [ ] Conteúdo da mensagem e e-mail de retorno **nunca** registrados em logs (`IAppLogger`).
- [ ] Markdown convertido com HTML bruto desabilitado e sanitizado por allowlist estrita antes do envio de e-mail (proteção contra XSS, HTML injection e tracking pixels).
- [ ] Upload de imagem base64 bloqueado no editor e limite de corpo HTTP (`[RequestSizeLimit]`) aplicado no endpoint.
- [ ] Desafio PoW validado com assinatura HMAC, expiração, tempo mínimo humano, honeypot e uso único (anti-replay).
- [ ] Bloqueio determinístico no 4º envio dentro de 60 segundos para mesma origem + mesmo conteúdo (`429 Too Many Requests` + `Retry-After`).

### 10.2 Plano de Testes (Sem Envio de E-mail Real)
- **Importante**: todos os testes automatizados devem mockar `INotificationDispatchClient` / `IAccountEmailDispatchService` (ou usar `NullNotificationDispatchClient`). **Nunca** disparar e-mails reais em testes unitários ou de integração.
- **Backend (NUnit em `KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests`, padrão AAA)**:
  - `ContactAntiAbuseServiceTests`: permitir envios 1, 2 e 3 dentro de 60s; bloquear o 4º envio com `429` e `Retry-After > 0`; permitir novamente após expirar a janela de 60s; normalizar espaços/caixa antes de gerar `ContentHash`; isolar origens diferentes.
  - `ContactChallengeServiceTests`: aceitar PoW válido; rejeitar assinatura inválida, expirado, tempo < 3s, reutilizado (replay) e honeypot preenchido.
  - `ContactMarkdownSanitizerTests`: remover `<script>`, `<iframe>`, `onerror=...`, `javascript:` e `<img>` externos preservando formatação segura (títulos, listas, tabelas, blocos de código).
  - `AccountEmailDispatchServiceTests`: verificar `SendContactSupportMessageAsync` com mock de `INotificationDispatchClient` (templateKey, cultura, variáveis e comportamento quando `RecipientEmail` está ausente).
- **Frontend (Jest, padrão AAA, `fixture.componentRef.setInput(...)`)**:
  - `ContactCategorySelectComponent`: renderização das 10 categorias, seleção por clique e teclado, emissão de `categoryChange`, tradução via i18n.
  - `ContactPageComponent`: validação de campos obrigatórios, integração com mock do editor Toast UI, fluxo de desafio PoW, tratamento de resposta `202`, `429` (exibição do contador `Retry-After`) e `503` (preservação do formulário).
  - `npm.cmd run check:i18n`: garantir 100% de paridade de chaves em `pt-BR`, `en-US` e `es-ES`.

---

## 11. Protótipo Visual

O protótipo navegável e interativo da tela de Contato está disponível em:
- `docs/Features/FormularioContato/prototipo-contato.html`

Recursos demonstrados no protótipo:
- Identidade visual real do KCM (tema escuro `#0b0f16` / `#121826`, accent `#dc2626`, CTA verde `#16a34a`, fonte `Nunito`, header e footer do aplicativo);
- Seletor de idioma funcional ao vivo (`pt-BR`, `en-US`, `es-ES`);
- Componente isolado de seleção das 10 categorias de suporte;
- Editor visual fiel ao `@toast-ui/editor` com abas Markdown/WYSIWYG e barra dos 5 plugins (`chart`, `code-syntax-highlight`, `color-syntax`, `table-merged-cell`, `uml`);
- Widget interativo do desafio anti-bot Proof-of-Work zero-tracking;
- Simulação funcional da regra de bloqueio (> 3 envios em 1 minuto com o mesmo conteúdo e origem retornando `429 Too Many Requests` + `Retry-After`).
