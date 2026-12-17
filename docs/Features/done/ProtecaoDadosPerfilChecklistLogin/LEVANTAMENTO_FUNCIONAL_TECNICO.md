# Levantamento Funcional e Técnico — Proteção de Dados do Perfil, Checklist e Login

**Projeto:** KinkConsentManager (Kink Consent Manage)  
**Documento:** levantamento do estado atual (as-is) do salvamento e da proteção de dados do perfil, do checklist, do login e do compartilhamento  
**Data:** 08/12/2026  
**Status:** Levantamento concluído; base para `PLANO_IMPLEMENTACAO_BACKEND.md`, `PLANO_IMPLEMENTACAO_FRONTEND.md` e `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` desta pasta  
**Escopo da análise:** leitura do código (sem alterações) em `backend/` e `frontend/` e da documentação em `docs/`. A pasta `tamplateemail/` ficou fora do escopo.

> **Segredos:** este documento cita apenas **nomes** de chaves de configuração e variáveis de ambiente. Nenhum valor foi copiado.

---

## 1. Contexto do produto

- **Domínio e marca:** domínio `.com` registrado; site publicado e indexado no Google. Registro da marca no INPI planejado (o domínio não substitui a marca).
- **Modelo:** cadastro gratuito; planos Free/Paid já modelados (`PlanTier`), mas ainda sem cobrança.
- **Cadastro e login:** três modalidades:
  1. apelido (`Login`) + e-mail + senha;
  2. Google;
  3. Microsoft.
  
  Nos logins externos é persistido somente o identificador do provedor (`sub`), sem o e-mail da conta externa.
- **Dados tratados:** respostas do checklist de práticas/limites BDSM, perfil (papéis, tolerância à dor, experiência, tipos de relacionamento, locais, categorias de interesse, textos livres) e links de compartilhamento. São **dados pessoais sensíveis** para a LGPD (art. 5º, II e art. 11 — "vida sexual").
- **Visão do produto já documentada:** `docs/README.md`, `docs/ARCHITECTURE.md`, `docs/Blueprint.md`, `docs/PROJECT_GUIDELINES.md` e `docs/README-TECNICO.md`. As features entregues ficam em `docs/Features/Feito/*` (SalvamentoOnline, CompartilhamentoChecklist, LinksCompartilhamento, PerfilUsuario, PerfilNoShareExport, AutenticacaoGoogle, ALTERAR_SENHA_E_EXCLUSAO_CONTA, LimpezaRefreshTokens, AtivacaoContaERecuperacaoSenha…). O backlog de hardening está em `docs/Backend/others/ROADMAP_SEGURANCA_API.md` (SEC-01 a SEC-07).

---

## 2. Arquitetura atual

| Camada | Tecnologia / local |
|---|---|
| Solução | `backend/KinkConsentManager.sln` |
| API | `backend/APIs/KinkConsentManager.API` (.NET 10, controllers V1, Serilog, `SmartCoreHub.Core.SDK`) |
| Core | `backend/Core/KinkConsentManager.Core` (Domain, Service/CQRS, Infrastructure) |
| Testes | `KinkConsentManager.API.Tests`, `KinkConsentManager.Core.Tests` (NUnit) |
| Banco | **PostgreSQL (Supabase)** via Npgsql; schema `kink_consent` (`KinkConsentManagerDbContext.DefaultSchema`) |
| Contexto EF | `KinkConsentManagerDbContext` / `KinkConsentManagerDbContextPostgreSql`, factory `KinkConsentManagerDbContextPostgreSqlFactory` |
| Migrations | `Infrastructure/Migrations/PostgreSql/` (14 migrations; a última é `20261207003233_AddExternalLoginsAndOptionalCredentials`); histórico protegido por trigger (`ProtectMigrationsHistoryRoutineDefinition`) |
| Cache | `SharedChecklistCacheService` (memória; chave `checklist:share:{token}`) |
| Frontend | `frontend/` — Angular 22 (standalone, signals), Jest |
| Deploy | Azure App Service (`ci-cd/`), GitHub Actions / Azure DevOps |

### 2.1 Endpoints envolvidos

| Rota | Controller | Auth | Observação |
|---|---|---|---|
| `POST /api/v1/auth/register`, `POST /login` | `AuthController` | anônimo | sem política de rate limit dedicada (só o limite global) |
| `POST /api/v1/auth/external/{provider}` e o fluxo challenge/complete/callback/exchange | `AuthController` | anônimo | `[EnableRateLimiting(ExternalAuthRateLimitOptions.PolicyName)]` |
| `POST /auth/activate`, `/activate/resend`, `/password/forgot`, `/password/reset`, `/refresh` | `AuthController` | anônimo | |
| `POST/DELETE /api/v1/account/external-logins/{provider}`, `PATCH /login`, `POST /password`, `DELETE /account` | `AccountsController` | JWT | o vínculo externo e a exclusão de conta usam a política ExternalAuth |
| `GET/PUT /api/v1/profile` | `ProfilesController` | JWT | |
| `POST/GET/PUT/DELETE /api/v1/checklists/current`, `POST/PATCH/DELETE /current/share` | `ChecklistsController` | JWT | |
| `GET /api/v1/shared-checklists/{token:guid}` | `SharedChecklistsController` | **anônimo** | rota pública do link; sem política de rate limit dedicada |

---

## 3. Modelo de dados atual (entidades reais)

| Entidade (tabela) | Campos relevantes para proteção | Como é protegido hoje |
|---|---|---|
| `UserKink` (`UserKinks`) | `Login`, `NormalizedLogin`, `EmailHash`, `PasswordHash`, `ActivationTokenHash`, `TemporaryPasswordHash`, `PlanTier`, `LastLoginAt` | e-mail só como **SHA-256 sem sal** (`EmailHashHelper`); senha e senha temporária com **BCrypt**; token de ativação com SHA-256. O `Login` fica em texto (necessário para o login) |
| `UserKinkCheclist` (`UserKinkCheclists`) | `AnswersJson` (jsonb), `SchemaVersion`, `Language`, `Status`, `Version`, `IsCurrent`, legado: `IsShareEnabled`, `ShareToken` (Guid?), `SharedAtUtc` | `AnswersJson` passa por compressão **Zstd** e cifragem **AES-GCM** com chave única (`ChecklistPayloadProtector`) e é gravado como string base64 dentro do jsonb |
| `UserKinkProfile` (`UserKinkProfiles`) | `DisplayName` (texto), `Metadata` (jsonb: `Roles`, `PainTolerance`, experiências, `RelationshipTypes`, `Locations`, `InterestCategories`, `CustomText`, `IncludeProfileInShareByDefault`) | **apenas compressão** (`ProfileJsonPayloadSerializer.SerializeCompressed`), **sem criptografia**; `DisplayName` em texto puro |
| `UserKinkChecklistShare` (`UserKinkChecklistShares`) | `ShareToken` (Guid), `Label`, `ExpiresAtUtc`, `RevokedAtUtc` (legado), `LastAccessedAtUtc`, `IncludeProfile`, `ProfileSnapshot` → `ProfileSnapshotJson` (jsonb) | token em **texto puro** (índice único); snapshot de perfil **apenas comprimido** |
| `UserKinkExternalLogin` (`UserKinkExternalLogins`) | `Provider` (short), `ProviderSubject` (até 255) | `sub` em **texto puro**; índice único `(Provider, ProviderSubject)` |
| `UserKinkRefreshToken` (`UserKinkRefreshTokens`) | `TokenHash`, `ReplacedByTokenHash`, `CreatedByIp`, `ExpiresAtUtc`, `RevokedAtUtc` | hash SHA-256, rotação e detecção de reuso; IP em texto (limpeza feita pelo `RefreshTokenCleanup*`) |

---

## 4. Fluxos atuais

### 4.1 Checklist (salvar e ler)

1. `ChecklistsController` → `UpsertUserKinkChecklistCommand` → `UserKinkChecklistService`.
2. O serviço chama `_payloadProtector.Protect(request.AnswersJson)`.
3. `ChecklistPayloadProtector.Protect`:
   - converte para UTF-8;
   - comprime se `ChecklistProtection:EnableCompress` estiver ligado e `Compression:Algorithm` não for `None` (padrão Zstd);
   - cifra se `ChecklistProtection:EnableCryptography` estiver ligado e `CryptoAlgorithm` for diferente de `None` (padrão AesGcm). A cifragem é `ICryptoService.EncryptBytes(payload, chave, algoritmo)` do `SmartCoreHub.Core.SDK`;
   - retorna `JsonSerializer.Serialize(base64)`, ou seja, uma string JSON dentro do jsonb.
4. Leitura: `Unprotect` aceita **JSON puro legado**: se o texto começa com `{`, ele é devolvido sem descriptografar. Caso contrário, decodifica o base64, descriptografa e descomprime **conforme as flags atuais**.
5. A chave é resolvida em `ChecklistPayloadProtector.ResolveConfiguredKey`, na ordem:
   1. `SecuritySettings:AesGcmSettings:Key` (variável de ambiente `SecuritySettings__AesGcmSettings__Key`);
   2. fallbacks `SecuritySettings:AesGcmKey`, `SecuritySettings:AesSettings:Key` e `SecuritySettings:AesKey`.
   
   O startup falha se a chave estiver ausente com a cifragem ligada (`ChecklistProtectionExtensions`).

### 4.2 Perfil

`ProfilesController` → `UpsertUserKinkProfileCommand` → `UserKinkProfileService` → `UserKinkProfileRepository`. O EF converte `Metadata` via `HasConversion(ProfileJsonPayloadSerializer.SerializeCompressed / Deserialize)`, que só comprime (Zstd + base64) e não cifra. `Deserialize` aceita JSON puro legado (começando com `{`).

### 4.3 Login local

`AuthenticationService`:
- autentica por `NormalizedLogin` e verifica a senha com BCrypt (`PasswordHasherFactory`);
- emite JWT HS512 (`JwtTokenService`) e refresh token, este gravado só em hash (`UserSessionIssuer`);
- o e-mail entra apenas como `EmailHash`, para ativação e recuperação de senha.

### 4.4 Login Google / Microsoft

- `ExternalAuthenticationService.LoginAsync` / `LoginWithValidatedPrincipalAsync` validam o id_token (adapters de identidade externa, por exemplo `MicrosoftIdTokenAdapter`; testes em `Infrastructure/Security/ExternalIdentity`).
- `CompleteSignInAsync` → `IUserKinkExternalLoginRepository.GetByProviderSubjectAsync(provider, principal.Subject)` faz a comparação **em texto puro**:
  - identidade nova: cria conta ativa sem e-mail nem senha, com login gerado (`GeneratedLoginFactory`);
  - identidade vinculada: `SignInLinkedAccountAsync` atualiza `LastLoginAt`/`LastUsedAtUtc`.
- O vínculo e a desvinculação ficam em `ExternalLoginAccountService` (`LinkExternalLoginCommand`, `UnlinkExternalLoginCommand`). A exclusão de conta com reautenticação externa usa `DeleteAccountRequestDto.ExternalProvider` + id token.

### 4.5 Compartilhamento

- `POST /checklists/current/share` → `GenerateChecklistShareCommand` → `UserKinkChecklistService.GenerateShareTokenAsync`:
  - cria `UserKinkChecklistShare` com `ShareToken = Guid.NewGuid()`;
  - opcionalmente gera `ProfileSnapshot = SharedProfileSnapshot.FromProfile(profile, agora)`;
  - plano Free: no máximo 1 link ativo (`ChecklistSharePlanLimitService`);
  - **expiração já existe no backend, só para o plano pago** (`CanEditShareMetadataAsync`): presets `none`, `30`, `60`, `90` e `custom` (`ChecklistShareExpiresPresets`), validados por `GenerateChecklistShareRequestValidator` e `UpdateChecklistShareMetadataRequestValidator`; a tela já tem o seletor (`export-share-panel`);
  - permite regenerar o token (novo Guid) e editar rótulo/perfil (`UpdateChecklistShareMetadataCommand`).
- `GET /shared-checklists/{token}` → `GetSharedChecklistByTokenQuery`:
  - consulta o cache por token e depois `UserKinkChecklistShareRepository.GetActiveWithChecklistByTokenAsync`, com filtros `IsActive`, `RevokedAtUtc == null`, `ExpiresAtUtc` nulo ou futuro, checklist ativo e `Status == Completed`;
  - faz `Unprotect` do checklist **atual (ao vivo)** e devolve `SharedChecklistPublicDto` (Zero-PII) mais o perfil público do snapshot.
- **Revogação:** `RevokeActiveByChecklistIdAsync` / `RevokeAllActiveByUserKinkIdAsync` **excluem a linha** e invalidam o cache. `RevokedAtUtc` virou coluna legada.
- **Logs:** apenas os 8 primeiros caracteres do token (`ShareToken.ToString("N")[..8]`). O próprio serviço documenta: "nunca grava o conteúdo de AnswersJson nem o ShareToken completo nos logs".
- **Legado:** `UserKinkCheclist.ShareToken` / `IsShareEnabled` / `SharedAtUtc` e `UserKinkChecklistRepository.GetByShareTokenAsync` ainda existem, do modelo anterior a `AddChecklistSharesTable`.

### 4.6 Frontend (Angular 22)

- **Visitante:** rascunho cifrado em `localStorage` com AES-GCM 256 via Web Crypto (`checklist-local-autosave.service.ts`, `crypto.service.ts`). A chave de sessão é **extraível** e fica em `sessionStorage` (`kcm_session_crypto_key_v1`).
- **Autenticado:** "nunca grava respostas de usuários autenticados em `localStorage`" (`checklist-cloud-autosave.service.ts`).
- **Sessão:** `auth.service.ts` mantém `accessToken`/`refreshToken` em signal **e os persiste em `localStorage`** (`AUTH_SESSION_STORAGE_KEY = 'kcm_auth_session_v1'`, via `StorageService.setLocal`). Confirmado na releitura do código.
- **Link público:** rota `${APP_ROUTE_SEGMENTS.checklistShared}/:token` → `SharedChecklistPageComponent` → `shared-checklist-api.service.ts` (`api/v1/shared-checklists/{token}`). O `auth.interceptor.ts` trata a rota pública (`PUBLIC_SHARED_CHECKLIST_REGEX`).
- **`index.html`:** `robots=index, follow` e `referrer=strict-origin-when-cross-origin` valem para todas as páginas, inclusive a do link compartilhado.
- **Analytics:** nenhuma biblioteca de analytics/tag (gtag, Clarity etc.) foi encontrada no `package.json` ou em `src/app`.

---

## 5. Proteções existentes (pontos fortes)

- Checklist cifrado em repouso (AES-GCM) e comprimido.
- E-mail nunca em texto (só hash). Senhas com BCrypt. Refresh tokens em hash, com rotação e detecção de reuso. Tokens de ativação em hash.
- Logins externos guardam só o `sub`, sem e-mail.
- Isolamento anti-IDOR pelo `userKinkId` do JWT (`UserClaimsHelper.TryGetUserId`).
- DTO público do link sem PII. Logs com token truncado.
- Headers de segurança pelo `SecurityHeadersMiddleware` do SDK, limite de 1 MB por requisição e rate limit global (`ApiPerformanceExtensions`, `PerformanceTuning:RateLimiting:*`).
- Exclusão de conta com reautenticação e cascata (`OnDelete(Cascade)` em perfil, checklists, shares e logins externos).
- Rascunho de visitante cifrado no navegador; autenticado sem `localStorage`.

---

## 6. Lacunas e riscos (com severidade)

| ID | Risco | Onde | Severidade |
|---|---|---|---|
| R-01 | **Perfil sensível sem criptografia**: `UserKinkProfile.Metadata` (papéis, tolerância à dor, interesses, textos livres) só comprimido; base64 + Zstd é reversível por qualquer pessoa com acesso ao banco ou a um backup | `UserKinkProfileConfiguration`, `ProfileJsonPayloadSerializer` | **Crítica** |
| R-02 | **Snapshot de perfil do link sem criptografia** (`ProfileSnapshotJson`) | `UserKinkChecklistShareConfiguration` | **Alta** |
| R-03 | **Chave única para todos os checklists**, sem versão gravada no registro, sem rotação nem AAD (um blob pode ser copiado para outra linha e continua decifrável) | `ChecklistPayloadProtector` | **Alta** |
| R-04 | **Formato não autodescritivo**: o modo de leitura depende das flags atuais (`EnableCryptography`, `EnableCompress`, `Compression:Algorithm`). Mudar uma flag em produção torna ilegíveis os registros já gravados | `ChecklistPayloadProtector.Unprotect` | **Alta** |
| R-05 | **Aceite de JSON puro legado na leitura** (`{` → retorna sem decifrar): pode haver linhas antigas em texto puro, e uma escrita direta no banco injetaria conteúdo não autenticado | `Unprotect`, `ProfileJsonPayloadSerializer.Deserialize` | Média |
| R-06 | **Tokens de link em texto puro** (Guid v4, cerca de 122 bits) em `UserKinkChecklistShares.ShareToken` e na coluna legada `UserKinkCheclists.ShareToken`: um vazamento do banco expõe todos os links ativos | entidades/configurações de share | **Alta** |
| R-07 | **Link mostra o checklist ao vivo**, não um snapshot: editar o checklist muda o que o destinatário vê (e, se ficar incompleto, o link para de funcionar) | `GetSharedChecklistByTokenAsync` | Média (funcional + privacidade) |
| R-08 | **Revogação apaga a linha**: sem trilha de auditoria (`RevokedAtUtc` sem uso). A expiração já existe (`ExpiresAtUtc`, presets 30/60/90/custom), mas só para o plano pago e sem estado "expirado" na tela | `UserKinkChecklistShareRepository` | Média |
| R-09 | **`sub` externo em texto puro** (`ProviderSubject`): identificador estável e correlacionável com a conta Google/Microsoft | `UserKinkExternalLogin` | Média-Alta |
| R-10 | **`EmailHash` = SHA-256 sem sal/pepper**: permite confirmar se um e-mail conhecido tem conta (ataque de dicionário) quem tiver acesso ao banco | `EmailHashHelper` | Média |
| R-11 | **Rate limit**: login, registro, recuperação de senha e a rota pública `shared-checklists` sem política dedicada (só o global, 100/min) | `AuthController`, `SharedChecklistsController` (SEC-02) | **Alta** |
| R-12 | **Segredos versionados** em `appsettings.Development.json` (nomes: `ConnectionStrings:DefaultConnection`, `TokenConfigurations:Secret`, `SecuritySettings:AesGcmSettings:Key`, `SmartCoreHub:NotificationDispatch:ApiKey`/`CryptographyKey`, `Authentication:Microsoft:ClientSecret`), conforme SEC-01. Se o arquivo já foi para o Git, a chave do checklist deve ser considerada **comprometida** e rotacionada (o que exige a migração do plano) | configuração | **Crítica** |
| R-13 | **Chave de cache contém o token completo** (`checklist:share:{token:N}`): hoje fica só em memória; vira risco se o cache passar para Redis | `SharedChecklistCacheService` | Baixa |
| R-14 | **Índice GIN em `AnswersJson`** cifrado: não tem utilidade (o conteúdo é uma string base64) e custa escrita | `UserKinkCheclistConfiguration` | Baixa |
| R-15 | **Frontend**: página do link indexável (`robots index, follow`) e com `Referrer-Policy` que envia a origem; chave do rascunho de visitante extraível no `sessionStorage` (exposta a XSS) | `index.html`, `crypto.service.ts` | Média |
| R-18 | **Sessão no navegador**: `accessToken` e `refreshToken` em `localStorage` (`kcm_auth_session_v1`), legíveis por qualquer script em caso de XSS | `auth.service.ts` | **Alta** |
| R-16 | **`CreatedByIp`** em texto nos refresh tokens (dado pessoal); mitigado pela retenção do job de limpeza | `UserKinkRefreshToken` | Baixa |
| R-17 | **`DisplayName` do perfil em texto** (pode conter nome real) | `UserKinkProfile` | Média |

---

## 7. Mapa de dados sensíveis (LGPD)

| Dado | Local | Categoria LGPD | Proteção atual | Alvo |
|---|---|---|---|---|
| Respostas do checklist | `UserKinkCheclists.AnswersJson` | Sensível (vida sexual) | AES-GCM com chave única | Envelope com DEK por registro + AAD |
| Metadados do perfil | `UserKinkProfiles.Metadata` | Sensível | só compressão | Envelope com DEK + AAD |
| Nome de exibição | `UserKinkProfiles.DisplayName` | Pessoal | texto | coluna nova `DisplayNameProtected` (envelope); exibido decifrado pelo backend (Onda 4, D-05) |
| Snapshot de perfil no link | `UserKinkChecklistShares.ProfileSnapshotJson` | Sensível | só compressão | Envelope com DEK do snapshot |
| Token do link | `UserKinkChecklistShares.ShareToken` | Credencial de acesso | texto | manter em texto (decisão aceita) |
| `sub` Google/Microsoft | `UserKinkExternalLogins.ProviderSubject` | Pessoal (identificador) | texto | HMAC-SHA256 com pepper |
| E-mail | `UserKinks.EmailHash` | Pessoal | SHA-256 sem sal | coluna nova `EmailHashPeppered` (HMAC-SHA256 com pepper; Onda 1, D-06) |
| Senha | `UserKinks.PasswordHash` | Credencial | BCrypt | manter |
| Login/apelido | `UserKinks.Login`, `NormalizedLogin` | Pessoal | texto | colunas novas `LoginProtected` (envelope) + `LoginBlindIndex` (busca/unicidade); exibido decifrado pelo backend (Onda 4, D-05) |
| IP da sessão | `UserKinkRefreshTokens.CreatedByIp` | Pessoal | texto + retenção | manter com retenção, ou truncar/hashear |
| Rascunho de visitante | `localStorage` (navegador) | Sensível | AES-GCM com chave de sessão | chave não extraível (IndexedDB) |

---

## 8. Ondas de implementação

O trabalho foi dividido em **ondas** entregáveis separadamente (detalhes em `PLANO_IMPLEMENTACAO_BACKEND.md` e `PLANO_IMPLEMENTACAO_FRONTEND.md`; progresso em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`). As ondas 1 a 9 **só adicionam** (colunas, tabelas, índices, código, flags) e mantêm o legado funcionando; **todo o expurgo** fica na Onda 10.

| Onda | Tema | Riscos tratados |
|---|---|---|
| 0 | Pré-requisitos: provedor de chaves e configuração (`KcmCrypto`), segredos fora do Git, decisões (sem backup, D-10) | R-12 |
| 1 | Hash com pepper dos identificadores de login: `sub` externo (`ProviderSubjectHash`) e e-mail das contas de e-mail/senha (`EmailHashPeppered`), HMAC-SHA256 com pepper versionado; fundação de chaves | R-09, R-10 |
| 2 | Criptografia do checklist (`AnswersJson`): DEK por registro, KEK versionada, AAD, formato `KCM1`, independente das flags | R-03, R-04, R-05 |
| 3 | Criptografia do perfil (`Metadata`) e do snapshot do link (`ProfileSnapshotJson`) | R-01, R-02 |
| 4 | Apelido de login e nome do perfil criptografados em repouso, em colunas novas (`LoginProtected`, `LoginBlindIndex`, `DisplayNameProtected`), exibidos decifrados pelo backend (D-05) | R-17 |
| 5 | Ajuste de tela para o tempo de expiração do compartilhamento; Free com um único compartilhamento (novo link atualiza o mesmo registro), Pago com vários e histórico de expirados/revogados (D-09) | R-08 (parcial) |
| 6 | Snapshots imutáveis e revogação sem apagar a linha | R-07, R-08 |
| 7 | Rate limit, cabeçalhos e redação de logs | R-11 |
| 8 | Sessão e armazenamento no navegador | R-15, R-18 |
| 9 | LGPD: consentimento, exportação, retenção, RIPD, IP | R-16 |
| **10** | **Expurgo final** das colunas e caminhos legados (com pré-condições por coluna: 0 pendentes/falhos; sem backup) | R-14 e o legado de todas as ondas |

**Onda 5:** o pedido original listava as ondas "1, 2, 3, 4 e sexta"; como não havia quinta, a de expiração é a Onda 5.

**O que "login" cobre na Onda 4:** o apelido de login (`UserKink.Login`/`NormalizedLogin`, cifrado com índice cego para busca e unicidade) e o nome do perfil (`DisplayName`). O apelido e o nome do perfil são cifrados só em repouso; ao exibir, o backend decifra e devolve normalmente, pois a comunicação é HTTPS (D-05). O e-mail das contas de e-mail/senha continua só como hash, que passa a ser HMAC com pepper na Onda 1 (D-06). O identificador do login externo é da Onda 1. Senhas (BCrypt) e hashes de tokens ficam como estão.

### Decisões do usuário (08/12/2026)

| # | Decisão | Efeito nas ondas |
|---|---|---|
| D-01 | Escolha de expiração do link para **todos os planos** | O código atual bloqueia a expiração em todos os planos (`canEditShareMetadata` sempre `false`); a Onda 5 libera |
| D-05 | **Apelido `Login` e nome do perfil `DisplayName` criptografados em repouso**; ao exibir, o backend decifra e devolve normalmente (HTTPS) | Onda 4: colunas novas `LoginProtected`, `LoginBlindIndex` (HMAC com pepper para busca e unicidade) e `DisplayNameProtected`; legado intacto até a Onda 10. Valores decifrados para exibição, e os campos que carregam o apelido (claim `login` do JWT, sessão em `localStorage`, `Owner` público), continuam expostos em trânsito e na sessão |
| D-06 | **E-mail das contas de e-mail/senha** continua guardado **só como hash**, que passa a ser **HMAC-SHA256 com pepper versionado** (mesmo provedor de chaves do `sub` externo) | Onda 1: coluna nova `EmailHashPeppered`; troca preguiçosa (lazy) quando o usuário informa o e-mail, porque o e-mail em texto não está no banco. Reduz R-10 (ataque de dicionário sobre o SHA-256 sem sal). Contas dormentes com hash legado: D-03 (a confirmar) |
| D-07 | **Token de compartilhamento mantido sem hash** | A antiga Onda 6 (tokens de link só com hash) saiu, e o expurgo final não remove tokens em texto. Risco residual (R-06 e R-13): um vazamento do banco expõe os links ativos; continuam valendo a revogação, a expiração, o rate limit da rota pública e a regra de não registrar o token completo nos logs |
| D-08 | **Azure Key Vault não será implementado agora**, mas o desenho deixa fácil implementar depois | A antiga Onda 11 saiu como onda. A versão da KEK e a rotação continuam; as chaves ficam em configuração/variáveis de ambiente atrás de uma interface de provedor, e um provedor do Key Vault pode ser plugado depois por DI, sem mudar dados, schema ou formato (plano de backend, seção 2.5) |
| D-09 | **Compartilhamento por plano:** escolha de expiração para todos; **Free** = um único compartilhamento (expirado, novo link atualiza o mesmo registro: novo token e nova expiração, ou nenhuma); **Paid** = vários links, e os expirados/revogados ficam no histórico | Ondas 5 e 6. Uma tabela para os dois planos; regra de plano no serviço, sem restrição única no banco. Hoje o código insere nova linha quando o link anterior expirou |
| D-10 | **Sem backup de migração:** só o processo de migração para colunas novas com os dados criptografados ou com hash | Todas as ondas gravam em colunas novas e deixam o legado intacto até a Onda 10; jobs verificam linha a linha (`MigrationStatus`). Sem backup, as colunas legadas são o único rollback, e depois do `DROP` da Onda 10 não há recuperação do conteúdo legado |
| D-11 | Downgrade Paid → Free: o que fazer com os links do histórico | **A confirmar.** Padrão proposto: histórico somente leitura; só o link ativo mais recente continua ativo; os demais ativos são revogados sem apagar a linha |

---

## 9. Conclusão

A base é boa: o checklist já é cifrado, o e-mail é hash e as senhas usam BCrypt. As maiores lacunas são:
1. o **perfil sensível sem criptografia** (R-01, R-02);
2. a **chave única sem versão nem AAD**, com formato dependente de flags (R-03, R-04);
3. o **`sub` externo em texto puro** (R-09); o token de link em texto (R-06) foi aceito como está por decisão do usuário;
4. os **segredos versionados** (R-12);
5. o **rate limit** fraco nas rotas sensíveis (R-11).

O plano de backend trata isso com envelope encryption (DEK por registro, KEK versionada, chave atual como `v0` legado), hash HMAC do identificador do login externo, snapshots imutáveis e cifragem do apelido e do nome do perfil, sempre com migração aditiva e **sem perda de dados**.
