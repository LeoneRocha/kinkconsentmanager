# Plano de Implementação Backend — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.1 · **Criado em:** 25/12/2026  
**Status:** Planejado, aguardando decisões do PO. **Nada implementado.**  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> Reaproveita **`SmartCoreHub.Core.SDK` `20261216.2150.0`** (`ICacheService`, `CacheEntryOptions`, `CacheConfigurationDto`, `CustomDistributedCacheProvider`, `ECacheProvider`, `ECompressionType`, `ECryptoServiceType`) e evolui o `SharedChecklistCacheService` já existente, mantendo a implementação o mais simples possível.

---

## 1. Diretrizes

1. **Evoluir, não duplicar:** manter `ISharedChecklistCacheService` / `SharedChecklistCacheService` como ponto único, evitando um segundo serviço paralelo de cache.
2. **Mínimo de classes novas:** apenas **3 peças** novas e focadas (opções, resolver enxuto e registro Polly Singleton).
3. **Ordem estrita na troca de link:** sempre `InvalidateAsync(oldToken)` **antes** de gravar o novo token; e `SetAsync(newEntity, newToken)` **após** persistir no banco.
4. **Cálculo único de TTL:** centralizado em um método auxiliar puro (`ResolveTierTtl`), testável isoladamente.
5. **Fallback seguro:** qualquer falha no L2 nunca propaga exceção ao fluxo principal.
6. **`CancellationToken` sempre como último parâmetro.**

---

## 2. Ondas

```mermaid
flowchart LR
  B0["CRC-B0 Opções, Entry e Resolver"] --> B1["CRC-B1 Polly e Service L1+L2"] --> B2["CRC-B2 Orquestração, DI e appsettings"] --> B3["CRC-B3 Testes"]
```

---

## 3. Arquivos-alvo (*proposta*)

Caminhos relativos a `backend/Core/KinkConsentManager.Core/`, salvo indicação.

| Arquivo | Alteração |
|---|---|
| `Infrastructure/Caching/ChecklistSharingMultiTierCacheOptions.cs` | **Novo** — seção `ChecklistSharing:MultiTierCache` (`Enabled`, `L1Memory`, `L2Distributed`) espelhando `LocalizationMultiTierCacheOptionsVO` sem L3 |
| `Infrastructure/Caching/SharedChecklistMultiTierCacheConfigurationResolver.cs` | **Novo** — versão simplificada de `LocalizationMultiTierCacheConfigurationResolver` (sem banco/`ApplicationId`, com fallback de `ChecklistSharing:Cache` e `ApplyRuntimeDefaults`) |
| `Infrastructure/Caching/SharedChecklistCacheResiliencePolicyRegistry.cs` | **Novo (Singleton)** — baseado em `MultiTierCacheResiliencePolicyRegistry` (`Policy.WrapAsync(CircuitBreaker, Timeout)` por tier) |
| `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Adicionar `public DateTime? ExpiresAtUtc { get; set; }` (além de `AllowPartnerExport`, já presente) |
| `Domain/Interfaces/Services/ISharedChecklistCacheService.cs` | Opcional: manter assinatura atual (`TryGetAsync`, `SetAsync`, `InvalidateAsync`) — `SetAsync` já recebe `entity` com `Shares` contendo `ExpiresAtUtc` |
| `Infrastructure/Caching/SharedChecklistCacheService.cs` | Leitura em cascata L1 → L2 (com Polly e promoção L2 → L1), validação de `ExpiresAtUtc`, escrita L1 + L2 com TTL dinâmico e invalidação L1 + L2 |
| `Service/Services/UserKinkChecklistService.cs` | Pré-aquecer/atualizar/invalidar conforme RN-01 a RN-07 (criar, regenerar, `PUT` checklist, alternar opções, `PATCH` metadados, revogar, excluir) |
| `Service/API/DI/WebApplicationBuilderServicesConfigure.cs` | Registrar opções, resolver (`Scoped` ou `Singleton`), policy registry (`Singleton`) |
| `backend/APIs/KinkConsentManager.API/appsettings.json` | Adicionar seção `ChecklistSharing:MultiTierCache` (`L2Distributed.Enabled: false`) e chaves vazias em `CacheConfig:ProviderOptions` |

> **Observação:** conferir no `SmartCoreHub.Core.SDK` `20261216.2150.0` se `Polly` já vem transitivamente no `Core` (usado pelo `MultiTierCacheResiliencePolicyRegistry`) e se `AddSdkCachingFromConfiguration` já registra `ICustomDistributedCacheProvider` e `IOptions<CacheConfigurationDto>`.

---

## 4. Detalhamento

### 4.1. CRC-B0: opções, entry e resolver enxuto

**1. `ChecklistSharingMultiTierCacheOptions`** (seção `ChecklistSharing:MultiTierCache`):

```csharp
public sealed class ChecklistSharingMultiTierCacheOptions
{
    public const string SectionName = "ChecklistSharing:MultiTierCache";

    public bool Enabled { get; set; } = true;
    public SharedChecklistL1MemoryOptions L1Memory { get; set; } = new();
    public SharedChecklistL2DistributedOptions L2Distributed { get; set; } = new();
}
```

- `L1Memory`: `Enabled` (`true`), `Provider` (`Memory`), `ExpirationSeconds` (`600`), `Compression` (`ECompressionType.Zstd` = `3`), `MinBytesToCompress` (`1024`), `CryptographyType` (`ECryptoServiceType.AesGcm` = `2`), `CryptographyKey` (`""` — fallback automático para `L2Distributed.CryptographyKey`).
- `L2Distributed`: `Enabled` (`true`), `Provider` (`CustomDistributed`), `ExpirationSeconds` (`1800`), `TimeoutMilliseconds` (`150`), `CircuitBreakerFailureThreshold` (`3`), `CircuitBreakerBreakDurationSeconds` (`30`), `Compression` (`ECompressionType.Zstd` = `3`), `MinBytesToCompress` (`1024`), `KeyPrefix` (`"kcm:share:"`), `TimeoutSeconds` (`10`), `CryptographyType` (`ECryptoServiceType.AesGcm` = `2`), `CryptographyKey` (`""`).

**2. `SharedChecklistCacheEntry`:**

- Adicionar `public DateTime? ExpiresAtUtc { get; set; }`.
- Entradas antigas sem o campo desserializam como `null` (sem erro).

**3. `SharedChecklistMultiTierCacheConfigurationResolver`:**

Segue o `BuildFromGlobalOptions()` e `ApplyL2RuntimeOverrides(...)` de `LocalizationMultiTierCacheConfigurationResolver`, porém sem consulta ao banco:

- Se `ChecklistSharing:MultiTierCache` não estiver habilitada/configurada, cai para os valores legados de `ChecklistSharing:Cache` (`ExpirationMinutes`).
- Faz fallback de `L1Memory.CryptographyKey` para `L2Distributed.CryptographyKey` quando vazia (permite manter uma única chave dedicada de cache no ambiente), e fallback de `CryptographyKey`, `KeyPrefix`, `TimeoutSeconds` e `MinBytesToCompress` a partir de `CacheConfigurationDto` (`DefaultEntryOptions` / `ProviderOptions:CustomDistributed`).
- Quando `ICustomDistributedCacheProvider` é `CustomDistributedCacheProvider`, aplica `ApplyRuntimeDefaults(...)` com as opções resolvidas do L2.

### 4.2. CRC-B1: resiliência Polly e `SharedChecklistCacheService` L1 + L2

**1. `SharedChecklistCacheResiliencePolicyRegistry` (Singleton):**

- `ConcurrentDictionary<string, IAsyncPolicy>` indexado por `"{tierName}_{timeoutMs}_{threshold}_{breakSeconds}"`.
- `Policy.WrapAsync(circuitBreakerPolicy, timeoutPolicy)` com `TimeoutStrategy.Pessimistic`.
- `onBreak` / `onReset` logando apenas o nome da camada, duração e mensagem da exceção (sem chave/token).

**2. Cálculo de TTL (`ResolveTierTtl`):**

```csharp
private static TimeSpan? ResolveTierTtl(
    DateTime? expiresAtUtc,
    int defaultExpirationSeconds,
    bool capToDefaultExpiration,
    DateTime utcNow)
{
    var defaultTtl = TimeSpan.FromSeconds(Math.Max(1, defaultExpirationSeconds));
    if (expiresAtUtc is null)
    {
        return defaultTtl;
    }

    var remaining = NormalizeUtc(expiresAtUtc.Value) - utcNow;
    if (remaining <= TimeSpan.Zero)
    {
        return null; // já expirado: não gravar (e invalidar)
    }

    return capToDefaultExpiration && remaining > defaultTtl
        ? defaultTtl
        : remaining;
}
```

- **L1 (`Memory`):** `capToDefaultExpiration: true` → `Min(L1.ExpirationSeconds, restante)`.
- **L2 (`Redis`/`CustomDistributed`):** `capToDefaultExpiration: false` → expira exatamente em `ExpiresAtUtc` quando fornecido (ou usa `L2.ExpirationSeconds` quando `null`).

**3. `CacheEntryOptions` por camada:**

- **L1 (`Memory` — comprimido e criptografado para economizar RAM no Azure Container Apps):**
  ```csharp
  new CacheEntryOptions
  {
      AbsoluteExpirationRelativeToNow = l1Ttl,
      Compression = l1.Compression,
      MinBytesToCompress = l1.MinBytesToCompress,
      CryptographyType = l1.CryptographyType,
      CryptographyKey = l1.CryptographyKey
  }
  ```
- **L2 (comprimido e criptografado com chave segregada):**
  - Por decisão do PO (25/12/2026), o envio para `CustomDistributed`/`Redis` usa `Compression = ECompressionType.Zstd` (`3`), `MinBytesToCompress = 1024` e `CryptographyType = ECryptoServiceType.AesGcm` (`2`) — **atenção:** no SDK, `ECryptoServiceType.None = 4`.
  - `CryptographyKey` deve ser **exclusiva do cache L2** (nunca reutilizar `KcmCrypto:Kek` nem `TokenConfigurations:Secret`).
  - Se algum valor de `SharedChecklistCacheEntry` passar a ser armazenado descomprimido/aberto internamente para o SDK comprimir e cifrar, garantir que o codec não aplique dupla transformação inesperada no `MapToCacheEntry`/`MapFromCacheEntry`.
  ```csharp
  new CacheEntryOptions
  {
      AbsoluteExpirationRelativeToNow = l2Ttl,
      Compression = l2.Compression,
      MinBytesToCompress = l2.MinBytesToCompress,
      CryptographyType = l2.CryptographyType,
      CryptographyKey = l2.CryptographyKey,
      KeyPrefix = l2.KeyPrefix,
      TimeoutSeconds = l2.TimeoutSeconds
  }
  ```

**4. Operações em `SharedChecklistCacheService`:**

- **`TryGetAsync(shareToken)`:**
  1. Se `L1.Enabled`: tenta `_cacheService.TryGetAsync<SharedChecklistCacheEntry>(key, L1.Provider)`. Se achou e `entry.ExpiresAtUtc` já venceu → chama `InvalidateAsync(shareToken)` e retorna `null`. Se válido → retorna `MapFromCacheEntry(entry)`.
  2. Se `L2.Enabled`: tenta via `policy.ExecuteAsync(...)` no `L2.Provider`. Se achou e `entry.ExpiresAtUtc` já venceu → chama `InvalidateAsync(shareToken)` e retorna `null`. Se válido → **promove para L1** (com TTL recalculado) e retorna `MapFromCacheEntry(entry)`.
  3. Qualquer erro (`BrokenCircuitException`, `TimeoutRejectedException`, `Exception`) no L2 é registrado como warning e retorna `null` (cai para o banco).
- **`SetAsync(entity, shareToken)`:**
  1. Localiza `share = entity.Shares.FirstOrDefault(s => s.ShareToken == shareToken)`. Se `null`, retorna.
  2. Calcula `l1Ttl` e `l2Ttl`. Se o link já estiver expirado (`remaining <= 0`), chama `InvalidateAsync(shareToken)` e retorna.
  3. Grava em paralelo (`Task.WhenAll`) nas camadas habilitadas (L2 envolvido pela policy Polly, com `try/catch` isolado para nunca quebrar a operação).
- **`InvalidateAsync(shareToken)`:**
  1. Remove em paralelo (`Task.WhenAll`) de L1 e L2 (L2 envolvido pela policy Polly, com `try/catch` isolado).

### 4.3. CRC-B2: orquestração no `UserKinkChecklistService`

Garantir o carregamento do `UserKink` (`OwnerPayloadId` / `OwnerLoginProtected`) antes de chamar `SetAsync` quando necessário, ou ler via `GetActiveWithChecklistByTokenAsync` se `entity.UserKink` for `null` no fluxo de criação/atualização:

| Fluxo em `UserKinkChecklistService` | Ação de cache |
|---|---|
| `CreateShareUnderPlanLimitsAsync` — reaproveita `latestFreeShare` | `InvalidateAsync(previousFreeToken)` **antes** do `UpdateAsync` → `SetAsync(checklistWithShare, reusedShare.ShareToken)` **depois** |
| `CreateShareUnderPlanLimitsAsync` — cria link novo | `SetAsync(checklistWithShare, createdShare.ShareToken)` **depois** do `AddAsync` |
| `RegenerateExistingShareAsync` | `InvalidateAsync(previousToken)` **antes** do `UpdateAsync` → `SetAsync(checklistWithShare, regenerated.ShareToken)` **depois** |
| `UpdateExistingShareOptionsAsync` (`IncludeProfile` / `AllowPartnerExport`) | `SetAsync(checklistWithShare, updated.ShareToken)` **depois** do `UpdateAsync` (fallback: `InvalidateAsync` se não conseguir montar snapshot) |
| `UpdateShareMetadataAsync` (`PATCH`) | Se `updated.ExpiresAtUtc <= UtcNow`: `InvalidateAsync(updated.ShareToken)`; senão `SetAsync(checklistWithShare, updated.ShareToken)` |
| `UpdateExistingChecklistAsync` (`PUT`) | Se completo e com link ativo: `SetAsync(updatedWithShare, activeShare.ShareToken)`; se vazio ou incompleto: `InvalidateAsync(activeShare.ShareToken)` (sempre após gravação confirmada, com `CancellationToken.None` no fallback) |
| `RevokeShareTokenAsync` / `DeleteCurrentAsync` / `ApplyPlanLimitReplaceOrClearAsync` | `InvalidateAsync(token)` (apaga L1 + L2) |
| `GetSharedByTokenAsync` | Mantém `TryGetAsync` → banco → `SetAsync` (checando `ExpiresAtUtc > UtcNow`) |

---

## 5. CRC-B3: testes

NUnit, padrão AAA, nomes em inglês e `// Cenário:` em português.

| Arquivo (*proposta*) | Casos |
|---|---|
| `Core.Tests/Infrastructure/SharedChecklistCacheServiceTests.cs` | BE-T01 (hit L1 sem ir a L2), BE-T02 (miss L1, hit L2, promove para L1), BE-T03 (timeout/circuit breaker no L2 cai para `null`), BE-T10 (entrada expirada invalida e retorna `null`), BE-T11 (`L1.ExpirationSeconds` limita TTL longo, L2 usa restante exato), BE-T13 (JSON antigo sem `ExpiresAtUtc`) |
| `Core.Tests/Infrastructure/SharedChecklistMultiTierCacheConfigurationResolverTests.cs` | BE-T12 (resolução de defaults, fallback legado `ChecklistSharing:Cache`, `ApplyRuntimeDefaults` no L2) |
| `Core.Tests/Service/UserKinkChecklistShareCacheLifecycleTests.cs` | BE-T04 (criar aquece L1+L2), BE-T05 (reaproveitamento apaga anterior antes), BE-T06 (regenerar apaga anterior antes e aquece novo), BE-T07 (revogar apaga L1+L2), BE-T08 (`PUT` atualiza se completo / apaga se vazio), BE-T09 (`PATCH` e opções atualizam TTL/dados), BE-T14 (logs sem token completo ou segredos) |

Validação em `backend/`:

```powershell
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

---

## 6. Publicação e rollback

1. Configurar variáveis obrigatórias do provedor L2 (`Endpoint`, `Token` ou `ConnectionString` e `CryptographyKey`) no App Service / Key Vault (com `L2Distributed:Enabled = true` já fixo no `appsettings.json`; se faltarem credenciais, o L2 falha de forma isolada e degrada para L1 + PostgreSQL).
2. Publicar a API.
3. **Rollback:** se precisar desligar o L2 em emergência, defina `ChecklistSharing__MultiTierCache__L2Distributed__Enabled = false`; o serviço continua operando apenas em L1 + PostgreSQL, sem migration nem perda de dados.

---

## 7. Riscos

| Risco | Mitigação |
|---|---|
| L2 (Upstash/Redis) fora do ar ou lento aumentar latência da API | `TimeoutMilliseconds = 150` + `CircuitBreaker` (Singleton) degradando para PostgreSQL |
| `SetAsync` no `PUT`/`POST` não ter `entity.UserKink` carregado (perder `OwnerLoginProtected`) | Helper explícito no service garantindo `entity.UserKink` preenchido (ou `InvalidateAsync` como fallback seguro) |
| L1 em uma instância ficar defasado após edição em outra instância | TTL curto no L1 (`600s` ou configurável); L2 é atualizado imediatamente |
| Consumo de RAM no L1 por links com validade longa (ex.: 90 dias) | `capToDefaultExpiration: true` no L1 (`Min(L1.ExpirationSeconds, restante)`) |
| Credenciais do L2 expostas em repositório | Campos vazios no `appsettings.json`; uso exclusivo de variáveis de ambiente / Key Vault |
