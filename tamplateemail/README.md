# Templates de e-mail / SMS — Kink Consent Manager

HTML e textos prontos para colar no cadastro de templates do SmartCoreHub (aplicação **KinkConsentManager**).

Paleta: **preto** (`#0a0a0a`) + **vermelho** (`#e11d48` / `#9f1239`), texto do corpo em **preto** (`#111111`).  
Ícones: embutidos em **base64** nos HTMLs (`data:image/png;base64,...`) — sem pasta `assets/` e sem URL externa.

**TemplateKey:** sempre com prefixo da aplicação `kcm_` (ex.: `kcm_UserRegisteredWelcome`).

## E-mail (pt-BR)

| Arquivo | TemplateKey | Assunto sugerido |
|---|---|---|
| `00-BaseGenerico.pt-BR.html` | *(base)* | `{{EmailTitle}} — {{AppName}}` |
| `01-UserRegisteredWelcome.pt-BR.html` | `kcm_UserRegisteredWelcome` | Bem-vindo ao {{AppName}}! Ative sua conta agora |
| `02-PasswordResetRequest.pt-BR.html` | `kcm_PasswordResetRequest` | Recuperação de Senha - {{AppName}} |
| `03-PasswordChangedConfirmation.pt-BR.html` | `kcm_PasswordChangedConfirmation` | Sua senha foi alterada com sucesso - {{AppName}} |
| `04-TwoFactorAuthCode.pt-BR.html` | `kcm_TwoFactorAuthCode` | {{TwoFactorCode}} é o seu código de segurança {{AppName}} |
| `05-NewDeviceLoginAlert.pt-BR.html` | `kcm_NewDeviceLoginAlert` | Alerta de Segurança: Novo acesso identificado em {{AppName}} |
| `06-ApiKeyCreatedAlert.pt-BR.html` | `kcm_ApiKeyCreatedAlert` | Nova Chave de API Gerada - {{AppName}} |
| `07-SubscriptionPlanQuotaWarning.pt-BR.html` | `kcm_SubscriptionPlanQuotaWarning` | Aviso: Você atingiu {{UsagePercentage}}% da quota do seu plano |
| `08-BillingInvoiceGenerated.pt-BR.html` | `kcm_BillingInvoiceGenerated` | Fatura #{{InvoiceNumber}} disponível para pagamento - {{AppName}} |
| `09-UserPasswordRecovery.pt-BR.html` | `kcm_UserPasswordRecovery` | Sua senha temporária de acesso — {{AppName}} |
| `10-UserMfaChallengeCode.pt-BR.html` | `kcm_UserMfaChallengeCode` | Seu código de autenticação em duas etapas — {{AppName}} |
| `11-LeadContactReceived.pt-BR.html` | `kcm_LeadContactReceived` | Recebemos sua mensagem - {{AppName}} |
| `12-AppointmentScheduledConfirmation.pt-BR.html` | `kcm_AppointmentScheduledConfirmation` | Consulta confirmada com {{PsychologistName}} - {{AppName}} |

## SMS (pt-BR)

| Arquivo | TemplateKey |
|---|---|
| `sms/TwoFactorAuthCode_SMS.pt-BR.txt` | `kcm_TwoFactorAuthCode_SMS` |
| `sms/LeadContactConfirmation_SMS.pt-BR.txt` | `kcm_LeadContactConfirmation_SMS` |
| `sms/AppointmentReminder_SMS.pt-BR.txt` | `kcm_AppointmentReminder_SMS` |

## Como colar no cadastro

1. Abra o HTML / TXT do `TemplateKey` desejado.
2. No e-mail, copie do comentário `<!-- BEGIN BODY -->` até `<!-- END BODY -->` (ou o documento inteiro, se o cadastro aceitar).
3. Cadastre o **TemplateKey com prefixo `kcm_`**, o assunto sugerido e a cultura `pt-BR`.
4. A logo já vai no HTML em base64; alguns clientes de e-mail bloqueiam imagens embutidas — nesse caso o layout segue sem a figura.

## Variáveis principais

`AppName`, `UserName`, `UserEmail`, `ActivationUrl`, `ResetUrl`, `ExpiryMinutes`, `TwoFactorCode`, `IpAddress`, `DeviceName`, `SupportEmail`, `Login`, `SenhaTemporaria`, `UrlLogin`, `CodigoMfa`, `ValidadeMinutos`, `IpOrigem`, `KeyName`, `ResourceName`, `UsagePercentage`, `PlanName`, `InvoiceNumber`, `Amount`, `DueDate`, `InvoiceUrl`, `ChangedAt`, `LeadName`, `LeadEmail`, `LeadMessage`, `CompanyLegalName`, `PatientName`, `PsychologistName`, `AppointmentDateTime`, `SessionRoomUrl`.

Detalhes por arquivo estão no cabeçalho HTML (`<!-- TemplateKey / Variáveis -->`).
