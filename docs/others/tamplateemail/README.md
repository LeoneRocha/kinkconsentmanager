# Templates de e-mail / SMS — Kink Consent Manager

HTML e textos prontos para colar no cadastro de templates do SmartCoreHub (aplicação **KinkConsentManager**).

Paleta: **preto** (`#0a0a0a`) + **vermelho** (`#e11d48` / `#9f1239`), texto do corpo em **preto** (`#111111`).  
Ícones: embutidos em **base64** nos HTMLs (`data:image/png;base64,...`) — sem pasta `assets/` e sem URL externa.

**TemplateKey:** sempre com prefixo da aplicação `kcm_` (ex.: `kcm_UserRegisteredWelcome`).

**Culturas:** `pt-BR`, `pt-PT`, `en-US`, `es-ES`, `zh-CN`, `ja-JP`, `de-DE`, `fr-FR`, `ru-RU`, `it-IT`. Cada pasta repete os mesmos oito HTML (`00`, `01`, `02`, `03`, `04`, `05`, `09`, `10`). As variáveis não mudam; só o texto visível e o fallback de `default`. A faixa do cabeçalho é traduzida por cultura (pt-BR: *Discreto · Consensual · Sem tabus*; en-US: *Discreet · Consensual · No taboos*).

**Comum a todos os e-mails:** `{{Year}}` e `{{AppName}}` no rodapé (`© {{Year}} {{AppName}}`). Envie `Year` no despacho (ex.: ano UTC atual).

---

## E-mail (pt-BR) — variáveis por template

| Arquivo | TemplateKey | Variáveis |
|---|---|---|
| `00-BaseGenerico.pt-BR.html` | *(base genérica)* | `AppName`, `Year`, `UserName`, `EmailTitle`, `EmailLead`, `EmailBodyHtml`, `CtaLabel`, `CtaUrl`, `ExpiryMinutes` (opcional) |
| `01-UserRegisteredWelcome.pt-BR.html` | `kcm_UserRegisteredWelcome` | `AppName`, `Year`, `UserName`, `ActivationUrl`, `ExpiryLabel`, `ExpiryMinutes` |
| `02-PasswordResetRequest.pt-BR.html` | `kcm_PasswordResetRequest` | `AppName`, `Year`, `UserName`, `ResetUrl`, `ExpiryMinutes` |
| `03-PasswordChangedConfirmation.pt-BR.html` | `kcm_PasswordChangedConfirmation` | `AppName`, `Year`, `UserName`, `ChangedAt`, `IpAddress`, `SupportEmail` |
| `04-TwoFactorAuthCode.pt-BR.html` | `kcm_TwoFactorAuthCode` | `AppName`, `Year`, `UserName`, `TwoFactorCode`, `ExpiryMinutes` |
| `05-NewDeviceLoginAlert.pt-BR.html` | `kcm_NewDeviceLoginAlert` | `AppName`, `Year`, `UserName`, `DeviceName`, `IpAddress`, `SupportEmail` |
| `06-ApiKeyCreatedAlert.pt-BR.html` | `kcm_ApiKeyCreatedAlert` | `AppName`, `Year`, `UserName`, `KeyName` |
| `07-SubscriptionPlanQuotaWarning.pt-BR.html` | `kcm_SubscriptionPlanQuotaWarning` | `AppName`, `Year`, `UserName`, `ResourceName`, `UsagePercentage`, `PlanName` |
| `08-BillingInvoiceGenerated.pt-BR.html` | `kcm_BillingInvoiceGenerated` | `AppName`, `Year`, `UserName`, `InvoiceNumber`, `Amount`, `DueDate`, `InvoiceUrl` |
| `09-UserPasswordRecovery.pt-BR.html` | `kcm_UserPasswordRecovery` | `AppName`, `Year`, `Login`, `SenhaTemporaria`, `UrlLogin`, `ExpiryLabel`, `ExpiryMinutes` |
| `10-UserMfaChallengeCode.pt-BR.html` | `kcm_UserMfaChallengeCode` | `AppName`, `Year`, `Login`, `CodigoMfa`, `ValidadeMinutos`, `IpOrigem` |
| `11-LeadContactReceived.pt-BR.html` | `kcm_LeadContactReceived` | `AppName`, `Year`, `LeadName`, `LeadMessage`, `LeadEmail`, `CompanyLegalName` |
| `12-AppointmentScheduledConfirmation.pt-BR.html` | `kcm_AppointmentScheduledConfirmation` | `AppName`, `Year`, `PatientName`, `PsychologistName`, `AppointmentDateTime`, `SessionRoomUrl`, `SupportEmail` |
| `13-ContactSupportMessage.pt-BR.html` | `kcm_ContactSupportMessage` | `AppName`, `Year`, `CategoryCode`, `CategoryLabel`, `Subject`, `SenderIdentity`, `ReplyEmail`, `MessageText`, `SubmittedAtUtc`, `OriginFingerprintShort`, `CultureCode` |

### Assuntos sugeridos (e-mail)

| TemplateKey | Assunto |
|---|---|
| `kcm_UserRegisteredWelcome` | Bem-vindo(a/e) ao {{AppName}}! Ative sua conta agora |
| `kcm_PasswordResetRequest` | Recuperação de Senha - {{AppName}} |
| `kcm_PasswordChangedConfirmation` | Sua senha foi alterada com sucesso - {{AppName}} |
| `kcm_TwoFactorAuthCode` | {{TwoFactorCode}} é o seu código de segurança {{AppName}} |
| `kcm_NewDeviceLoginAlert` | Alerta de Segurança: Novo acesso identificado em {{AppName}} |
| `kcm_ApiKeyCreatedAlert` | Nova Chave de API Gerada - {{AppName}} |
| `kcm_SubscriptionPlanQuotaWarning` | Aviso: Você atingiu {{UsagePercentage}}% da quota do seu plano |
| `kcm_BillingInvoiceGenerated` | Fatura #{{InvoiceNumber}} disponível para pagamento - {{AppName}} |
| `kcm_UserPasswordRecovery` | Sua senha temporária de acesso — {{AppName}} |
| `kcm_UserMfaChallengeCode` | Seu código de autenticação em duas etapas — {{AppName}} |
| `kcm_LeadContactReceived` | Recebemos sua mensagem - {{AppName}} |
| `kcm_AppointmentScheduledConfirmation` | Consulta confirmada com {{PsychologistName}} - {{AppName}} |
| `kcm_ContactSupportMessage` | [{{CategoryLabel}}] {{Subject}} — {{AppName}} |
| *(base)* | `{{EmailTitle}} — {{AppName}}` |

### Assuntos sugeridos nas outras culturas

O `TemplateKey` é o mesmo. Cadastre um assunto por cultura.

| TemplateKey | zh-CN | ja-JP | de-DE | fr-FR | ru-RU | it-IT |
|---|---|---|---|---|---|---|
| `kcm_UserRegisteredWelcome` | 欢迎使用 {{AppName}}！请立即激活账户 | {{AppName}} へようこそ。アカウントを有効化してください | Willkommen bei {{AppName}}! Aktivieren Sie jetzt Ihr Konto | Bienvenue sur {{AppName}} ! Activez votre compte | Добро пожаловать в {{AppName}}! Активируйте учётную запись | Benvenuto in {{AppName}}! Attiva il tuo account |
| `kcm_PasswordResetRequest` | 找回密码 - {{AppName}} | パスワード再設定 - {{AppName}} | Passwort wiederherstellen - {{AppName}} | Récupération du mot de passe - {{AppName}} | Восстановление пароля - {{AppName}} | Recupero password - {{AppName}} |
| `kcm_PasswordChangedConfirmation` | 你的密码已更改 - {{AppName}} | パスワードが変更されました - {{AppName}} | Ihr Passwort wurde geändert - {{AppName}} | Votre mot de passe a été modifié - {{AppName}} | Ваш пароль изменён - {{AppName}} | La tua password è stata modificata - {{AppName}} |
| `kcm_TwoFactorAuthCode` | {{TwoFactorCode}} 是你的 {{AppName}} 安全码 | {{TwoFactorCode}} は {{AppName}} のセキュリティコードです | {{TwoFactorCode}} ist Ihr Sicherheitscode für {{AppName}} | {{TwoFactorCode}} est votre code de sécurité {{AppName}} | {{TwoFactorCode}} — ваш код безопасности {{AppName}} | {{TwoFactorCode}} è il tuo codice di sicurezza {{AppName}} |
| `kcm_NewDeviceLoginAlert` | 安全提醒：{{AppName}} 出现新的登录 | セキュリティ通知：{{AppName}} で新しいサインイン | Sicherheitshinweis: Neuer Zugriff bei {{AppName}} | Alerte : nouvel accès à {{AppName}} | Оповещение: новый вход в {{AppName}} | Avviso: nuovo accesso a {{AppName}} |
| `kcm_UserPasswordRecovery` | 你的临时密码 — {{AppName}} | 仮パスワード — {{AppName}} | Ihr temporäres Passwort — {{AppName}} | Votre mot de passe temporaire — {{AppName}} | Ваш временный пароль — {{AppName}} | La tua password temporanea — {{AppName}} |
| `kcm_UserMfaChallengeCode` | 你的双因素认证验证码 — {{AppName}} | 二要素認証コード — {{AppName}} | Ihr Code für die Zwei-Faktor-Authentifizierung — {{AppName}} | Votre code d'authentification à deux facteurs — {{AppName}} | Ваш код двухфакторной аутентификации — {{AppName}} | Il tuo codice di autenticazione a due fattori — {{AppName}} |
| *(base)* | {{EmailTitle}} — {{AppName}} | {{EmailTitle}} — {{AppName}} | {{EmailTitle}} — {{AppName}} | {{EmailTitle}} — {{AppName}} | {{EmailTitle}} — {{AppName}} | {{EmailTitle}} — {{AppName}} |

### Assuntos sugeridos (pt-PT)

O texto segue o português de Portugal. O `TemplateKey` não muda.

| TemplateKey | Assunto |
|---|---|
| `kcm_UserRegisteredWelcome` | Bem-vindo(a/e) ao {{AppName}}! Ative a sua conta agora |
| `kcm_PasswordResetRequest` | Recuperação de palavra-passe - {{AppName}} |
| `kcm_PasswordChangedConfirmation` | A sua palavra-passe foi alterada - {{AppName}} |
| `kcm_TwoFactorAuthCode` | {{TwoFactorCode}} é o seu código de segurança {{AppName}} |
| `kcm_NewDeviceLoginAlert` | Alerta de segurança: novo acesso em {{AppName}} |
| `kcm_UserPasswordRecovery` | A sua palavra-passe temporária — {{AppName}} |
| `kcm_UserMfaChallengeCode` | O seu código de autenticação em duas etapas — {{AppName}} |
| *(base)* | `{{EmailTitle}} — {{AppName}}` |

---

## SMS (pt-BR) — variáveis por template

| Arquivo | TemplateKey | Variáveis |
|---|---|---|
| `sms/TwoFactorAuthCode_SMS.pt-BR.txt` | `kcm_TwoFactorAuthCode_SMS` | `AppName`, `TwoFactorCode` |
| `sms/LeadContactConfirmation_SMS.pt-BR.txt` | `kcm_LeadContactConfirmation_SMS` | `AppName`, `LeadName`, `LeadEmail` |
| `sms/AppointmentReminder_SMS.pt-BR.txt` | `kcm_AppointmentReminder_SMS` | `AppName`, `PatientName`, `PsychologistName`, `AppointmentDateTime`, `SessionRoomUrl` |

---

## Como colar no cadastro

1. Abra o HTML / TXT do `TemplateKey` desejado.
2. No e-mail, copie do comentário `<!-- BEGIN BODY -->` até `<!-- END BODY -->` (ou o documento inteiro, se o cadastro aceitar).
3. Cadastre o **TemplateKey com prefixo `kcm_`**, o assunto sugerido e a cultura `pt-BR`.
4. Cadastre/mapeie as variáveis da tabela acima; no despacho envie pelo menos as obrigatórias do template + `Year` nos e-mails.
5. A logo já vai no HTML em base64; alguns clientes de e-mail bloqueiam imagens embutidas — nesse caso o layout segue sem a figura.

### `kcm_ContactSupportMessage`

A API envia todas as variáveis **sem codificação HTML**; quem codifica é o SmartCoreHub. `MessageText` é texto simples: mantenha `{{MessageText}}` dentro do `<pre>` com `white-space: pre-wrap`, sem espaços ou quebras entre a tag e a variável, para preservar as quebras de linha. Não há imagens no e-mail; o envio de imagens depende de anexo no Hub (`docs/Features/done/FormularioContato/MELHORIA_SMARTCOREHUB_ANEXOS.md`).

## Rodapé

Somente `© {{Year}} {{AppName}}`. Sem slogan.

## Filtros do motor (quando usados no HTML)

| Expressão | Significado |
|---|---|
| `{{ExpiryMinutes \| default: '30'}}` / `'15'` / `'5'` | Minutos com fallback |
| `{{ChangedAt \| date:'dd/MM/yyyy HH:mm'}}` | Data/hora formatada |
| `{{DueDate \| date:'dd/MM/yyyy'}}` | Data formatada |
| `{{Amount \| currency:'BRL'}}` | Valor monetário BRL |
