# Guia Passo a Passo — Variáveis de Ambiente no Azure App Service (`KinkConsentManager.API`)

Este documento descreve o passo a passo completo para configurar as variáveis de ambiente (**App Settings** e **Connection Strings**) da API **`KinkConsentManager.API`** (.NET 10) no **Azure App Service**, com base na estrutura oficial de [appsettings.json](../../backend/APIs/KinkConsentManager.API/appsettings.json) e [appsettings.Development.json](../../backend/APIs/KinkConsentManager.API/appsettings.Development.json).

> **Guias relacionados:** para consultar e baixar os arquivos de log em Windows ou Linux/Container, veja [GUIA_COLETA_LOGS_APP_SERVICE.md](../../docs/Backend/others/GUIA_COLETA_LOGS_APP_SERVICE.md). Para habilitar o login com Google OIDC (Google Cloud + Static Web App + App Service), veja [GUIA_CONFIGURACAO_GOOGLE_OIDC.md](../../docs/Features/AutenticacaoGoogle/GUIA_CONFIGURACAO_GOOGLE_OIDC.md) e [GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md](../../docs/Features/AutenticacaoGoogle/GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md).

> [!CAUTION]
> **Segurança e Governança:** todos os valores abaixo são **exemplos fictícios**. Nunca versione senhas, strings de conexão reais do Supabase, `TokenConfigurations__Secret`, `SecuritySettings__AesGcmSettings__Key`, `SmartCoreHub__NotificationDispatch__ApiKey` ou `SmartCoreHub__NotificationDispatch__CryptographyKey` no Git ou em arquivos Markdown. Em produção, prefira **Azure Key Vault References** (`@Microsoft.KeyVault(SecretUri=...)`).

---

## 1. Regra de Nomenclatura no Azure App Service (Linux vs. Windows)

No ASP.NET Core, seções aninhadas do `appsettings.json` (como `SecuritySettings` → `AesGcmSettings` → `Key`) são mapeadas por variáveis de ambiente:

| Ambiente do App Service | Separador Aceito | Recomendação |
| --- | --- | --- |
| **Linux / Container** | `__` (duplo underscore) | **Obrigatório usar `__`** (`:` não é permitido em variáveis POSIX) |
| **Windows** | `:` ou `__` | **Use `__`** para manter portabilidade entre Windows, Linux, Docker e CI/CD |

Arrays JSON (como `Cors:AllowedOrigins` e `Localization:FunctionalMessages:SupportedCultures`) são indexados a partir de `0`: `Cors__AllowedOrigins__0`, `Cors__AllowedOrigins__1`, etc.

---

## 2. Pré-requisito — Gerar Chaves Seguras (Antes de Abrir o Portal)

A API possui validação **fail-fast** no startup para dois segredos críticos:
1. **`TokenConfigurations__Secret`**: precisa ter **no mínimo 64 bytes (512 bits)** para assinatura JWT `HS512`.
2. **`SecuritySettings__AesGcmSettings__Key`**: chave simétrica **AES-256 (32 bytes em Base64)** exigida quando `ChecklistProtection__EnableCryptography=true`.

### Gerar via PowerShell (Windows)

```powershell
# 1) TokenConfigurations__Secret (96 bytes em Base64 — > 64 bytes para HS512)
$jwtBytes = New-Object byte[] 96
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($jwtBytes)
Write-Output "TokenConfigurations__Secret=$([Convert]::ToBase64String($jwtBytes))"

# 2) SecuritySettings__AesGcmSettings__Key (32 bytes = 256 bits em Base64 para AES-256-GCM)
$aesBytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($aesBytes)
Write-Output "SecuritySettings__AesGcmSettings__Key=$([Convert]::ToBase64String($aesBytes))"
```

### Gerar via Bash / OpenSSL (Linux/macOS)

```bash
# 1) TokenConfigurations__Secret (96 bytes em Base64)
echo "TokenConfigurations__Secret=$(openssl rand -base64 96 | tr -d '\n')"

# 2) SecuritySettings__AesGcmSettings__Key (32 bytes = 256 bits em Base64)
echo "SecuritySettings__AesGcmSettings__Key=$(openssl rand -base64 32 | tr -d '\n')"
```

> [!WARNING]
> **Guarde a chave `SecuritySettings__AesGcmSettings__Key` em cofre seguro (ex.: Azure Key Vault).** Caso essa chave seja alterada ou perdida sem rotação planejada, os checklists já salvos e criptografados em `kink_consent."UserKinkCheclists"` não poderão ser descriptografados.

---

## 3. Passo a Passo no Portal do Azure

1. Acesse o **[Portal do Azure](https://portal.azure.com)** e abra o recurso **App Service** da `KinkConsentManager.API`.
2. No menu lateral esquerdo, expanda **Settings** (Configurações) e clique em **Environment variables** (Variáveis de ambiente).
3. Na aba **App settings** (Configurações de aplicativo):
   - Clique em **+ Add** (Adicionar) para cada variável das tabelas da **Seção 4** (obrigatórias e, se desejado, opcionais).
   - Para cargas rápidas em lote, você também pode clicar em **Advanced edit** (Edição avançada) e colar o JSON de lote (veja modelo na **Seção 5**).
   - Se estiver usando **Deployment Slots** (ex.: `staging` → `production`), marque **Deployment slot setting** apenas para variáveis específicas de cada slot (como `ASPNETCORE_ENVIRONMENT`, `ConnectionStrings__DefaultConnection`, `Cors__AllowedOrigins__0`, `ApplicationUrls__FrontendPublicBaseUrl`, `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` e `SmartCoreHub__NotificationDispatch__ApiKey`).
4. *(Alternativa para a string de conexão)* Caso prefira configurar o banco na aba **Connection strings** (Cadeias de conexão) em vez de `App settings`:
   - Clique em **+ Add** → **Name**: `DefaultConnection`, **Value**: string de conexão PostgreSQL do Supabase, **Type**: `PostgreSQL` (ou `Custom`).
   - *Obs.:* configurar `ConnectionStrings__DefaultConnection` diretamente em **App settings** também funciona de forma idêntica no .NET 10.
5. Clique em **Apply** (Aplicar) e depois em **Confirm** (Confirmar) — o App Service reiniciará automaticamente com as novas variáveis.
6. Acompanhe o log de inicialização em **Monitoring → Log stream** para validar o boot sem erros.

---

## 4. Tabelas de Variáveis de Ambiente

> [!TIP]
> No **App Service Windows**, o Azure aceita tanto dois pontos (`:`) quanto duplo underscore (`__`). No **App Service Linux / Container**, apenas `__` é aceito. A coluna **Nome Universal Recomendado** usa `__` porque funciona de forma idêntica em **Windows, Linux, Containers e Azure CLI**.

### 4.1. Obrigatórias para Produção (Sem valor padrão no `appsettings.json` ou exigem ajuste de ambiente)

Estas variáveis **precisam** ser definidas no App Service para a API subir, conectar ao Supabase, emitir tokens JWT, criptografar os checklists, aceitar requisições do domínio real do frontend e despachar os e-mails de ativação de conta e recuperação de senha:

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `ASPNETCORE_ENVIRONMENT` | `ASPNETCORE_ENVIRONMENT` | `ASPNETCORE_ENVIRONMENT` | `Production` | Sim | Define o ambiente ASP.NET Core ativo (desativa carregamento de `appsettings.Development.json`). |
| `ConnectionStrings:DefaultConnection` | `ConnectionStrings__DefaultConnection` | `ConnectionStrings__DefaultConnection` | `Host=aws-0-sa-east-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.<PROJECT_REF>;Password=<SENHA_FORTE_SUPABASE>;SSL Mode=Require;Trust Server Certificate=true` | Sim | String de conexão PostgreSQL/Supabase. Pode ser informada aqui ou na aba *Connection strings* com o nome `DefaultConnection`. |
| `TokenConfigurations:Secret` | `TokenConfigurations__Secret` | `TokenConfigurations__Secret` | `<CHAVE_ALEATORIA_BASE64_COM_NO_MINIMO_64_BYTES>` | Sim | Segredo simétrico HS512 para assinatura JWT (**mínimo 64 bytes**; a API falha no startup se estiver ausente ou menor). |
| `SecuritySettings:AesGcmSettings:Key` | `SecuritySettings__AesGcmSettings__Key` | `SecuritySettings__AesGcmSettings__Key` | `<CHAVE_AES256_32_BYTES_EM_BASE64>` | Sim* | Chave AES-256-GCM usada pelo `SmartCoreHub.Core.SDK` para criptografar `AnswersJson`. *Obrigatória quando `EnableCryptography=true` (padrão).* |
| `Cors:AllowedOrigins:0` | `Cors__AllowedOrigins__0` | `Cors__AllowedOrigins__0` | `https://kinkconsentmanager.com` | Sim | Origem principal do frontend Angular em produção autorizada no CORS (sobrescreve `http://localhost:4200`). Cadastre o domínio principal (`https://kinkconsentmanager.com`) e adicione origens extras em `:1` / `:2`. |
| `Cors:AllowedOrigins:1` | `Cors__AllowedOrigins__1` | `Cors__AllowedOrigins__1` | `https://www.kinkconsentmanager.com` | Não | Origem adicional opcional no CORS (adicione `:2`/`__2`, `:3`/`__3`, etc. conforme necessário — ex.: `https://witty-stone-02b80c910.6.azurestaticapps.net`). |
| `ApplicationUrls:FrontendPublicBaseUrl` | `ApplicationUrls__FrontendPublicBaseUrl` | `ApplicationUrls__FrontendPublicBaseUrl` | `https://kinkconsentmanager.com` | Sim | URL pública HTTPS do frontend (sem barra final) usada para montar o link de ativação (`{base}{FrontendActivationPath}?token=...`), o `UrlLogin` (`{base}/signin`) nos e-mails e o redirecionamento pós-login social (`{base}/signin#ext_code=...`). Sobrescreve `http://localhost:4200`; sem ela nenhum e-mail é despachado. |
| `SmartCoreHub:NotificationDispatch:ServiceEndpointUrl` | `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` | `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` | `https://notifications.seudominio.com` | Sim (e-mail) | URL absoluta do endpoint (`ServiceEndpointUrl`) da API de despacho de notificações do SmartCoreHub. Sem `ServiceEndpointUrl` + `ApiKey`, a API usa `NullNotificationDispatchClient` e nenhum e-mail é enviado (ver §4.6.1). |
| `SmartCoreHub:NotificationDispatch:ApiKey` | `SmartCoreHub__NotificationDispatch__ApiKey` | `SmartCoreHub__NotificationDispatch__ApiKey` | `<API_KEY_DO_SMARTCOREHUB>` | Sim (e-mail) | **Segredo.** API Key enviada pelo SDK no header `X-Auth-Token` (exige escopo de notificações `read+write` na aplicação no SmartCoreHub; prefira Key Vault Reference, ver §5.2). |

---

### 4.2. Proteção do Checklist (`SecuritySettings` e `ChecklistProtection`)

Já vêm configuradas com os valores padrão recomendados no [appsettings.json](../../backend/APIs/KinkConsentManager.API/appsettings.json) (**compressão Zstandard + criptografia AES-256-GCM ativadas**). Só é necessário cadastrá-las no App Service caso queira sobrescrever o padrão em runtime (por exemplo, desativar apenas compressão ou apenas criptografia):

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `SecuritySettings:CryptoType` | `SecuritySettings__CryptoType` | `SecuritySettings__CryptoType` | `AesGcm` | Não | Provedor padrão do `CryptoService` do `SmartCoreHub.Core.SDK` (`AesGcm`, `Aes`, `Rsa`, `Base64`, `None`). |
| `ChecklistProtection:EnableCompress` | `ChecklistProtection__EnableCompress` | `ChecklistProtection__EnableCompress` | `true` | Não | Flag modular para habilitar/desabilitar a compressão do JSON antes do armazenamento. |
| `ChecklistProtection:EnableCryptography` | `ChecklistProtection__EnableCryptography` | `ChecklistProtection__EnableCryptography` | `true` | Não | Flag modular para habilitar/desabilitar a criptografia do payload antes do armazenamento. |
| `ChecklistProtection:CryptoAlgorithm` | `ChecklistProtection__CryptoAlgorithm` | `ChecklistProtection__CryptoAlgorithm` | `AesGcm` | Não | Algoritmo de criptografia aplicado ao checklist (`AesGcm` recomendado — AEAD com integridade e confidencialidade). |
| `Compression:Algorithm` | `Compression__Algorithm` | `Compression__Algorithm` | `Zstd` | Não | **Definição única** do algoritmo de compressão da aplicação inteira (`AnswersJson` do checklist, `Metadata` do perfil e `ProfileSnapshotJson` do share): `Zstd`, `Brotli`, `GZip`, `None`. Os payloads não gravam o algoritmo — trocar com dados existentes exige migração. |
| `Compression:Level` | `Compression__Level` | `Compression__Level` | `Optimal` | Não | Nível de compressão global (`Optimal`, `Fastest`, `SmallestSize`, `NoCompression`). |

---

### 4.3. Cache do SDK e Share Público (`CacheConfig`, `ChecklistSharing:Cache` e `ChecklistSharing:MultiTierCache`)

Usadas por `AddSdkCachingFromConfiguration` (`ICacheService` / provider **Memory** e L2 **Redis** TCP/TLS) e pelo serviço dedicado `ISharedChecklistCacheService`. O repositório EF não acessa cache. Para o passo a passo completo do modo em 2 níveis (L1 + L2), veja [GUIA_APP_SERVICE_CACHE_MULTITIER.md](../../docs/Features/CacheResilienteCompartilhamento/GUIA_APP_SERVICE_CACHE_MULTITIER.md).

> **Pré-configuração fixa nos JSONs (v0.6):** os parâmetros não sensíveis (`CacheConfig:KeyPrefix`, TTLs fixos de L1 `300s` e L2 `3600s`, timeouts Polly, circuit breaker, `Protection:Compression = 3` / `Zstd`, `MinBytesToCompress = 1024`, `Protection:CryptographyType = 2` / `AesGcm`, `L2Distributed:Enabled = true`, `Provider = Redis`) ficam fixos em `appsettings.json` e `appsettings.Development.json`. É **obrigatório** cadastrar no App Service apenas os 2 segredos abaixo (`CacheConfig__ProviderOptions__Redis__ConnectionString` com `rediss://` e `MultiTierCache__Defaults__Protection__CryptographyKey`).
>
> **Interruptores gerais:** `MultiTierCache__Defaults__Enabled=false` desliga todos os perfis; `MultiTierCache__Defaults__L2Distributed__Enabled=false` desliga o L2 de todos. Nenhum perfil nem chave legada religa. Para religar o L2, usar novo `CacheConfig:KeyPrefix` ou limpar o Redis.
>
> **Chave do cache:** o nome recomendado é `MultiTierCache__Defaults__Protection__CryptographyKey`. As variáveis `ChecklistSharing__MultiTierCache__*` são legadas, valem só para o compartilhamento e prevalecem quando definidas (D1). Ao trocar a chave, remova `ChecklistSharing__MultiTierCache__Protection__CryptographyKey`; senão a nova não vale e a API registra um aviso na subida. O perfil de login (`AuthIdentityLookup`, ligado por padrão) não lê a chave legada.

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `CacheConfig:Enabled` | `CacheConfig__Enabled` | `CacheConfig__Enabled` | `true` | Não | Interruptor global pré-configurado como `true` no JSON. Quando `false`, desliga L1 e L2 do compartilhamento (`SharedChecklistMultiTierCacheConfigurationResolver`). |
| `CacheConfig:Provider` | `CacheConfig__Provider` | `CacheConfig__Provider` | `Memory` | Não | Provedor padrão do SDK (`Memory`). |
| `CacheConfig:KeyPrefix` | `CacheConfig__KeyPrefix` | `CacheConfig__KeyPrefix` | `kcm` | Não | Prefixo das chaves no Redis (o SDK concatena `:` automaticamente, gerando `kcm:share:v3:{hash}`). |
| `CacheConfig:FallbackToMemoryOnConnectionFailure` | `CacheConfig__FallbackToMemoryOnConnectionFailure` | `CacheConfig__FallbackToMemoryOnConnectionFailure` | `true` | Não | Opção default mantida no JSON (a resiliência efetiva do compartilhamento é feita via Polly + degradação no `SharedChecklistCacheService`). |
| `CacheConfig:DefaultEntryOptions:AbsoluteExpirationRelativeToNow` | `CacheConfig__DefaultEntryOptions__AbsoluteExpirationRelativeToNow` | `CacheConfig__DefaultEntryOptions__AbsoluteExpirationRelativeToNow` | `00:05:00` | Não | TTL padrão global do SDK (`TimeSpan`). Sem compressão/cifra aqui (proteção única é em `Protection`). |
| `CacheConfig:DefaultEntryOptions:TimeoutSeconds` | `CacheConfig__DefaultEntryOptions__TimeoutSeconds` | `CacheConfig__DefaultEntryOptions__TimeoutSeconds` | `2` | Não | Timeout padrão do SDK em segundos. |
| `CacheConfig:Logging:Enabled` | `CacheConfig__Logging__Enabled` | `CacheConfig__Logging__Enabled` | `false` | Não | Mantém o log interno de chaves do SDK desligado (os logs estruturados sem token são emitidos pelo `SharedChecklistCacheService`). |
| `CacheConfig:ProviderOptions:Redis:ConnectionString` | `CacheConfig__ProviderOptions__Redis__ConnectionString` | `CacheConfig__ProviderOptions__Redis__ConnectionString` | `@Microsoft.KeyVault(...)` | **Sim** (para ligar L2) | **Segredo.** Connection string Redis TCP com TLS obrigatório: URI só `rediss://` (Upstash); formato clássico com `ssl=True`. Não usar REST (`CustomDistributed`): `CustomDistributed:ConnectionString` deve ficar vazia e `SslScheme` vazio ou `rediss`, senão o L2 é desligado. |
| `ChecklistSharing:Cache:Enabled` | `ChecklistSharing__Cache__Enabled` | `ChecklistSharing__Cache__Enabled` | `true` | Não | **Interruptor geral:** `false` desliga L1 e L2, no modo novo e no legado (fallback em memória sem a seção `MultiTierCache`). Para religar, usar novo `CacheConfig:KeyPrefix` ou limpar o Redis. |
| `ChecklistSharing:Cache:ExpirationMinutes` | `ChecklistSharing__Cache__ExpirationMinutes` | `ChecklistSharing__Cache__ExpirationMinutes` | `5` | Não | Legado (compatibilidade): TTL absoluto em **minutos** no modo legado (padrão 5). |
| `ChecklistSharing:MultiTierCache:Enabled` | `ChecklistSharing__MultiTierCache__Enabled` | `ChecklistSharing__MultiTierCache__Enabled` | `true` | Não | Habilita o cache resiliente em 2 níveis (L1 + L2) do compartilhamento (*feature* `CacheResilienteCompartilhamento`). |
| `ChecklistSharing:MultiTierCache:Protection:Compression` | `ChecklistSharing__MultiTierCache__Protection__Compression` | `ChecklistSharing__MultiTierCache__Protection__Compression` | `3` | Não | `ECompressionType`: `0=None`, `1=Brotli`, `2=GZip`, **`3=Zstd`**. **Aceitos: `3` (Zstd) ou `0` (None)**; outro valor desliga L1 e L2. Aplicado uma única vez antes de gravar em L1 e L2. |
| `ChecklistSharing:MultiTierCache:Protection:MinBytesToCompress` | `ChecklistSharing__MultiTierCache__Protection__MinBytesToCompress` | `ChecklistSharing__MultiTierCache__Protection__MinBytesToCompress` | `1024` | Não | Limiar (bytes) para acionar compressão em `Protection`. |
| `ChecklistSharing:MultiTierCache:Protection:CryptographyType` | `ChecklistSharing__MultiTierCache__Protection__CryptographyType` | `ChecklistSharing__MultiTierCache__Protection__CryptographyType` | `2` | Não | `ECryptoServiceType`: `0=Aes`, `1=Rsa`, **`2=AesGcm`**, `3=Base64`, `4=None`.. **Aceito: somente `2` (AesGcm)**; outro valor desliga L1 e L2. |
| `MultiTierCache:Defaults:Enabled` | `MultiTierCache__Defaults__Enabled` | `MultiTierCache__Defaults__Enabled` | `true` | Não | Interruptor geral: `false` desliga todos os perfis de cache. |
| `MultiTierCache:Defaults:L2Distributed:Enabled` | `MultiTierCache__Defaults__L2Distributed__Enabled` | `MultiTierCache__Defaults__L2Distributed__Enabled` | `true` | Não | `false` desliga o L2 de todos os perfis. |
| `MultiTierCache:Defaults:Protection:CryptographyKey` | `MultiTierCache__Defaults__Protection__CryptographyKey` | `MultiTierCache__Defaults__Protection__CryptographyKey` | `@Microsoft.KeyVault(...)` | **Sim** | **Segredo exclusivo do cache** (exatos 32 bytes em Base64). Sem chave válida, L1 e L2 ficam desligados (API sobe). A legada `ChecklistSharing:MultiTierCache:Protection:CryptographyKey`, se definida, prevalece no compartilhamento. |
| `ChecklistSharing:MultiTierCache:L1Memory:Enabled` | `ChecklistSharing__MultiTierCache__L1Memory__Enabled` | `ChecklistSharing__MultiTierCache__L1Memory__Enabled` | `true` | Não | Ativa a camada L1 em memória local. |
| `ChecklistSharing:MultiTierCache:L1Memory:ExpirationSeconds` | `ChecklistSharing__MultiTierCache__L1Memory__ExpirationSeconds` | `ChecklistSharing__MultiTierCache__L1Memory__ExpirationSeconds` | `300` | Não | Tempo fixo (s) em RAM, igual para todos os links (5 min). |
| `ChecklistSharing:MultiTierCache:L2Distributed:Enabled` | `ChecklistSharing__MultiTierCache__L2Distributed__Enabled` | `ChecklistSharing__MultiTierCache__L2Distributed__Enabled` | `true` | Não | Liga a camada L2 distribuída (já fixa como `true` no `appsettings.json`). |
| `ChecklistSharing:MultiTierCache:L2Distributed:Provider` | `ChecklistSharing__MultiTierCache__L2Distributed__Provider` | `ChecklistSharing__MultiTierCache__L2Distributed__Provider` | `Redis` | Não | Provedor L2 suportado (`Redis` TCP com TLS). |
| `ChecklistSharing:MultiTierCache:L2Distributed:ExpirationSeconds` | `ChecklistSharing__MultiTierCache__L2Distributed__ExpirationSeconds` | `ChecklistSharing__MultiTierCache__L2Distributed__ExpirationSeconds` | `3600` | Não | Tempo fixo (s) no L2, igual para todos os links (60 min). |
| `ChecklistSharing:MultiTierCache:L2Distributed:ReadTimeoutMilliseconds` | `ChecklistSharing__MultiTierCache__L2Distributed__ReadTimeoutMilliseconds` | `ChecklistSharing__MultiTierCache__L2Distributed__ReadTimeoutMilliseconds` | `300` | Não | Timeout pessimista Polly (ms) de leitura no L2. |
| `ChecklistSharing:MultiTierCache:L2Distributed:WriteTimeoutMilliseconds` | `ChecklistSharing__MultiTierCache__L2Distributed__WriteTimeoutMilliseconds` | `ChecklistSharing__MultiTierCache__L2Distributed__WriteTimeoutMilliseconds` | `1000` | Não | Timeout pessimista Polly (ms) de escrita e remoção no L2. |
| `ChecklistSharing:MultiTierCache:L2Distributed:CircuitBreakerFailureThreshold` | `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerFailureThreshold` | `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerFailureThreshold` | `3` | Não | Falhas seguidas para abrir o circuit breaker compartilhado de leitura/escrita do L2. |
| `ChecklistSharing:MultiTierCache:L2Distributed:CircuitBreakerBreakDurationSeconds` | `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerBreakDurationSeconds` | `ChecklistSharing__MultiTierCache__L2Distributed__CircuitBreakerBreakDurationSeconds` | `30` | Não | Duração (s) com o circuit breaker aberto. |

---

### 4.4. Performance (`PerformanceTuning`)

Defaults recomendados para App Service F1 / Supabase Free. Sobrescreva apenas se necessário:

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `PerformanceTuning:RateLimiting:PermitLimit` | `PerformanceTuning__RateLimiting__PermitLimit` | `PerformanceTuning__RateLimiting__PermitLimit` | `100` | Não | Limite de requisições por janela no rate limiting da API. |
| `PerformanceTuning:RateLimiting:WindowSeconds` | `PerformanceTuning__RateLimiting__WindowSeconds` | `PerformanceTuning__RateLimiting__WindowSeconds` | `60` | Não | Janela do rate limiting em segundos. |
| `PerformanceTuning:PostgreSqlPooling:MinimumPoolSize` | `PerformanceTuning__PostgreSqlPooling__MinimumPoolSize` | `PerformanceTuning__PostgreSqlPooling__MinimumPoolSize` | `0` | Não | Pool mínimo Npgsql (Supabase Free). |
| `PerformanceTuning:PostgreSqlPooling:MaximumPoolSize` | `PerformanceTuning__PostgreSqlPooling__MaximumPoolSize` | `PerformanceTuning__PostgreSqlPooling__MaximumPoolSize` | `10` | Não | Pool máximo Npgsql. |
| `PerformanceTuning:PostgreSqlPooling:ConnectionIdleLifetime` | `PerformanceTuning__PostgreSqlPooling__ConnectionIdleLifetime` | `PerformanceTuning__PostgreSqlPooling__ConnectionIdleLifetime` | `30` | Não | Idle lifetime (segundos) de conexões ociosas. |
| `PerformanceTuning:PostgreSqlPooling:ConnectionPruningInterval` | `PerformanceTuning__PostgreSqlPooling__ConnectionPruningInterval` | `PerformanceTuning__PostgreSqlPooling__ConnectionPruningInterval` | `10` | Não | Intervalo de pruning do pool (segundos). |
| `PerformanceTuning:PostgreSqlPooling:Timeout` | `PerformanceTuning__PostgreSqlPooling__Timeout` | `PerformanceTuning__PostgreSqlPooling__Timeout` | `15` | Não | Timeout de abertura de conexão (segundos). |
| `PerformanceTuning:PostgreSqlPooling:CommandTimeout` | `PerformanceTuning__PostgreSqlPooling__CommandTimeout` | `PerformanceTuning__PostgreSqlPooling__CommandTimeout` | `30` | Não | Timeout de comando SQL (segundos). |
| `PerformanceTuning:PostgreSqlPooling:ConnectionLifetimeSeconds` | `PerformanceTuning__PostgreSqlPooling__ConnectionLifetimeSeconds` | `PerformanceTuning__PostgreSqlPooling__ConnectionLifetimeSeconds` | *(omitido)* | Não | Lifetime máximo opcional da conexão no pool. |
| `PerformanceTuning:Kestrel:HttpProtocols` | `PerformanceTuning__Kestrel__HttpProtocols` | `PerformanceTuning__Kestrel__HttpProtocols` | `Http1AndHttp2` | Não | Protocolos HTTP do Kestrel (`Http1`, `Http2`, `Http1AndHttp2`). |
| `PerformanceTuning:Kestrel:MaxConcurrentConnections` | `PerformanceTuning__Kestrel__MaxConcurrentConnections` | `PerformanceTuning__Kestrel__MaxConcurrentConnections` | `10000` | Não | Limite de conexões concorrentes do Kestrel. |
| `PerformanceTuning:Kestrel:MaxConcurrentUpgradedConnections` | `PerformanceTuning__Kestrel__MaxConcurrentUpgradedConnections` | `PerformanceTuning__Kestrel__MaxConcurrentUpgradedConnections` | `10000` | Não | Limite de conexões upgraded (WebSocket etc.). |
| `PerformanceTuning:Kestrel:KeepAliveTimeoutSeconds` | `PerformanceTuning__Kestrel__KeepAliveTimeoutSeconds` | `PerformanceTuning__Kestrel__KeepAliveTimeoutSeconds` | `120` | Não | Keep-alive do Kestrel em segundos. |
| `PerformanceTuning:Kestrel:RequestHeadersTimeoutSeconds` | `PerformanceTuning__Kestrel__RequestHeadersTimeoutSeconds` | `PerformanceTuning__Kestrel__RequestHeadersTimeoutSeconds` | `30` | Não | Timeout para receber headers da requisição (segundos). |
| `PerformanceTuning:Kestrel:AddServerHeader` | `PerformanceTuning__Kestrel__AddServerHeader` | `PerformanceTuning__Kestrel__AddServerHeader` | `false` | Não | Quando `false`, omite o header `Server` nas respostas. |
| `PerformanceTuning:ThreadPool:SetMinimumThreads` | `PerformanceTuning__ThreadPool__SetMinimumThreads` | `PerformanceTuning__ThreadPool__SetMinimumThreads` | `true` | Não | Quando `true`, aplica `WorkerThreads` / `CompletionPortThreads` no startup. |
| `PerformanceTuning:ThreadPool:WorkerThreads` | `PerformanceTuning__ThreadPool__WorkerThreads` | `PerformanceTuning__ThreadPool__WorkerThreads` | `200` | Não | Threads mínimas de worker (quando `SetMinimumThreads=true`). |
| `PerformanceTuning:ThreadPool:CompletionPortThreads` | `PerformanceTuning__ThreadPool__CompletionPortThreads` | `PerformanceTuning__ThreadPool__CompletionPortThreads` | `200` | Não | Threads mínimas de I/O completion. |
| `PerformanceTuning:Json:DefaultBufferSize` | `PerformanceTuning__Json__DefaultBufferSize` | `PerformanceTuning__Json__DefaultBufferSize` | `16384` | Não | Buffer padrão de serialização JSON. |

---

### 4.5. Banco de Dados e Inicialização

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `DatabaseProvider` | `DatabaseProvider` | `DatabaseProvider` | `PostgreSQL` | Não | Provedor EF Core (`PostgreSQL` ou `INMEMORY`). |
| `Database:SkipInitialization` | `Database__SkipInitialization` | `Database__SkipInitialization` | `false` | Não | Quando `false`, aplica migrações pendentes no startup. Defina como `true` se as migrations forem executadas exclusivamente via pipeline CI/CD. |

#### 4.5.1. Resiliência de Banco e Auto-Recuperação de Startup (`SmartCoreHub.Core.SDK` ≥ `20261206.2346.0`)

Evita `HTTP 500.30` no *cold start* (App Service F1 / Supabase oscilando): o host sobe em **modo degradado** se o banco não responder, `/health` permanece `200` e `/ready` retorna `503` até o worker em segundo plano concluir as migrations. Referência: [GUIA-RESILIENCIA-AUTO-RECUPERACAO-API-CORE-SDK.md](../../../SmartCoreHub/Documentation/SmartCoreHub_Core_SDK/GUIA-RESILIENCIA-AUTO-RECUPERACAO-API-CORE-SDK.md) (repositório SmartCoreHub).

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `DatabaseResilience:EnableRetryOnFailure` | `DatabaseResilience__EnableRetryOnFailure` | `DatabaseResilience__EnableRetryOnFailure` | `true` | Não | Ativa `EnableRetryOnFailure` do Npgsql (retentativa automática em falhas transitórias). Transações explícitas usam `IExecutionStrategyTransactionExecutor.ExecuteAsync`. |
| `DatabaseResilience:MaxRetryCount` | `DatabaseResilience__MaxRetryCount` | `DatabaseResilience__MaxRetryCount` | `5` | Não | Máximo de retentativas do EF Core por comando/conexão. |
| `DatabaseResilience:MaxRetryDelaySeconds` | `DatabaseResilience__MaxRetryDelaySeconds` | `DatabaseResilience__MaxRetryDelaySeconds` | `10` | Não | Atraso máximo (s) entre retentativas do EF Core. |
| `StartupResilience:DatabaseMaxRetryAttempts` | `StartupResilience__DatabaseMaxRetryAttempts` | `StartupResilience__DatabaseMaxRetryAttempts` | `3` | Não | Tentativas síncronas de migrations no startup. |
| `StartupResilience:DatabaseRetryBaseDelaySeconds` | `StartupResilience__DatabaseRetryBaseDelaySeconds` | `StartupResilience__DatabaseRetryBaseDelaySeconds` | `5` | Não | Backoff linear entre tentativas no startup (`5s`, `10s`). |
| `StartupResilience:ContinueOnDatabaseInitializationFailure` | `StartupResilience__ContinueOnDatabaseInitializationFailure` | `StartupResilience__ContinueOnDatabaseInitializationFailure` | `true` | Não | Mantém o host vivo em modo degradado em vez de encerrar o processo (`500.30`). |
| `StartupResilience:BackgroundRecoveryIntervalSeconds` | `StartupResilience__BackgroundRecoveryIntervalSeconds` | `StartupResilience__BackgroundRecoveryIntervalSeconds` | `30` | Não | Intervalo (s) entre tentativas do worker de auto-recuperação. |
| `StartupResilience:BackgroundRecoveryMaxAttempts` | `StartupResilience__BackgroundRecoveryMaxAttempts` | `StartupResilience__BackgroundRecoveryMaxAttempts` | `10` | Não | Limite de tentativas em segundo plano (`0` = ilimitado). |
| `StartupResilience:IgnoreBackgroundServiceExceptions` | `StartupResilience__IgnoreBackgroundServiceExceptions` | `StartupResilience__IgnoreBackgroundServiceExceptions` | `true` | Não | `BackgroundServiceExceptionBehavior.Ignore`: exceção em `BackgroundService` não derruba o host. |

---

### 4.6. Autenticação JWT (`TokenConfigurations`) — Ajustes Opcionais

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `TokenConfigurations:Issuer` | `TokenConfigurations__Issuer` | `TokenConfigurations__Issuer` | `KinkConsentManager.API` | Não | Emissor (`iss`) gravado e validado nos tokens JWT. |
| `TokenConfigurations:Audience` | `TokenConfigurations__Audience` | `TokenConfigurations__Audience` | `KinkConsentManager.Client` | Não | Audiência (`aud`) validada nos tokens JWT. |
| `TokenConfigurations:Minutes` | `TokenConfigurations__Minutes` | `TokenConfigurations__Minutes` | `60` | Não | Tempo de expiração do *Access Token* em minutos. |
| `TokenConfigurations:DaysToExpiry` | `TokenConfigurations__DaysToExpiry` | `TokenConfigurations__DaysToExpiry` | `7` | Não | Tempo de expiração do *Refresh Token* em dias. |

---

### 4.6.1. Ativação de Conta, Recuperação de Senha e Despacho de E-mail (SmartCoreHub Notification Dispatch)

O cadastro cria a conta **inativa** e enfileira o e-mail de ativação (`kcm_UserRegisteredWelcome`); a recuperação de senha envia uma senha temporária (`kcm_UserPasswordRecovery`) e, ao concluir a troca definitiva em `POST /api/v1/auth/password/reset`, enfileira o e-mail de confirmação (`kcm_PasswordChangedConfirmation`). O e-mail do usuário nunca é persistido nem logado (apenas `EmailHash`).

> **Importante:** o `SmartCoreHub:NotificationDispatch` só é registrado quando **`ServiceEndpointUrl` e `ApiKey` estão ambos preenchidos** (caso contrário a API registra `NullNotificationDispatchClient` e sobe normalmente, mas **nenhum e-mail é enviado** — o despacho falha de forma silenciosa com aviso em log, sem dados sensíveis, impedindo a ativação de novas contas). Além disso, os templates `kcm_UserRegisteredWelcome`, `kcm_UserPasswordRecovery` e `kcm_PasswordChangedConfirmation` devem estar ativos no SmartCoreHub para uma `ApiKey` com escopo de notificações `read+write`.

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `ApplicationUrls:FrontendPublicBaseUrl` | `ApplicationUrls__FrontendPublicBaseUrl` | `ApplicationUrls__FrontendPublicBaseUrl` | `https://kinkconsentmanager.com` | Sim (produção) | URL pública do frontend (sem barra final) — domínio principal `https://kinkconsentmanager.com` (ou URL do Static Web Apps / App Service). Base do link de ativação (`{base}{FrontendActivationPath}?token=...`), do `UrlLogin` (`{base}/signin`) e do retorno do callback Google em modo redirect (`{base}/signin#ext_code=...`). Sem ela, nenhum e-mail é enviado. |
| `AccountActivation:LinkExpirationHours` | `AccountActivation__LinkExpirationHours` | `AccountActivation__LinkExpirationHours` | `24` | Não | Validade do link de ativação, em horas (o template recebe `ExpiryLabel` formatado em minutos/horas/dias, ex.: `1 dia`, e `ExpiryMinutes` = horas × 60). |
| `AccountActivation:FrontendActivationPath` | `AccountActivation__FrontendActivationPath` | `AccountActivation__FrontendActivationPath` | `/auth/activate` | Não | Rota do frontend que recebe `?token=` e chama `POST /api/v1/auth/activate`. |
| `AccountActivation:TemplateKey` | `AccountActivation__TemplateKey` | `AccountActivation__TemplateKey` | `kcm_UserRegisteredWelcome` | Não | TemplateKey do e-mail de ativação (variáveis: `AppName`, `UserName`, `ActivationUrl`, `ExpiryLabel`, `ExpiryMinutes`). |
| `PasswordRecovery:TemporaryPasswordExpirationMinutes` | `PasswordRecovery__TemporaryPasswordExpirationMinutes` | `PasswordRecovery__TemporaryPasswordExpirationMinutes` | `30` | Não | Validade da senha temporária, em minutos. |
| `PasswordRecovery:TemporaryPasswordLength` | `PasswordRecovery__TemporaryPasswordLength` | `PasswordRecovery__TemporaryPasswordLength` | `16` | Não | Tamanho da senha temporária (mínimo 8, máximo 100). |
| `PasswordRecovery:TemplateKey` | `PasswordRecovery__TemplateKey` | `PasswordRecovery__TemplateKey` | `kcm_UserPasswordRecovery` | Não | TemplateKey do e-mail de recuperação (variáveis: `AppName`, `Year`, `Login`, `SenhaTemporaria`, `UrlLogin`, `ExpiryLabel`, `ExpiryMinutes`). |
| `PasswordRecovery:PasswordChangedTemplateKey` | `PasswordRecovery__PasswordChangedTemplateKey` | `PasswordRecovery__PasswordChangedTemplateKey` | `kcm_PasswordChangedConfirmation` | Não | TemplateKey do e-mail de confirmação após troca de senha em `POST /api/v1/auth/password/reset` (variáveis: `AppName`, `Year`, `UserName`, `ChangedAt`, `IpAddress`, `SupportEmail`). |
| `PasswordRecovery:SupportEmail` | `PasswordRecovery__SupportEmail` | `PasswordRecovery__SupportEmail` | `support@kinkconsentmanager.local` | Não | E-mail de suporte exibido no template `kcm_PasswordChangedConfirmation`. |
| `SmartCoreHub:NotificationDispatch:ServiceEndpointUrl` | `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` | `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` | `https://notifications.seudominio.com` | Sim (para enviar e-mails) | URL absoluta do endpoint (`ServiceEndpointUrl`) da API de despacho do SmartCoreHub. |
| `SmartCoreHub:NotificationDispatch:ApiKey` | `SmartCoreHub__NotificationDispatch__ApiKey` | `SmartCoreHub__NotificationDispatch__ApiKey` | `<API_KEY_DO_SMARTCOREHUB>` | Sim (para enviar e-mails) | **Segredo.** API Key de despacho enviada no header `X-Auth-Token` (exige escopo de notificações `read+write`; use Key Vault Reference e nunca versione). |
| `SmartCoreHub:NotificationDispatch:CryptographyType` | `SmartCoreHub__NotificationDispatch__CryptographyType` | `SmartCoreHub__NotificationDispatch__CryptographyType` | `None` | Não | Criptografia de campos protegidos suportada pelo SDK (`None`, `Aes`, `AesGcm`, `Rsa`, `Base64`). Os e-mails da conta usam proteção `Plain`. |
| `SmartCoreHub:NotificationDispatch:CryptographyKey` | `SmartCoreHub__NotificationDispatch__CryptographyKey` | `SmartCoreHub__NotificationDispatch__CryptographyKey` | `<CHAVE_SE_CryptographyType_EXIGIR>` | Condicional | **Segredo.** Obrigatória quando `CryptographyType` for `Aes`, `AesGcm` ou `Rsa` (a validação do SDK rejeita chave vazia nesses modos). |
| `SmartCoreHub:NotificationDispatch:TimeoutSeconds` | `SmartCoreHub__NotificationDispatch__TimeoutSeconds` | `SmartCoreHub__NotificationDispatch__TimeoutSeconds` | `30` | Não | Timeout do `HttpClient` de despacho, em segundos (deve ser `> 0`; padrão `30`). |

---

### 4.6.2. Formulário Público de Contato (`ContactSupport`)

Controla o envio público em `POST /api/v1/contact` e o desafio PoW (`GET /api/v1/contact/challenge`). As imagens anexadas (quando habilitadas) são validadas e recriadas **exclusivamente em memória** e incorporadas inline em base64 no e-mail — **sem** armazenamento em disco, blob ou banco.

> [!WARNING]
> **Limite de escala:** o guarda anti-duplicação (janela móvel de 3 envios/60 s), o consumo único de desafio e o teto global por hora ficam **em memória** (adequado para **1 réplica**). Antes de escalar para 2+ réplicas, migre `IContactSubmissionGuard` para Redis com operação atômica.

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `ContactSupport:RecipientEmail` | `ContactSupport__RecipientEmail` | `ContactSupport__RecipientEmail` | `support@kinkconsentmanager.com` | Não | Já definido no `appsettings.json`; configure só para usar outro destinatário. Se vazio, a API responde `503` sem expor dados. |
| `ContactSupport:TemplateKey` | `ContactSupport__TemplateKey` | `ContactSupport__TemplateKey` | `kcm_ContactSupportMessage` | Não | Template cadastrado no SmartCoreHub (`docs/others/tamplateemail/kcm_ContactSupportMessage/`). |
| `ContactSupport:EmailCultureCode` | `ContactSupport__EmailCultureCode` | `ContactSupport__EmailCultureCode` | `pt-BR` | Não | Cultura fixa do e-mail enviado à equipe (o idioma do remetente vai na variável `CultureCode`). |
| `ContactSupport:OriginHourlyLimit` | `ContactSupport__OriginHourlyLimit` | `ContactSupport__OriginHourlyLimit` | `10` | Não | Teto de envios aceitos por hora para a mesma origem (IP). Atrás de proxy, exige `ForwardedHeaders` configurado; senão todos compartilham o IP do proxy. |
| `ContactSupport:GlobalHourlyLimit` | `ContactSupport__GlobalHourlyLimit` | `ContactSupport__GlobalHourlyLimit` | `60` | Não | Teto global de envios aceitos por hora contra ataque distribuído. |
| `ContactSupport:Images:Enabled` | `ContactSupport__Images__Enabled` | `ContactSupport__Images__Enabled` | `false` | Não | Manter `false`: o e-mail segue como texto simples e o SmartCoreHub não aceita anexo. Com `true` a API não inicia. |
| `ForwardedHeaders:KnownNetworks:0` | `ForwardedHeaders__KnownNetworks__0` | `ForwardedHeaders__KnownNetworks__0` | `100.64.0.0/10` | Sim (proxy) | Sem a rede confiável do proxy, todos os visitantes compartilham o mesmo IP nos limites do contato (`5/60 s`). |

**Build do frontend:** `KCM_CONTACT_IMAGES_ENABLED` (opcional, `true`/`false`) sobrescreve `contactForm.images.enabled` (padrão `false`) em `frontend/src/app/core/config/ui-behavior.json` no momento do build. Não definir como `true` enquanto a API não entregar imagens.

---

### 4.6.3. Limpeza de Refresh Tokens (`RefreshTokenCleanup`)

Controla o purge em lotes de tokens expirados além da janela de retenção (`ExpiresAtUtc < UtcNow - RetentionDays`), disparado em *fire-and-forget* após `POST /api/v1/auth/refresh` e opcionalmente via `BackgroundService`:

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `RefreshTokenCleanup:Enabled` | `RefreshTokenCleanup__Enabled` | `RefreshTokenCleanup__Enabled` | `true` | Não | Master switch que liga/desliga o purge de refresh tokens expirados (tanto no gatilho do `RefreshToken` quanto no `HostedService`). |
| `RefreshTokenCleanup:RetentionDays` | `RefreshTokenCleanup__RetentionDays` | `RefreshTokenCleanup__RetentionDays` | `7` | Não | Dias de retenção após `ExpiresAtUtc` antes da exclusão física (`ExpiresAtUtc < UtcNow - RetentionDays`). Valores `<= 0` usam fallback `7`. |
| `RefreshTokenCleanup:BatchSize` | `RefreshTokenCleanup__BatchSize` | `RefreshTokenCleanup__BatchSize` | `500` | Não | Máximo de registros removidos por lote (`ExecuteDeleteAsync`). Valores `<= 0` usam fallback `500`. |
| `RefreshTokenCleanup:MinIntervalMinutes` | `RefreshTokenCleanup__MinIntervalMinutes` | `RefreshTokenCleanup__MinIntervalMinutes` | `60` | Não | Cooldown mínimo em minutos entre execuções disparadas via `RefreshToken` (anti-stampede). `0` desativa o cooldown; valores negativos usam fallback `60`. |
| `RefreshTokenCleanup:HostedService:Enabled` | `RefreshTokenCleanup__HostedService__Enabled` | `RefreshTokenCleanup__HostedService__Enabled` | `false` | Não | Opt-in do `BackgroundService` periódico. **Manter `false` no App Service da API** (o purge já roda em *fire-and-forget* no `POST /api/v1/auth/refresh`); habilitar apenas em Worker/WebJob dedicado. |
| `RefreshTokenCleanup:HostedService:IntervalHours` | `RefreshTokenCleanup__HostedService__IntervalHours` | `RefreshTokenCleanup__HostedService__IntervalHours` | `24` | Não | Intervalo em horas entre ciclos do `HostedService` quando habilitado. Valores `<= 0` usam fallback `24`. |
| `RefreshTokenCleanup:HostedService:InitialDelaySeconds` | `RefreshTokenCleanup__HostedService__InitialDelaySeconds` | `RefreshTokenCleanup__HostedService__InitialDelaySeconds` | `60` | Não | Atraso inicial em segundos após o start do host antes do primeiro ciclo do `HostedService` (somente quando ativo). Valores negativos usam fallback `60`. |

---

### 4.6.3. Autenticação Externa OIDC — Google (`Authentication:ExternalIdentity`), Rate Limiting (`RateLimiting:ExternalAuth`) e Proxy (`ForwardedHeaders`)

Implementada via `SmartCoreHub.Core.SDK` (≥ `20261207.303.0`) com arquitetura Zero-PII: persiste apenas o identificador imutável `sub` em `UserKinkExternalLogins` e **não** utiliza *client secret* (o Client ID é público e **deve ser o mesmo** configurado no build do frontend em `KCM_GOOGLE_CLIENT_ID`).

> **Importante:**
> - **Validação na inicialização (`ValidateOnStart`):** quando `Enabled=true`, a API valida no boot que `MetadataAddress` é HTTPS válido, `ClockSkew >= 0`, `MaxTokenLength > 0` e `SubjectClaimType` não é vazio.
> - **Rede de saída obrigatória:** o App Service precisa de HTTPS de saída para `accounts.google.com` (`.well-known/openid-configuration`) e `www.googleapis.com` (`oauth2/v3/certs`). Sem saída HTTPS, os endpoints externos retornam `503`.
> - **Origens e URIs de redirecionamento no Google Cloud Console:**
>   - **Origens JavaScript autorizadas:** `https://kinkconsentmanager.com`, `https://www.kinkconsentmanager.com`, `https://witty-stone-02b80c910.6.azurestaticapps.net` *(e `http://localhost:4200` + `http://localhost` no client local)*.
>   - **URIs de redirecionamento autorizados (`ux_mode: 'redirect'`, padrão da UI):** `https://<HOST_DA_API>/api/v1/auth/external/google/callback` — ex.: `https://kinkconsentmanagerappapi-b7eaezc7cbhxftfb.westus2-01.azurewebsites.net/api/v1/auth/external/google/callback` *(ou `...brazilsouth-01...` conforme a região ativa do App Service)* e `https://localhost:64589/api/v1/auth/external/google/callback` no client local.
> - **Por padrão vem desabilitado (`Enabled=false`):** com `Enabled=false` ou `ClientIds` vazio, `POST /api/v1/auth/external/google` retorna `404` sem afetar o login tradicional.

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo (Padrão) | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `Authentication:ExternalIdentity:Providers:Google:Enabled` | `Authentication__ExternalIdentity__Providers__Google__Enabled` | `Authentication__ExternalIdentity__Providers__Google__Enabled` | `true` *(padrão `false`)* | Sim (Google) | Habilita a validação OIDC de ID tokens do Google. |
| `Authentication:ExternalIdentity:Providers:Google:ClientIds:0` | `Authentication__ExternalIdentity__Providers__Google__ClientIds__0` | `Authentication__ExternalIdentity__Providers__Google__ClientIds__0` | `<ID>.apps.googleusercontent.com` | Sim (Google) | Client ID OAuth Web validado na claim `aud`. Para múltiplos Client IDs (ex.: app mobile), adicione `__ClientIds__1`, `__ClientIds__2`, etc. |
| `Authentication:ExternalIdentity:Providers:Google:MetadataAddress` | `Authentication__ExternalIdentity__Providers__Google__MetadataAddress` | `Authentication__ExternalIdentity__Providers__Google__MetadataAddress` | `https://accounts.google.com/.well-known/openid-configuration` | Não | URL HTTPS de descoberta OIDC (já preenchida pelo `appsettings.json` e defaults do `AddGoogle()`). |
| `Authentication:ExternalIdentity:Providers:Google:ValidIssuers:0` | `Authentication__ExternalIdentity__Providers__Google__ValidIssuers__0` | `Authentication__ExternalIdentity__Providers__Google__ValidIssuers__0` | `accounts.google.com` | Não | Primeiro emissor aceito (`iss`). Já vem configurado por padrão (`__1` = `https://accounts.google.com`). |
| `Authentication:ExternalIdentity:Providers:Google:SubjectClaimType` | `Authentication__ExternalIdentity__Providers__Google__SubjectClaimType` | `Authentication__ExternalIdentity__Providers__Google__SubjectClaimType` | `sub` | Não | Claim usada como identificador imutável do provedor (padrão `sub`). |
| `Authentication:ExternalIdentity:Providers:Google:ClockSkew` | `Authentication__ExternalIdentity__Providers__Google__ClockSkew` | `Authentication__ExternalIdentity__Providers__Google__ClockSkew` | `00:02:00` | Não | Tolerância de relógio (`TimeSpan`) na validação de vida útil do token. |
| `Authentication:ExternalIdentity:Providers:Google:MaxTokenLength` | `Authentication__ExternalIdentity__Providers__Google__MaxTokenLength` | `Authentication__ExternalIdentity__Providers__Google__MaxTokenLength` | `4096` | Não | Tamanho máximo em caracteres aceito para o `idToken` antes do parse. |
| `Authentication:ExternalLinking:MultipleProvidersEnabled` | `Authentication__ExternalLinking__MultipleProvidersEnabled` | `Authentication__ExternalLinking__MultipleProvidersEnabled` | `false` *(padrão)* | Não | Permite a uma conta vincular mais de um provedor de login (Google e Microsoft) no perfil. Com `false`, vincular um 2º provedor retorna `403` (`Auth.ExternalMultipleLinksDisabled`); desvincular sempre é permitido. Não altera o fluxo de login. |
| `RateLimiting:Policies:0:Policy` | `RateLimiting__Policies__0__Policy` | `RateLimiting__Policies__0__Policy` | `Auth` | Não | Identificador enumerado (`ApiRateLimitPolicyType`: `Auth` ou `SharedPublic`) da primeira política na lista genérica `RateLimiting:Policies`. |
| `RateLimiting:Policies:0:Enabled` | `RateLimiting__Policies__0__Enabled` | `RateLimiting__Policies__0__Enabled` | `true` | Não | Habilita a política `Auth` nos endpoints `register`, `login`, `activate/resend`, `password/forgot` e `refresh` (Onda 7). |
| `RateLimiting:Policies:0:PermitLimit` | `RateLimiting__Policies__0__PermitLimit` | `RateLimiting__Policies__0__PermitLimit` | `10` | Não | Máximo de requisições por janela e por IP para a política `Auth` (retorna `429` + `Retry-After`). |
| `RateLimiting:Policies:0:WindowSeconds` | `RateLimiting__Policies__0__WindowSeconds` | `RateLimiting__Policies__0__WindowSeconds` | `60` | Não | Janela fixa da política `Auth`, em segundos. |
| `RateLimiting:Policies:1:Policy` | `RateLimiting__Policies__1__Policy` | `RateLimiting__Policies__1__Policy` | `SharedPublic` | Não | Identificador enumerado (`ApiRateLimitPolicyType`) da segunda política na lista genérica `RateLimiting:Policies`. |
| `RateLimiting:Policies:1:Enabled` | `RateLimiting__Policies__1__Enabled` | `RateLimiting__Policies__1__Enabled` | `true` | Não | Habilita a política `SharedPublic` em `GET /api/v1/shared-checklists/{token}` (Onda 7). |
| `RateLimiting:Policies:1:PermitLimit` | `RateLimiting__Policies__1__PermitLimit` | `RateLimiting__Policies__1__PermitLimit` | `30` | Não | Máximo de consultas por janela e por IP para a política `SharedPublic` (retorna `429` + `Retry-After`). |
| `RateLimiting:Policies:1:WindowSeconds` | `RateLimiting__Policies__1__WindowSeconds` | `RateLimiting__Policies__1__WindowSeconds` | `60` | Não | Janela fixa da política `SharedPublic`, em segundos. |
| `RateLimiting:ExternalAuth:Enabled` | `RateLimiting__ExternalAuth__Enabled` | `RateLimiting__ExternalAuth__Enabled` | `true` | Não | Habilita o rate limiting dedicado (`external-auth`) em `POST auth/external/{provider}`, `POST account/external-logins/{provider}` e `DELETE account`. |
| `RateLimiting:ExternalAuth:PermitLimit` | `RateLimiting__ExternalAuth__PermitLimit` | `RateLimiting__ExternalAuth__PermitLimit` | `10` | Não | Máximo de requisições por janela, particionado por IP do cliente (`RemoteIpAddress`). |
| `RateLimiting:ExternalAuth:WindowSeconds` | `RateLimiting__ExternalAuth__WindowSeconds` | `RateLimiting__ExternalAuth__WindowSeconds` | `60` | Não | Janela fixa do rate limiting `external-auth`, em segundos. |
| `ForwardedHeaders:KnownNetworks:0` | `ForwardedHeaders__KnownNetworks__0` | `ForwardedHeaders__KnownNetworks__0` | `<CIDR_DO_PROXY>` | Condicional | Em `Production`, o SDK só confia em proxies declarados. Configure se atrás de Front Door/Gateway ou se clientes diferentes compartilharem o mesmo balde de `429`. No Container Apps, use `100.64.0.0/10` (rede do ingress). Sem isso o OIDC da Microsoft monta `redirect_uri` em `http://`. Passo no [guia do Container App](../../docs/Features/ApiAzureContainerApps/PASSO_A_PASSO_CRIAR_PLANO_E_SERVICO_AZURE.md), seção 5.2.1. |
| `ForwardedHeaders:KnownProxies:0` | `ForwardedHeaders__KnownProxies__0` | `ForwardedHeaders__KnownProxies__0` | `<IP_DO_PROXY>` | Condicional | Alternativa por IP individual para `UseForwardedHeaders` em `Production`. |

---

### 4.7. Persistência de Chaves (`DataProtection`), Localização, Observabilidade e HTTP

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor de Exemplo | Obrigatória | Descrição |
| --- | --- | --- | --- | --- | --- |
| `DataProtection:KeysPath` | `DataProtection__KeysPath` | `DataProtection__KeysPath` | `D:\home\data-protection-keys` *(Windows)* / `/home/data-protection-keys` *(Linux)* | Recomendada | Diretório persistente no volume `/home` do App Service para manter o anel de chaves do ASP.NET Core Data Protection entre restarts e deploys. |
| `DataProtection:ApplicationName` | `DataProtection__ApplicationName` | `DataProtection__ApplicationName` | `KinkConsentManager` | Não | Nome lógico da aplicação no isolamento de chaves do Data Protection. |
| `APPLICATIONINSIGHTS_CONNECTION_STRING` | `APPLICATIONINSIGHTS_CONNECTION_STRING` | `APPLICATIONINSIGHTS_CONNECTION_STRING` | `InstrumentationKey=00000000-0000-0000-0000-000000000000;IngestionEndpoint=https://brazilsouth-1.in.applicationinsights.azure.com/` | Recomendada | Quando preenchida, habilita telemetria automática via `builder.AddApplicationInsightsIfConfigured()`. |
| `Localization:FunctionalMessages:DefaultCulture` | `Localization__FunctionalMessages__DefaultCulture` | `Localization__FunctionalMessages__DefaultCulture` | `en-US` | Não | Cultura padrão das mensagens funcionais da API (`en-US` ou `pt-BR`). |
| `Localization:FunctionalMessages:SupportedCultures:0` | `Localization__FunctionalMessages__SupportedCultures__0` | `Localization__FunctionalMessages__SupportedCultures__0` | `en-US` | Não | Primeira cultura suportada. |
| `Localization:FunctionalMessages:SupportedCultures:1` | `Localization__FunctionalMessages__SupportedCultures__1` | `Localization__FunctionalMessages__SupportedCultures__1` | `pt-BR` | Não | Segunda cultura suportada. |
| `Localization:FunctionalMessages:SupportedCultures:2` | `Localization__FunctionalMessages__SupportedCultures__2` | `Localization__FunctionalMessages__SupportedCultures__2` | `es-ES` | Não | Terceira cultura suportada. |
| `Localization:FunctionalMessages:AllowQueryCulture` | `Localization__FunctionalMessages__AllowQueryCulture` | `Localization__FunctionalMessages__AllowQueryCulture` | `true` | Não | Permite informar cultura via query string (`?culture=pt-BR`) além de `Accept-Language`. |
| `Localization:FunctionalMessages:MissingKeyBehavior` | `Localization__FunctionalMessages__MissingKeyBehavior` | `Localization__FunctionalMessages__MissingKeyBehavior` | `ReturnKey` | Não | Comportamento caso uma chave de tradução não seja encontrada. |
| `OpenApiDocumentation:Title` | `OpenApiDocumentation__Title` | `OpenApiDocumentation__Title` | `KinkConsentManager API` | Não | Título exibido no OpenAPI/Swagger. |
| `OpenApiDocumentation:Description` | `OpenApiDocumentation__Description` | `OpenApiDocumentation__Description` | `API de autenticação e sincronização em nuvem do KinkConsentManager.` | Não | Descrição exibida no OpenAPI/Swagger. |
| `OpenApiDocumentation:ContactName` | `OpenApiDocumentation__ContactName` | `OpenApiDocumentation__ContactName` | `KinkConsentManager Team` | Não | Nome de contato da documentação OpenAPI. |
| `OpenApiDocumentation:ContactEmail` | `OpenApiDocumentation__ContactEmail` | `OpenApiDocumentation__ContactEmail` | `support@seudominio.com` | Não | E-mail de contato da documentação OpenAPI. |
| `Serilog:MinimumLevel:Default` | `Serilog__MinimumLevel__Default` | `Serilog__MinimumLevel__Default` | `Information` | Não | Nível mínimo global de logs (`Information`, `Warning`, `Error`). |
| `Serilog:MinimumLevel:Override:Microsoft` | `Serilog__MinimumLevel__Override__Microsoft` | `Serilog__MinimumLevel__Override__Microsoft` | `Warning` | Não | Nível mínimo de logs do namespace `Microsoft`. |
| `Serilog:MinimumLevel:Override:System` | `Serilog__MinimumLevel__Override__System` | `Serilog__MinimumLevel__Override__System` | `Warning` | Não | Nível mínimo de logs do namespace `System`. |
| `Serilog:MinimumLevel:Override:Microsoft.EntityFrameworkCore.Database.Command` | `Serilog__MinimumLevel__Override__Microsoft.EntityFrameworkCore.Database.Command` | `Serilog__MinimumLevel__Override__Microsoft.EntityFrameworkCore.Database.Command` | `Error` | Não | Suprime logs verbosos de comandos SQL individuais do EF Core em produção. |
| `Serilog:MinimumLevel:Override:Microsoft.EntityFrameworkCore` | `Serilog__MinimumLevel__Override__Microsoft.EntityFrameworkCore` | `Serilog__MinimumLevel__Override__Microsoft.EntityFrameworkCore` | `Error` | Não | Evita verbosidade excessiva de queries SQL no log de produção. |
| `Serilog:WriteTo:1:Args:path` | `Serilog__WriteTo__1__Args__path` | `Serilog__WriteTo__1__Args__path` | `D:\home\LogFiles\KinkConsentManagerAPI_logs.txt` *(Windows)* / `/home/LogFiles/KinkConsentManagerAPI_logs.txt` *(Linux / Container)* | Recomendada | Redireciona os arquivos de log diários do Serilog para a pasta nativa `LogFiles` do Azure (disponível no Kudu e em `az webapp log download`). Sem esta variável, usa o padrão do `appsettings.json` (`C:/home/LogKinkConsentManagerAPI/KinkConsentManagerAPI_logs.txt`). |
| `Serilog:WriteTo:1:Args:rollingInterval` | `Serilog__WriteTo__1__Args__rollingInterval` | `Serilog__WriteTo__1__Args__rollingInterval` | `Day` | Não | Intervalo de rotação do sink File (`Day`, `Hour`, etc.). |
| `Serilog:WriteTo:1:Args:retainedFileCountLimit` | `Serilog__WriteTo__1__Args__retainedFileCountLimit` | `Serilog__WriteTo__1__Args__retainedFileCountLimit` | `7` | Não | Quantidade máxima de arquivos de log retidos. No Container App o teto pedido é de **3 dias**; use `retainedFileTimeLimit` e a limpeza do share em [LOGS_SERILOG_VOLUME_E_RETENCAO.md](../../docs/Features/ApiAzureContainerApps/LOGS_SERILOG_VOLUME_E_RETENCAO.md). |
| `Serilog:WriteTo:1:Args:retainedFileTimeLimit` | `Serilog__WriteTo__1__Args__retainedFileTimeLimit` | `Serilog__WriteTo__1__Args__retainedFileTimeLimit` | `3.00:00:00` | Sim no Container App | Apaga arquivo de log com mais de 3 dias enquanto o processo grava. Sozinho não limpa o share se a réplica estiver parada. |
| `Serilog:WriteTo:1:Args:fileSizeLimitBytes` | `Serilog__WriteTo__1__Args__fileSizeLimitBytes` | `Serilog__WriteTo__1__Args__fileSizeLimitBytes` | `10485760` | Não | Tamanho máximo por arquivo (10 MB). |
| `Serilog:WriteTo:1:Args:rollOnFileSizeLimit` | `Serilog__WriteTo__1__Args__rollOnFileSizeLimit` | `Serilog__WriteTo__1__Args__rollOnFileSizeLimit` | `true` | Não | Rotaciona também ao atingir `fileSizeLimitBytes`. |
| `WEBSITES_ENABLE_APP_SERVICE_STORAGE` | `WEBSITES_ENABLE_APP_SERVICE_STORAGE` | `WEBSITES_ENABLE_APP_SERVICE_STORAGE` | `true` | Recomendada *(Container)* | Monta o volume persistente `/home` em Web App for Containers para manter `/home/LogFiles` e `/home/data-protection-keys` entre restarts. |
| `AllowedHosts` | `AllowedHosts` | `AllowedHosts` | `api.seudominio.com` *(ou `*`)* | Não | Lista de hosts aceitos pelo `HostFilteringMiddleware` (em produção, restrinja ao domínio da API quando possível). |

---

## 5. Exemplo Pronto para Configuração via Azure CLI ou Advanced Edit

### 5.1. Via Azure CLI (`az webapp config appsettings set`)

```bash
az webapp config appsettings set \
  --resource-group "<SEU_RESOURCE_GROUP>" \
  --name "<NOME_DO_APP_SERVICE>" \
  --settings \
    ASPNETCORE_ENVIRONMENT="Production" \
    DatabaseProvider="PostgreSQL" \
    Database__SkipInitialization="false" \
    ConnectionStrings__DefaultConnection="Host=aws-0-sa-east-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.<PROJECT_REF>;Password=<SENHA_FORTE>;SSL Mode=Require;Trust Server Certificate=true" \
    TokenConfigurations__Secret="<SEGREDO_JWT_BASE64_MIN_64_BYTES>" \
    SecuritySettings__CryptoType="AesGcm" \
    SecuritySettings__AesGcmSettings__Key="<CHAVE_AES256_BASE64_32_BYTES>" \
    Cors__AllowedOrigins__0="https://kinkconsentmanager.com" \
    Cors__AllowedOrigins__1="https://www.kinkconsentmanager.com" \
    ApplicationUrls__FrontendPublicBaseUrl="https://kinkconsentmanager.com" \
    AccountActivation__LinkExpirationHours="24" \
    AccountActivation__FrontendActivationPath="/auth/activate" \
    AccountActivation__TemplateKey="kcm_UserRegisteredWelcome" \
    PasswordRecovery__TemporaryPasswordExpirationMinutes="30" \
    PasswordRecovery__TemporaryPasswordLength="16" \
    PasswordRecovery__TemplateKey="kcm_UserPasswordRecovery" \
    PasswordRecovery__PasswordChangedTemplateKey="kcm_PasswordChangedConfirmation" \
    PasswordRecovery__SupportEmail="support@kinkconsentmanager.local" \
    SmartCoreHub__NotificationDispatch__ServiceEndpointUrl="https://notifications.seudominio.com" \
    SmartCoreHub__NotificationDispatch__ApiKey="<API_KEY_DO_SMARTCOREHUB>" \
    SmartCoreHub__NotificationDispatch__CryptographyType="None" \
    SmartCoreHub__NotificationDispatch__TimeoutSeconds="30" \
    RefreshTokenCleanup__Enabled="true" \
    RefreshTokenCleanup__RetentionDays="7" \
    RefreshTokenCleanup__BatchSize="500" \
    RefreshTokenCleanup__MinIntervalMinutes="60" \
    RefreshTokenCleanup__HostedService__Enabled="false" \
    Authentication__ExternalIdentity__Providers__Google__Enabled="true" \
    Authentication__ExternalIdentity__Providers__Google__ClientIds__0="<CLIENT_ID>.apps.googleusercontent.com" \
    RateLimiting__Policies__0__Policy="Auth" \
    RateLimiting__Policies__0__Enabled="true" \
    RateLimiting__Policies__0__PermitLimit="10" \
    RateLimiting__Policies__0__WindowSeconds="60" \
    RateLimiting__Policies__1__Policy="SharedPublic" \
    RateLimiting__Policies__1__Enabled="true" \
    RateLimiting__Policies__1__PermitLimit="30" \
    RateLimiting__Policies__1__WindowSeconds="60" \
    RateLimiting__ExternalAuth__Enabled="true" \
    RateLimiting__ExternalAuth__PermitLimit="10" \
    RateLimiting__ExternalAuth__WindowSeconds="60" \
    ChecklistProtection__EnableCompress="true" \
    ChecklistProtection__EnableCryptography="true" \
    ChecklistProtection__CryptoAlgorithm="AesGcm" \
    Compression__Algorithm="Zstd" \
    Compression__Level="Optimal" \
    CacheConfig__Provider="Memory" \
    CacheConfig__KeyPrefix="kcm" \
    CacheConfig__DefaultEntryOptions__AbsoluteExpirationRelativeToNow="00:05:00" \
    CacheConfig__DefaultEntryOptions__TimeoutSeconds="2" \
    ChecklistSharing__Cache__Enabled="true" \
    ChecklistSharing__Cache__ExpirationMinutes="5" \
    # Obrigatórios para L2 (Redis TCP/TLS no Upstash); os demais parâmetros já estão fixos nos JSONs: \
    # MultiTierCache__Defaults__Protection__CryptographyKey="@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-CacheCryptoKey/)" \
    # CacheConfig__ProviderOptions__Redis__ConnectionString="@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-RedisConnectionString/)" \
    PerformanceTuning__RateLimiting__PermitLimit="100" \
    PerformanceTuning__RateLimiting__WindowSeconds="60" \
    PerformanceTuning__PostgreSqlPooling__MinimumPoolSize="0" \
    PerformanceTuning__PostgreSqlPooling__MaximumPoolSize="10" \
    DataProtection__KeysPath="/home/data-protection-keys" \
    DataProtection__ApplicationName="KinkConsentManager" \
    Serilog__WriteTo__1__Args__path="/home/LogFiles/KinkConsentManagerAPI_logs.txt" \
    WEBSITES_ENABLE_APP_SERVICE_STORAGE="true" \
    APPLICATIONINSIGHTS_CONNECTION_STRING="InstrumentationKey=<GUID>;IngestionEndpoint=https://<REGIAO>.in.applicationinsights.azure.com/"
```

> **Nota:** caso configure `SmartCoreHub__NotificationDispatch__CryptographyType` como `Aes`, `AesGcm` ou `Rsa`, inclua também `SmartCoreHub__NotificationDispatch__CryptographyKey="<CHAVE_DA_APLICACAO_NO_SMARTCOREHUB>"` (preferencialmente via Azure Key Vault Reference, conforme §5.2).

### 5.2. Modelo com Azure Key Vault References (Recomendado em Produção)

1. Habilite a **System-assigned Managed Identity** no App Service (**Settings → Identity → Status: On**).
2. No **Azure Key Vault**, conceda a permissão **Key Vault Secrets User** (RBAC) para a identidade do App Service.
3. Cadastre os segredos no Key Vault (`Kcm-DefaultConnection`, `Kcm-JwtSecret`, `Kcm-AesGcmKey`, `Kcm-NotificationDispatchApiKey` e, se aplicável, `Kcm-NotificationDispatchCryptographyKey`) e referencie-os no App Service:

| Nome (Windows) | Nome (Linux / Container) | Nome Universal Recomendado | Valor (Key Vault Reference) |
| --- | --- | --- | --- |
| `ConnectionStrings:DefaultConnection` | `ConnectionStrings__DefaultConnection` | `ConnectionStrings__DefaultConnection` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-DefaultConnection/)` |
| `TokenConfigurations:Secret` | `TokenConfigurations__Secret` | `TokenConfigurations__Secret` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-JwtSecret/)` |
| `SecuritySettings:AesGcmSettings:Key` | `SecuritySettings__AesGcmSettings__Key` | `SecuritySettings__AesGcmSettings__Key` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-AesGcmKey/)` |
| `SmartCoreHub:NotificationDispatch:ApiKey` | `SmartCoreHub__NotificationDispatch__ApiKey` | `SmartCoreHub__NotificationDispatch__ApiKey` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-NotificationDispatchApiKey/)` |
| `SmartCoreHub:NotificationDispatch:CryptographyKey` | `SmartCoreHub__NotificationDispatch__CryptographyKey` | `SmartCoreHub__NotificationDispatch__CryptographyKey` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-NotificationDispatchCryptographyKey/)` *(somente se `CryptographyType` exigir chave)* |
| `CacheConfig:ProviderOptions:Redis:ConnectionString` | `CacheConfig__ProviderOptions__Redis__ConnectionString` | `CacheConfig__ProviderOptions__Redis__ConnectionString` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-RedisConnectionString/)` *(Upstash TCP/TLS `rediss://...`)* |
| `MultiTierCache:Defaults:Protection:CryptographyKey` | `MultiTierCache__Defaults__Protection__CryptographyKey` | `MultiTierCache__Defaults__Protection__CryptographyKey` | `@Microsoft.KeyVault(SecretUri=https://<SEU-KEYVAULT>.vault.azure.net/secrets/Kcm-CacheCryptoKey/)` *(chave exclusiva do cache, 32 bytes Base64)* |

---

## 6. Checklist de Validação Pós-Configuração

1. **Log Stream sem exceção de startup:** confirme em **Monitoring → Log stream** que não há erro `TokenConfigurations:Secret is missing` nem `SecuritySettings:AesGcmSettings:Key is missing`.
2. **Conexão com Supabase:** verifique no log a mensagem `[Startup][Database] Database initialization completed successfully on attempt 1/3` (quando `Database__SkipInitialization=false`), as fases `[Startup][KinkConsentManager.API]` com tempos em ms, `Environment: Production` e ausência de `[FTL]`. Se aparecer `Continuing host startup in degraded mode`, o banco estava indisponível: acompanhe `[AutoRecovery][Database]` e confirme `GET /health` → `200` e `GET /ready` → `503` até a recuperação (depois `200` com `{"status":"ready"}`).
3. **CORS ativo:** abra o frontend em `https://kinkconsentmanager.com`, faça login e valide no DevTools que as chamadas `POST /api/v1/auth/login` e `PUT /api/v1/checklists/current` retornam `200 OK` sem bloqueio de CORS.
4. **Privacidade em repouso:** após salvar um checklist, consulte a tabela `kink_consent."UserKinkCheclists"` no Supabase e confirme que a coluna `AnswersJson` contém apenas uma string Base64 opaca (`"<base64>"`), sem respostas em texto claro.
5. **Cache de share público:** com `ChecklistSharing__Cache__Enabled=true`, a primeira chamada a `GET` do checklist compartilhado popula o cache; após revoke/regenerate/upsert, as entradas do token são removidas (chave `share:v3:{sha256}`; no modo legado, `checklist:share:v2:{token}`).
6. **Ativação de conta e despacho de e-mail:** confirme que os templates `kcm_UserRegisteredWelcome`, `kcm_UserPasswordRecovery` e `kcm_PasswordChangedConfirmation` estão ativos no SmartCoreHub e que a `ApiKey` possui escopo de notificações `read+write`. Teste `POST /api/v1/auth/register` (`201`, conta `IsActive=false`, e-mail recebido com link `{FrontendPublicBaseUrl}/auth/activate?token=...`) → `POST /api/v1/auth/activate` → login; verifique no Log Stream que não há avisos `ApplicationUrls:FrontendPublicBaseUrl is not configured` ou `Account e-mail dispatch (...) was not accepted`.
7. **Recuperação de senha por senha temporária:** teste `POST /api/v1/auth/password/forgot` (e-mail recebido com senha temporária e `UrlLogin`) → `POST /api/v1/auth/password/reset` (e-mail de confirmação `kcm_PasswordChangedConfirmation` recebido com `ChangedAt`, `IpAddress` e `SupportEmail`) → login com a nova senha (confirmando que os *refresh tokens* anteriores foram revogados).
8. **Limpeza de refresh tokens:** confirme `RefreshTokenCleanup__HostedService__Enabled=false` no App Service da API para evitar loop periódico desnecessário, mantendo o purge *fire-and-forget* ativo após `POST /api/v1/auth/refresh`.
9. **Autenticação externa Google (OIDC) e rate limiting:** com `Google__Enabled=true` e `ClientIds__0` configurado, envie `POST /api/v1/auth/external/google` com `{"idToken":"invalido"}` e confirme `401` (`Auth.ExternalTokenInvalid`, e não `404`). Valide também que a 11ª requisição rápida do mesmo IP retorna `429` sem bloquear outro IP (caso bloqueie todos os usuários, configure `ForwardedHeaders__KnownNetworks__0` / `KnownProxies__0`) e que os logs não registram `id_token`, `sub` nem e-mail.
