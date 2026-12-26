# Plano de Implementação Backend: Formulário de Contato

**Projeto:** KinkConsentManager · **Feature:** `FormularioContato`
**Versão:** 0.1 · **Criado em:** 26/12/2026 · **Atualizado em:** 26/12/2026
**Status:** Planejado. **Nada implementado.**
**Escopo:** backend .NET 10 (`KinkConsentManager.Core`, `KinkConsentManager.API`, testes NUnit e templates de e-mail SmartCoreHub).
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Protótipo Visual](./prototipo-contato.html)

> Nenhum dado pessoal, e-mail, IP em claro ou corpo da mensagem pode ser gravado em log ou persistido em banco relacional. Todos os testes devem mockar o despacho de e-mail — **nunca** disparar SMTP real.

---

## 0. Objetivo e Limites

**Objetivo:** expor endpoints públicos V1 seguros para emissão de desafio anti-bot zero-tracking e envio de mensagem de contato via `AccountEmailDispatchService`, garantindo sanitização rigorosa do conteúdo do editor e bloqueio determinístico contra envio recorrente (**> 3 envios em 1 minuto** para o mesmo conteúdo e mesma origem).

**O que o backend garante:**
- Reutilização integral do `AccountEmailDispatchService` (`INotificationDispatchClient` + retry Polly do SmartCoreHub).
- Zero persistência em banco de dados (sem novas tabelas ou migrations PostgreSQL).
- Proteção contra bots sem terceiros (PoW SHA-256 assinado com HMAC + honeypot + tempo mínimo + anti-replay).
- Bloqueio determinístico no 4º envio dentro de 60 segundos para mesma origem + mesmo conteúdo (`429 Too Many Requests` + `Retry-After`).
- Sanitização estrita de Markdown/HTML antes do envio de e-mail (sem XSS, sem HTML injection, sem tracking pixels externos).

**Fora deste plano:** banco de tickets/CRM, anexos binários, envio de cópia automática para o remetente (evita abuso como *email bombing* para terceiros) e painel administrativo de suporte.

---

## 1. Estado Atual (Fatos Conferidos no Código)

| Item | Fato | Prova |
|---|---|---|
| Serviço de despacho de e-mail | `AccountEmailDispatchService` despacha via `INotificationDispatchClient` com `AsyncRetryPolicy` (3 retries / 5s) e método interno `DispatchAsync(...)` | `backend/Core/KinkConsentManager.Core/Service/Notifications/AccountEmailDispatchService.cs` |
| Contrato de despacho | `IAccountEmailDispatchService` com `SendActivationAsync`, `SendTemporaryPasswordAsync` e `SendPasswordChangedConfirmationAsync` | `backend/Core/KinkConsentManager.Core/Domain/Interfaces/Services/IAccountEmailDispatchService.cs` |
| Registro de DI | `AccountNotificationExtensions.AddAccountNotifications(...)` registra opções, `IAccountEmailDispatchService` e fallback `NullNotificationDispatchClient` | `backend/Core/KinkConsentManager.Core/Service/API/DI/AccountNotificationExtensions.cs` |
| Cache Multi-Tier | `IResilientMultiTierCacheService` (L1 `IMemoryCache` + L2 Redis TCP/TLS) orientado a perfis nomeados com SHA-256 da chave e proteção Zstd + AES-GCM | `backend/Core/KinkConsentManager.Core/Domain/Interfaces/Services/IResilientMultiTierCacheService.cs` |
| Rate Limiting | `SecurityAndRateLimitingExtensions` + `ApiRateLimitingOptions.cs` com `ApiRateLimitPolicies` (`Auth` = 10/60s, `SharedPublic` = 30/60s) | `backend/Core/KinkConsentManager.Core/Domain/Options/ApiRateLimitingOptions.cs` |
| Controllers V1 | `AccountsController`, `AuthController`, `ChecklistsController`, `ProfilesController`, `SharedChecklistsController` | `backend/APIs/KinkConsentManager.API/Controllers/V1/` |
| Templates de e-mail | Pasta `docs/others/tamplateemail/` com prefixo `kcm_`, paleta `#0a0a0a` + `#e11d48`, variáveis comuns `{{AppName}}` e `{{Year}}` | `docs/others/tamplateemail/README.md` |
| Mensagens localizadas | Arquivos `.resx` (`pt-BR`, `en-US`, `es-ES`) e classes `*MessageKeys.cs` | `backend/Core/KinkConsentManager.Core/Infrastructure/Localization/Resources/` |

---

## 2. Plano de Implementação por Onda

### 2.1 Onda BE-1 — Contratos, Opções, Enum e Localization
1. **`Domain/Options/ContactSupportOptions.cs`** (`SectionName = "ContactSupport"`):
   - `RecipientEmail` (`string`, sem valor default — injetado via variável de ambiente `ContactSupport__RecipientEmail`);
   - `TemplateKey` (`string = "kcm_ContactSupportMessage"`);
   - `MaxSubjectLength` (`int = 150`), `MinSubjectLength` (`int = 5`);
   - `MaxDescriptionLength` (`int = 10000`), `MinDescriptionLength` (`int = 20`);
   - `MaxSenderIdentityLength` (`int = 120`);
   - `MinSubmitElapsedSeconds` (`int = 3`);
   - `DuplicateWindowSeconds` (`int = 60`), `MaxDuplicateSubmissionsPerWindow` (`int = 3`);
   - `ChallengeMaxNumber` (`int = 200000`), `ChallengeTtlSeconds` (`int = 300`).
2. **`Domain/Enums/ContactSupportCategory.cs`**:
   - `Suggestion`, `Complaint`, `Help`, `UsageQuestion`, `TechnicalBug`, `AccountAccess`, `PrivacyLgpd`, `SecurityAbuse`, `PartnershipPress`, `Other` (serialização snake_case ou mapeamento explícito alinhado ao enum do frontend).
3. **DTOs em `Domain/DTOs/Contact/`**:
   - `ContactChallengeResponseDto` (`Algorithm`, `Challenge`, `Salt`, `MaxNumber`, `IssuedAtUtc`, `ExpiresAtUtc`, `Signature`);
   - `ContactChallengeSolutionDto` (`Algorithm`, `Challenge`, `Salt`, `Number`, `IssuedAtUtc`, `ExpiresAtUtc`, `Signature`);
   - `ContactSubmissionRequestDto` (`Category`, `Subject`, `SenderIdentity`, `ReplyEmail`, `DescriptionMarkdown`, `Website`, `Challenge`);
   - `ContactSubmissionResultDto` (`Accepted`, `Message`, `ErrorCode`, `RetryAfterSeconds`);
   - `ContactEmailPayload` (dados já normalizados, HTML-encoded e sanitizados para o `AccountEmailDispatchService`).
4. **Localization (`.resx`)**:
   - Criar `ContactMessages.resx` (fallback `en-US`), `ContactMessages.pt-BR.resx` e `ContactMessages.es-ES.resx` + `ContactMessageKeys.cs` contendo labels das 10 categorias para o corpo do e-mail e mensagens de erro (`InvalidCategory`, `ChallengeInvalid`, `ChallengeExpired`, `ChallengeTooFast`, `DuplicateFloodBlocked`, `DispatchFailed`, `SubmissionAccepted`).
5. **Rate Limiting em `ApiRateLimitingOptions.cs`**:
   - Adicionar `ApiRateLimitPolicyType.ContactSubmit` (`"contact-submit"`, padrão 5 req / 60s) e `ApiRateLimitPolicyType.ContactChallenge` (`"contact-challenge"`, padrão 30 req / 60s) em `ApiRateLimitPolicies.Defaults`.

### 2.2 Onda BE-2 — Segurança: PoW Zero-Tracking, Anti-Flood (> 3 envios/min) e Sanitização
1. **`Service/Security/ContactChallengeService.cs`** (`IContactChallengeService`):
   - `IssueChallenge()`: gera `salt` (16 bytes via `RandomNumberGenerator`), `secretNumber` em `[1, ChallengeMaxNumber]`, `challenge = SHA256(salt + secretNumber)`, timestamps UTC e `signature = HMAC-SHA256(pepper, canonicalChallengeString)`.
   - `ValidateAndConsumeAsync(solution, honeypot, ct)`: valida honeypot vazio, assinatura HMAC em tempo constante (`CryptographicOperations.FixedTimeEquals`), expiração, `elapsed >= MinSubmitElapsedSeconds`, `SHA256(salt + number) == challenge`, e marca `contact:pow:{challenge}` no `IResilientMultiTierCacheService` (perfil `ContactAntiAbuse`) para impedir replay.
2. **`Service/Security/ContactAntiAbuseService.cs`** (`IContactAntiAbuseService`):
   - **Origem**: extrai IP real de `HttpContext.Connection.RemoteIpAddress` (com `UseForwardedHeaders` configurado para Azure Container Apps), normaliza IPv4/IPv6 e calcula `OriginFingerprint = HMAC-SHA256(pepper, $"{ipNormalized}|{originHost}|{userIdOrAnon}")`.
   - **Conteúdo**: normaliza `category`, `subject` e `descriptionMarkdown` (`Trim`, `ToLowerInvariant`, colapsar `\s+` em espaço único) e calcula `ContentHash = SHA256($"{category}|{normSubject}|{normDescription}")`.
   - **Janela móvel de 60s (`> 3 envios em 1 minuto`)**:
     - Consulta `contact:dedup:{OriginFingerprint}:{ContentHash}` no `IResilientMultiTierCacheService` (perfil `ContactAntiAbuse`, TTL = 60s).
     - Descarta timestamps fora dos últimos 60s.
     - Se `count >= 3`: bloqueia imediatamente retornando `Allowed = false` e `RetryAfterSeconds = ceil((oldestTimestamp + 60_000 - now) / 1000)`.
     - Caso permitido, registra o timestamp atual após despacho bem-sucedido (ou usa script/lock atômico para mitigar rajadas paralelas simultâneas).
3. **`Service/Security/ContactMarkdownSanitizer.cs`**:
   - Converte Markdown para HTML via `Markdig` com `.DisableHtml()` e `.UseAdvancedExtensions()` (tabelas, listas de tarefas, blocos de código).
   - Sanitiza o HTML resultante com `Ganss.Xss.HtmlSanitizer` em modo allowlist estrita: permite apenas `p`, `br`, `strong`, `em`, `del`, `h1`-`h4`, `ul`, `ol`, `li`, `blockquote`, `pre`, `code`, `table`, `thead`, `tbody`, `tr`, `th`, `td` (`colspan`/`rowspan`), `hr`, `a` (apenas `https://` ou `mailto:` com `rel="noopener noreferrer"`).
   - Remove explicitamente `<script>`, `<iframe>`, `<style>`, `<form>`, `<img>` (sem tracking pixels externos) e atributos `on*`.

### 2.3 Onda BE-3 — `AccountEmailDispatchService`, Template e Controller V1
1. **Extensão em `IAccountEmailDispatchService` / `AccountEmailDispatchService.cs`**:
   - Injetar `IOptions<ContactSupportOptions>` no construtor.
   - Implementar `SendContactSupportMessageAsync(ContactEmailPayload payload, string? cultureCode, CancellationToken ct)`:
     - Valida `_contactOptions.RecipientEmail` configurado;
     - Monta dicionário `variables` (`AppName`, `Year`, `CategoryCode`, `CategoryLabel`, `Subject`, `SenderIdentity`, `ReplyEmail`, `MessageHtml`, `SubmittedAtUtc`, `OriginFingerprintShort`, `CultureCode`);
     - Chama `DispatchAsync(templateKey, "contact-support", _contactOptions.RecipientEmail, variables, cultureCode, ct)` — reaproveitando integralmente Polly + `INotificationDispatchClient` + redação de log.
2. **`Service/Services/ContactSupportService.cs`** (`IContactSupportService`):
   - Orquestra: validação de campos → `ContactChallengeService.ValidateAndConsumeAsync` → `ContactAntiAbuseService.CheckDuplicateWindowAsync` → `ContactMarkdownSanitizer.ToSafeEmailHtml` → `AccountEmailDispatchService.SendContactSupportMessageAsync` → `ContactAntiAbuseService.RecordSubmissionAsync`.
3. **`Controllers/V1/ContactController.cs`**:
   - `[ApiController]`, `[Route("api/v1/contact")]`, `[AllowAnonymous]`.
   - `GET challenge`: `[EnableRateLimiting(ApiRateLimitPolicies.ContactChallenge)]` → retorna `200 OK`.
   - `POST` (`""`): `[EnableRateLimiting(ApiRateLimitPolicies.ContactSubmit)]`, `[RequestSizeLimit(65_536)]` → retorna `202 Accepted`, `400 Bad Request`, `429 Too Many Requests` (com header `Retry-After`) ou `503 Service Unavailable`.
4. **Templates HTML SmartCoreHub**:
   - Criar `docs/others/tamplateemail/kcm_ContactSupportMessage/kcm_ContactSupportMessage.{pt-BR,en-US,es-ES}.html` seguindo paleta `#0a0a0a` + `#e11d48` e variáveis acima.

---

## 3. Testes e Critérios de Verificação Backend

> **Regra obrigatória:** todos os testes devem usar mock de `INotificationDispatchClient` / `IAccountEmailDispatchService` (ou `NullNotificationDispatchClient`). **Nunca** enviar e-mail real.

- **NUnit (`KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests`, padrão AAA, nomes em inglês)**:
  - `ContactAntiAbuseServiceTests`: envios 1, 2 e 3 permitidos; 4º envio em < 60s bloqueado com `RetryAfterSeconds` correto; liberação após janela de 60s; mesma mensagem com espaços/maiúsculas diferentes gera o mesmo `ContentHash`; origens diferentes não se bloqueiam.
  - `ContactChallengeServiceTests`: PoW válido aceito; assinatura adulterada, expirado, tempo < 3s, replay do mesmo desafio e honeypot preenchido rejeitados.
  - `ContactMarkdownSanitizerTests`: payloads XSS (`<script>`, `onerror`, `javascript:`, `<iframe>`, `<img src="https://evil/pixel">`) removidos; tabelas com `colspan`/`rowspan` e blocos de código preservados.
  - `AccountEmailDispatchServiceTests`: `SendContactSupportMessageAsync` envia `TemplateKey`, `RecipientEmail` e variáveis esperadas ao mock; retorna `Success = false` sem exceção quando `RecipientEmail` não está configurado.
  - `ContactControllerTests`: mapeamento exato de `202`, `400`, `429` (com header `Retry-After`) e `503`.
- **Comandos de validação**:
  ```powershell
  dotnet build KinkConsentManager.sln -c Release
  dotnet test KinkConsentManager.sln -c Release
  ```
