# Sugestões de Melhoria — `SmartCoreHub.Core.SDK` (Cache Multi-Tier Resiliente)

**Projeto de origem:** KinkConsentManager (`CacheResilienteCompartilhamento` v0.6)  
**SDK de referência:** `SmartCoreHub.Core.SDK` `20261216.2150.0` (`backend/Directory.Packages.props`)  
**Criado em:** 25/12/2026  
**Status:** Proposta para avaliação do time mantenedor do `SmartCoreHub.Core.SDK`

> Este documento consolida as lacunas e comportamentos do `SmartCoreHub.Core.SDK` que exigiram especialização local no **KinkConsentManager** ao implementar o cache resiliente em 2 níveis (L1 `Memory` + L2 `Redis` TCP/TLS). Todas as sugestões abaixo são genéricas, reutilizáveis por qualquer aplicação do ecossistema SmartCoreHub e não dependem de regras de domínio do KCM.

---

## 1. Resumo Executivo

| ID | Prioridade | Tema | Impacto principal |
|---|:---:|---|---|
| `SDK-M01` | **P1** | `CancellationToken` em `ICacheService` e `ICacheProvider` | Evita `TimeoutStrategy.Pessimistic`, tarefas abandonadas e cancelamento tardio de I/O |
| `SDK-M02` | **P1** | Orquestrador multi-tier nativo (`IMultiTierCacheService`) com Polly | Reutiliza L1→L2, promoção, circuit breaker compartilhado e remoção sem breaker |
| `SDK-M03` | **P1** | Proteção única + fast-path `byte[]` (e suporte em `MemoryCacheProvider`) | Elimina dupla cifra/compressão e ~33% de overhead Base64/JSON |
| `SDK-M04` | **P1** | Modo estrito de segurança em `CachePayloadTransformOptions` / `CryptoService` | Impede fallback silencioso de chave, derivação de chave curta e leitura de texto claro |
| `SDK-M05` | **P2** | Efetivar `CacheConfigurationDto.Enabled` e revisar opções sem efeito | Alinha contrato de configuração ao comportamento real do SDK |
| `SDK-M06` | **P2** | Segurança de transporte e redação de chaves (Redis/CustomDistributed) | Exige TLS opcional, protege chaves em logs e evita dados na URL REST |
| `SDK-M07` | **P3** | Logs estruturados por tier com `EntryId` (hash curto) e `ExceptionType` | Padroniza observabilidade sem vazar tokens, payloads ou mensagens de exceção |
| `SDK-M08` | **P2** | Atualização parcial por coluna em `IGenericRepository<T>` (`ExecuteUpdateAsync` + fallback InMemory com `ReloadAsync`) | Evita sobrescrita de colunas em corridas concorrentes (`CRC-13`/`CRC-14`) sem exigir migration |
| `SDK-M09` | **P1** *(escala)* | Implementação distribuída (`DistributedExternalRedirectCodeStore<T>`) de `IExternalRedirectCodeStore<T>` | Desbloqueia `maxReplicas > 1` para fluxos OAuth (`CRC-35`) sem depender de sticky sessions |

---

## 2. Arquitetura: Hoje (no KCM) vs. Proposta (no SDK)

```mermaid
flowchart LR
  subgraph Hoje["Hoje (lógica repetida no KCM)"]
    App1["SharedChecklistCacheService"] --> Pol1["SharedChecklistCacheResiliencePolicyRegistry"]
    App1 --> Res1["SharedChecklistMultiTierCacheConfigurationResolver"]
    App1 --> Tr1["ICachePayloadTransformService (Protect/Unprotect)"]
    App1 --> Sdk1["ICacheService (sem CancellationToken / sem L1+L2)"]
  end

  subgraph Proposta["Proposta (reutilizável no SmartCoreHub.Core.SDK)"]
    App2["SharedChecklistCacheService (só mapeamento de domínio)"] --> Sdk2["IMultiTierCacheService (L1 + L2 + Polly + Proteção Única + CancellationToken)"]
    Sdk2 --> Mem2["MemoryCacheProvider (raw byte[] + TTL)"]
    Sdk2 --> Red2["RedisCacheProvider (TLS + redação de log)"]
  end
```

---

## 3. Propostas Detalhadas

### `SDK-M01` (`P1`) — Suporte a `CancellationToken` em `ICacheService` e `ICacheProvider`

- **Situação atual verificada no SDK:** os métodos de `CacheService` (`Service/Caching/CacheService.cs`) — `TryGetAsync`, `GetAsync`, `SetAsync`, `RemoveAsync`, `ExistsAsync`, `GetOrSetAsync` — não aceitam `CancellationToken`.
- **Contorno especializado no KCM:** `SharedChecklistCacheResiliencePolicyRegistry` precisou usar `TimeoutStrategy.Pessimistic` no Polly. Quando o timeout dispara, o chamador recebe `TimeoutRejectedException`, mas a tarefa original continua rodando em segundo plano (podendo até gravar dado antigo no Redis após uma invalidação).
- **Proposta:**
  - Adicionar sobrecargas com `CancellationToken cancellationToken = default` (ou *default interface methods* para não quebrar consumidores existentes) em `ICacheService` e `ICacheProvider`.
  - Propagar o token para `HttpClient` (REST), `SemaphoreSlim.WaitAsync`, `IMemoryCache` e operações canceláveis.
- **Compatibilidade / riscos:** adicionar parâmetros opcionais como sobrecargas novas preserva compatibilidade binária e de código-fonte com consumidores `net6`/`net8`/`net10`.

---

### `SDK-M02` (`P1`) — Orquestrador Multi-Tier reutilizável (`IMultiTierCacheService`) com Polly

- **Situação atual verificada no SDK:** `ICacheService` gerencia apenas um provedor por chamada (via `AsyncLocal<ECacheProvider?>` ou parâmetro explícito). Não há camada reutilizável para L1 + L2 com promoção e política de resiliência distinta para leitura, escrita e remoção.
- **Contorno especializado no KCM:** foram criados 3 componentes completos em `Infrastructure/Caching/`:
  - `ChecklistSharingMultiTierCacheOptions`
  - `SharedChecklistMultiTierCacheConfigurationResolver`
  - `SharedChecklistCacheResiliencePolicyRegistry`
  - `SharedChecklistCacheService` (orquestração L1→L2→promoção, circuit breaker compartilhado entre leitura/escrita e remoção com 1 retry **sem** circuit breaker).
- **Proposta:**
  - Expor no SDK um `IMultiTierCacheService` (ou `AddSdkMultiTierCache<TOptions>(...)`) configurável com:
    - `L1Memory` (`Enabled`, `ExpirationSeconds`)
    - `L2Distributed` (`Enabled`, `Provider`, `ExpirationSeconds`, `ReadTimeoutMilliseconds`, `WriteTimeoutMilliseconds`, `CircuitBreakerFailureThreshold`, `CircuitBreakerBreakDurationSeconds`)
    - `Protection` (única por gravação, antes dos provedores)
  - Garantir por padrão:
    1. Leitura e escrita compartilham o mesmo `AsyncCircuitBreakerPolicy` (com callbacks `onBreak`/`onReset` para log).
    2. Remoção (`RemoveAsync`) **não** passa pelo circuit breaker, executa com `1` retry e `CancellationToken.None` opcional.
    3. Promoção L2 → L1 reaproveita o payload já protegido, sem decifrar e cifrar novamente para gravar no L1.
    4. Decifragem/descompressão ocorre **fora** do circuit breaker (erros de payload não abrem o disjuntor).
- **Compatibilidade / riscos:** totalmente aditivo; não altera o `CacheService` existente.

---

### `SDK-M03` (`P1`) — Proteção única com fast-path `byte[]` e suporte no `MemoryCacheProvider`

- **Situação atual verificada no SDK:**
  - `MemoryCacheProvider` (`Infrastructure/Caching/Providers/MemoryCacheProvider.cs`) não executa `ICachePayloadTransformService`; ignora `Compression` e `CryptographyType` de `CacheEntryOptions`.
  - `RedisCacheProvider` (`Infrastructure/Caching/Providers/Redis/RedisCacheProvider.cs:103-108, 130-134`) executa `Protect`/`Unprotect` automaticamente quando `_transformService != null`, inclusive mesclando `DefaultEntryOptions`.
  - Quando a aplicação protege o payload manualmente em um `record ProtectedCacheEntry(byte[] Payload)` para garantir proteção única em L1 + L2, o `SystemTextJsonCacheSerializer` serializa `byte[]` como string Base64 dentro de JSON (~33% de overhead adicional).
- **Contorno especializado no KCM:** `SharedChecklistCacheService` executa `Protect` uma única vez, envolve em `ProtectedCacheEntry(byte[] Payload)` e passa `Compression = None` e `CryptographyType = None` explicitamente para L1 e L2 (evitando dupla compressão/cifra no Redis).
- **Proposta:**
  - Criar fast-path no `SystemTextJsonCacheSerializer` (ou nos provedores `MemoryCacheProvider` / `RedisCacheProvider`) para valores do tipo `byte[]` / `ReadOnlyMemory<byte>`, armazenando os bytes brutos sem embrulho JSON/Base64.
  - Opcionalmente permitir uma flag explícita (ex.: `CacheEntryOptions.IsAlreadyProtected = true`) para sinalizar aos provedores que o payload não deve ser transformado novamente.
  - Opcionalmente expor suporte de `TransformService` no `MemoryCacheProvider` para apps que usam apenas L1 em containers com pouca RAM.
- **Compatibilidade / riscos:** mudança no fast-path de `byte[]` exige versão de prefixo de chave em apps que já tinham `byte[]` serializado como JSON Base64.

---

### `SDK-M04` (`P1`) — Modo estrito de segurança em `CachePayloadTransformOptions` / `CryptoService`

- **Situação atual verificada no SDK:**
  - `CachePayloadTransformService.Unprotect` (`Infrastructure/Caching/Common/CachePayloadTransformService.cs:241-242`) devolve os bytes originais quando nenhum prefixo mágico é encontrado (aceitando texto claro).
  - `CryptoService` (`Domain/Security/Cryptography/CryptoService.cs`) pode recorrer a uma chave fallback de `SecuritySettings` quando a chave explícita está vazia.
  - `AesGcmCryptoAdapter` deriva chaves curtas/texto via SHA-256 em vez de rejeitá-las quando o consumidor exige exatamente 256 bits (32 bytes).
- **Contorno especializado no KCM:**
  - `SharedChecklistMultiTierCacheConfigurationResolver.IsValidBase64Key` valida manualmente `Convert.TryFromBase64String` com exatamente 32 bytes e desliga L1/L2 (*fail-closed*) se ausente ou inválida.
  - `SharedChecklistCacheService.HasKnownEnvelope` rejeita qualquer payload que não comece com `"czm:"u8` ou `"gcm:"u8` antes de chamar `Unprotect`.
- **Proposta:**
  - Adicionar opções *opt-in* em `CachePayloadTransformOptions` (ou validator dedicado):
    - `bool RequireEnvelope` (quando `true`, lança exceção/retorna falha se o payload não tiver um envelope esperado).
    - `IReadOnlyCollection<string>? AllowedEnvelopes` (ex.: `["czm:", "gcm:"]`).
    - `bool DisallowFallbackKey` (quando `true`, nunca cai para `SecuritySettings` nem `DefaultEntryOptions`).
    - `int? RequiredKeyLengthBytes` (ex.: `32` para AES-256-GCM estrito em Base64).
- **Compatibilidade / riscos:** zero impacto em consumidores atuais quando os novos flags mantêm padrão `false`/`null`.

---

### `SDK-M05` (`P2`) — Efetivar `CacheConfigurationDto.Enabled` e revisar opções sem efeito

- **Situação atual verificada no SDK:**
  - `CacheConfigurationDto.Enabled` (`Domain/DTOs/Common/CacheConfigurationDto.cs`) não é consultado por `CacheService`.
  - `CacheConfigurationDto.FallbackToMemoryOnConnectionFailure` é declarada sem consumidor no `CacheService` / provedores.
  - `RedisOptions.InstanceName` não é lido pelo `RedisCacheProvider` (o prefixo real é `CacheConfigurationDto.KeyPrefix`, com `:` concatenado em `CacheProviderHelper.NormalizeKey`).
  - No registro de `IConnectionMultiplexer` (`SdkCachingServiceCollectionExtensions.cs:157-167`), se `CustomDistributed:ConnectionString` estiver preenchida, ela **sobrescreve** `Redis:ConnectionString` silenciosamente.
- **Contorno especializado no KCM:**
  - `SharedChecklistMultiTierCacheConfigurationResolver` verifica `CacheConfig:Enabled` manualmente para suportar o kill switch global.
  - O guia de variáveis documenta quais propriedades do SDK não têm efeito e mantém `CustomDistributed:ConnectionString` vazia.
- **Proposta:**
  - Fazer `CacheService` respeitar `CacheConfigurationDto.Enabled = false` (retornando `(false, default)` em `TryGetAsync` e no-op em `SetAsync`).
  - Marcar como `[Obsolete]` ou implementar `FallbackToMemoryOnConnectionFailure` e `RedisOptions.InstanceName` (fazendo fallback para `CacheConfig:KeyPrefix` ou vice-versa).
  - Segregar o `IConnectionMultiplexer` de `Redis` e de `CustomDistributed` (ex.: *keyed services* `.NET 8+`) para que uma connection string não mascare a outra.
- **Compatibilidade / riscos:** usar `[Obsolete]` antes de remover evita quebra de contratos existentes; keyed services são 100% aditivos.

---

### `SDK-M06` (`P2`) — Segurança de transporte e redação de chaves (Redis e CustomDistributed)

- **Situação atual verificada no SDK:**
  - `RedisCacheProvider` não possui opção declarativa para exigir TLS (`rediss://` ou `ssl=True`).
  - `RedisCacheProvider` (`:289, 300`) e `CustomDistributedCacheProvider` (`:224, 256, 276`) registram a chave normalizada em claro nos logs quando o logging está habilitado ou ocorre exceção.
  - `CustomDistributedRestCacheProvider` (`:82-87`) envia chave e valor no caminho da URL de um `GET`, expondo metadados/valores cifrados à telemetria de dependências HTTP (ex.: Application Insights).
- **Contorno especializado no KCM:**
  - `SharedChecklistMultiTierCacheConfigurationResolver.HasTlsEnabled` rejeita connection strings sem `rediss://` ou `ssl=True`.
  - Uso exclusivo de `ECacheProvider.Redis` (TCP/TLS) em vez de `CustomDistributed` REST.
  - `CacheConfig:Logging:Enabled` mantido como `false`.
- **Proposta:**
  - Adicionar `bool RequireTls` em `RedisOptions` (com helper de validação na subida).
  - Adicionar `Func<string, string>? CacheKeyLogRedactor` (default: hash SHA-256 curto de 8 chars quando configurado) em `CacheLoggingOptions`, aplicado por todos os provedores em logs de hit/miss/erro.
  - No `CustomDistributedRestCacheProvider`, evoluir o protocolo para `POST`/headers quando possível, evitando payload no path da URL.
- **Compatibilidade / riscos:** `RequireTls` e `CacheKeyLogRedactor` como *opt-in* preservam o comportamento atual; mudança de rota REST exige versionamento de endpoint.

---

### `SDK-M07` (`P3`) — Logs estruturados por tier com `EntryId` e apenas `ExceptionType`

- **Situação atual verificada no SDK:** `CacheService` registra métricas (`ICacheMetrics`), mas não emite logs estruturados padronizados com duração, nível (`L1`/`L2`), resultado (`Hit`/`Miss`/`Promote`/`Ok`/`Unreadable`), `EntryId` (hash curto) e apenas `ExceptionType` (sem `ex.Message`).
- **Contorno especializado no KCM:** `SharedChecklistCacheService` implementa `ComputeEntryId` (8 primeiros chars hex do SHA-256 do token), `LogOperation` e `LogError` com `Stopwatch` manual em cada operação.
- **Proposta:** incluir um helper/observer reutilizável (ex.: `ICacheOperationLogger` ou eventos padronizados no `IMultiTierCacheService`) que registre automaticamente esses campos sem nunca logar chave bruta, conteúdo ou mensagem da exceção (útil pois exceções de clientes Redis podem conter a chave).

---

### `SDK-M08` (`P2`) — Atualização parcial por coluna em `IGenericRepository<T>`

- **Situação atual verificada no SDK:** `GenericRepository<TEntity, TContext>.UpdateAsync` utiliza `_dbSet.Update(entity)`, marcando todas as colunas como modificadas. Em cenários concorrentes (ex.: atualização de metadados paralela à rotação de token), uma entidade carregada antes do outro commit sobrescreve colunas que não deveria tocar.
- **Contorno especializado no KCM:** `UserKinkChecklistShareRepository.UpdateMetadataAsync` (`CRC-14`) precisou implementar manualmente a bifurcação entre `ExecuteUpdateAsync` (provedor relacional, em 4 ramos explícitos para `Label`/`ExpiresAtUtc`/`UpdatedAt`) e `ChangeTracker` + `ReloadAsync` (provedor EF Core InMemory em testes).
- **Proposta:**
  - Expor em `GenericRepository<TEntity, TContext>` (e opcionalmente em `IGenericRepository<TEntity>`) um helper reutilizável de atualização parcial por coluna (ex.: `ExecutePartialUpdateAsync` ou método protegido que encapsula `IsRelational()` → `ExecuteUpdateAsync` e fallback InMemory com `ReloadAsync`).
  - Manter o comportamento de retornar `null` quando nenhuma linha for afetada, permitindo ao serviço tratar exclusão/corrida de forma consistente.
- **Compatibilidade / riscos:** método puramente aditivo; não altera o contrato nem o comportamento de `UpdateAsync`.

---

### `SDK-M09` (`P1` para escala) — `DistributedExternalRedirectCodeStore<T>`

- **Situação atual verificada no SDK:** a única implementação pronta registrada pelo KCM é `InMemoryExternalRedirectCodeStore<T>` (`WebApplicationBuilderServicesConfigure.cs:165`). Códigos temporários de redirect OAuth (Google/Microsoft) existem apenas na memória do processo.
- **Contorno especializado no KCM:** identificado na auditoria `CRC-35` como bloqueador direto para `maxReplicas > 1` no Azure Container Apps; hoje `containerapp.template.yaml` precisa permanecer em `maxReplicas: 1`.
- **Proposta:**
  - Adicionar `DistributedExternalRedirectCodeStore<T>` implementando `IExternalRedirectCodeStore<T>` sobre Redis (`ICacheService` ou `IDistributedCache`), com:
    - TTL curto configurável (ex.: 60–120 s).
    - Consumo atômico de uso único (`GETDEL` no Redis ou `Get` + `Remove` com validação).
    - Chave hasheada (SHA-256) e payload protegido via `ICachePayloadTransformService` (reaproveitando `SDK-M03`/`SDK-M04`).
- **Compatibilidade / riscos:** aditivo; apps com 1 réplica podem continuar usando `InMemoryExternalRedirectCodeStore<T>`, enquanto apps escaláveis trocam apenas o registro no DI.

---

## 4. Mapa de classes especializadas no KCM candidatas à incorporação no SDK

| Classe / trecho atual no KCM | Caminho no KCM | Nome / destino sugerido no `SmartCoreHub.Core.SDK` | O que generalizar para reuso |
|---|---|---|---|
| `ChecklistSharingMultiTierCacheOptions` | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/ChecklistSharingMultiTierCacheOptions.cs` | `MultiTierCacheOptions` (`Domain/Options/Caching/`) | Remover prefixos de seção específicos de compartilhamento |
| `SharedChecklistMultiTierCacheConfigurationResolver` | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistMultiTierCacheConfigurationResolver.cs` | `MultiTierCacheConfigurationResolver` (`Infrastructure/Caching/`) | Parametrizar `KeyPrefix`, tamanho da chave, TLS obrigatório e flags de *fail-closed* |
| `SharedChecklistCacheResiliencePolicyRegistry` | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheResiliencePolicyRegistry.cs` | `MultiTierCacheResiliencePolicyRegistry` (`Infrastructure/Caching/Resilience/`) | Tornar nomeado/genérico por instância de cache multi-tier |
| `ProtectedCacheEntry`, `HasKnownEnvelope` e fluxo único de `Protect`/`Unprotect` | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs` | `IMultiTierCacheService` / `ProtectedCacheEnvelopeHelper` | Desacoplar do DTO de checklist; aplicar fast-path `byte[]` (`SDK-M03`) e lista configurável de envelopes (`SDK-M04`) |
| `ComputeEntryId`, `LogOperation` e `LogError` com `Stopwatch` | `backend/Core/KinkConsentManager.Core/Infrastructure/Caching/SharedChecklistCacheService.cs` | `ICacheOperationLogger` (`Infrastructure/Caching/Observability/`) | Generalizar nome do cache/operação mantendo hash curto de 8 chars e apenas `ExceptionType` |
| `UpdateMetadataAsync` (`ExecuteUpdateAsync` + `ReloadAsync` InMemory) | `backend/Core/KinkConsentManager.Core/Infrastructure/Repositories/UserKinkChecklistShareRepository.cs` | Helper protegido/público em `GenericRepository<TEntity, TContext>` | Generalizar seleção de colunas em vez de campos fixos (`Label`, `ExpiresAtUtc`) |
| *(Novo para escala)* `IExternalRedirectCodeStore<T>` distribuído | `WebApplicationBuilderServicesConfigure.cs:165` *(hoje usa `InMemoryExternalRedirectCodeStore`)* | `DistributedExternalRedirectCodeStore<T>` (`Infrastructure/Security/ExternalIdentity/`) | Implementar store *one-time-use* sobre Redis com TTL curto e payload protegido |

---

## 5. Simplificação esperada no KinkConsentManager após evolução do SDK

Quando `SDK-M01` a `SDK-M09` estiverem disponíveis em uma nova versão do `SmartCoreHub.Core.SDK`, o KCM poderá:
1. Remover `SharedChecklistCacheResiliencePolicyRegistry` (substituído pelo pipeline Polly nativo do `IMultiTierCacheService`).
2. Reduzir `SharedChecklistMultiTierCacheConfigurationResolver` a apenas validação de domínio/configuração (ou removê-lo se `AddSdkMultiTierCache` cobrir *fail-closed*, TLS e kill switch).
3. Eliminar o wrapper `ProtectedCacheEntry(byte[] Payload)` e o overhead Base64/JSON no Redis e na memória L1.
4. Remover a checagem manual `HasKnownEnvelope` e `IsValidBase64Key`, delegando às opções estritas do `CachePayloadTransformOptions`.
5. Substituir `TimeoutStrategy.Pessimistic` por cancelamento cooperativo real via `CancellationToken`.
6. Simplificar `UserKinkChecklistShareRepository.UpdateMetadataAsync` reutilizando o helper genérico de atualização parcial por coluna (`SDK-M08`).
7. Substituir `InMemoryExternalRedirectCodeStore<ExternalLoginResponseDto>` por `DistributedExternalRedirectCodeStore<T>` (`SDK-M09`), removendo o principal bloqueador de código para `maxReplicas > 1`.
