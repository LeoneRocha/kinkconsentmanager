# Levantamento Funcional e Técnico — Centralização do Cache Multi-Tier Reutilizável

**Projeto:** KinkConsentManager · **Feature futura:** `CentralizacaoMultiTierCacheReutilizavel`  
**Status:** 🟨 **Fase 1 e Fase 3 implementadas em `25/12/2026`** (motor centralizado `IResilientMultiTierCacheService` + `SharedChecklistCacheService` como wrapper fino + `IAuthIdentityCacheService` integrado ao login por senha e Google/Microsoft com throttle `LastLoginAt` de 15 min e invalidações pós-commit, **ligado por padrão** desde `25/12/2026` via `AuthIdentityLookup:Enabled = true`). O cache de login foi refeito no mesmo dia, com uma entrada por usuário: ver [o que mudou e por quê](./ALTERACOES_CACHE_LOGIN_POR_USUARIO.md). **Não publicar em produção** antes das decisões `D3`/`D6`.  
**Criado em:** 25/12/2026  
**Referências:** [CacheResilienteCompartilhamento](../CacheResilienteCompartilhamento/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Progresso da base](../CacheResilienteCompartilhamento/CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Melhorias SDK (`SDK-M01`..`SDK-M09`)](../../Improvements/MELHORIA_SMARTCOREHUB_SDK_CACHE_MULTITIER.md)

> [!NOTE]
> Este documento registra a arquitetura e o estado da implementação do motor de cache em 2 níveis (L1 `Memory` + L2 `Redis` TCP/TLS) reutilizável. As Fases 1 e 3 estão implementadas. O perfil de login está ligado por padrão. As seções 1 a 6 preservam o desenho proposto, e as chaves, os prazos e as invalidações da seção 3 foram substituídos pelo [desenho por usuário](./ALTERACOES_CACHE_LOGIN_POR_USUARIO.md).

---

## 1. Contexto e Objetivo

Com a conclusão da feature `CacheResilienteCompartilhamento` (v0.6), o KinkConsentManager já possui em produção/teste real (Upstash `rediss://`, `2,6–3,1 ms`) um conjunto completo e validado de garantias de cache resiliente em dois níveis:

- `SharedChecklistMultiTierCacheConfigurationResolver` (validação *fail-closed* da chave Base64 de 32 bytes com `CryptographicOperations.ZeroMemory`, kill switch global, TLS obrigatório e resolução L1/L2).
- `SharedChecklistCacheResiliencePolicyRegistry` (Polly 8.9.1 com circuit breaker compartilhado entre leitura/escrita, timeouts pessimistas distintos, exclusão de `OperationCanceledException` e `JsonException` do circuito, e remoção com 1 retry **sem** circuit breaker).
- `SharedChecklistCacheService` (proteção única `Zstd + AES-GCM` antes dos provedores, envelope `czm:`/`gcm:`, promoção L2→L1 sem recifrar, autocura de `Unreadable`/`JsonException` e logs estruturados `RN-27` com `EntryId` de 8 chars).

Hoje, toda essa lógica está acoplada ao domínio de compartilhamento (`UserKinkCheclist` e `shareToken`). Se novas funcionalidades — como **autenticação (login por senha e Google/Microsoft)**, leitura de perfil ou catálogo — precisarem do mesmo cache em 2 níveis, duplicar essas três classes geraria código repetido, risco de divergência de segurança e manutenção cara.

**Objetivo:** centralizar o motor genérico em um único serviço isolado (`IResilientMultiTierCacheService`) configurado por **perfis nomeados**, deixando cada feature responsável apenas por:
1. Definir o nome do perfil e sua chave lógica (sempre sem dados sensíveis em claro).
2. Mapear entre a entidade de domínio e o DTO mínimo armazenado no cache.
3. Invalidar as chaves afetadas após o commit de cada escrita relevante.

---

## 2. Arquitetura Proposta (Motor Centralizado + Perfis Nomeados)

```mermaid
flowchart LR
  subgraph Consumidores["Serviços de Domínio (só mapeamento + invalidação)"]
    Share["SharedChecklistCacheService (perfil: ChecklistSharing)"]
    Auth["AuthIdentityCacheService (futuro — perfil: AuthIdentityLookup)"]
    Other["Outros serviços futuros (perfil: CustomProfile)"]
  end

  subgraph CoreCache["Motor Centralizado (reutilizável)"]
    Svc["IResilientMultiTierCacheService"]
    Res["IMultiTierCacheProfileResolver (Defaults + Profiles)"]
    Pol["IMultiTierCacheResiliencePolicyRegistry (Polly por perfil)"]
    Obs["ICacheOperationLogger (RN-27, EntryId 8 chars)"]
  end

  subgraph Providers["Provedores via SmartCoreHub.Core.SDK"]
    L1["L1 Memory (payload já protegido)"]
    L2["L2 Redis TCP/TLS (rediss://, payload já protegido)"]
  end

  Share --> Svc
  Auth --> Svc
  Other --> Svc
  Svc --> Res
  Svc --> Pol
  Svc --> Obs
  Svc --> L1
  Svc --> L2
```

> **Relação com o `SmartCoreHub.Core.SDK`:** esta extração local no KCM segue exatamente o mesmo desenho proposto em `SDK-M02`..`SDK-M07` no documento [MELHORIA_SMARTCOREHUB_SDK_CACHE_MULTITIER.md](../../Improvements/MELHORIA_SMARTCOREHUB_SDK_CACHE_MULTITIER.md). Quando o SDK incorporar essas evoluções, o KCM poderá simplesmente trocar a implementação interna mantendo o contrato dos consumidores.

### 2.1. Contrato Genérico Sugerido

```csharp
public interface IResilientMultiTierCacheService
{
    Task<T?> TryGetAsync<T>(
        string profileName,
        string rawKeyPart,
        CancellationToken cancellationToken = default)
        where T : class;

    Task SetAsync<T>(
        string profileName,
        string rawKeyPart,
        T value,
        CancellationToken cancellationToken = default)
        where T : class;

    Task InvalidateAsync(
        string profileName,
        string rawKeyPart,
        CancellationToken cancellationToken = default);
}
```

Regras de contrato:
- `rawKeyPart` nunca é usada diretamente como chave nem gravada em log: o motor sempre aplica `SHA-256` em hexadecimal minúsculo para gerar:
  - Chave final no provedor: `"{KeyPrefix}:{KeyNamespace}:{KeyVersion}:{sha256}"` (ex.: `kcm:share:v3:{hash}`, `kcm:auth:v1:{hash}`).
  - `EntryId` para logs `RN-27`: os 8 primeiros caracteres do hash.
- `TryGetAsync<T>` nunca lança falha de infraestrutura/serialização/decifragem para o chamador — devolve `null`, loga conforme `RN-27` e executa autocura quando o payload for ilegível (`Unreadable` / `JsonException` / envelope inválido).
- `SetAsync<T>` e `InvalidateAsync` isolam falhas de L1/L2 para nunca derrubar a requisição principal.
- `InvalidateAsync` sempre usa `CancellationToken.None` internamente ao acionar o L2, com 1 nova tentativa e sem circuit breaker.

### 2.2. Modelo de Configuração (`Defaults` + `Profiles`)

```json
{
  "MultiTierCache": {
    "Defaults": {
      "Enabled": true,
      "Protection": {
        "Compression": 3,
        "MinBytesToCompress": 1024,
        "CryptographyType": 2,
        "CryptographyKey": ""
      },
      "L1Memory": {
        "Enabled": true,
        "Provider": "Memory",
        "ExpirationSeconds": 300
      },
      "L2Distributed": {
        "Enabled": true,
        "Provider": "Redis",
        "ExpirationSeconds": 3600,
        "ReadTimeoutMilliseconds": 300,
        "WriteTimeoutMilliseconds": 1000,
        "CircuitBreakerFailureThreshold": 3,
        "CircuitBreakerBreakDurationSeconds": 30
      }
    },
    "Profiles": {
      "ChecklistSharing": {
        "KeyNamespace": "share",
        "KeyVersion": "v3",
        "L1Memory": { "ExpirationSeconds": 300 },
        "L2Distributed": { "ExpirationSeconds": 3600 }
      },
      "AuthIdentityLookup": {
        "Enabled": false,
        "KeyNamespace": "auth",
        "KeyVersion": "v1",
        "L1Memory": { "Enabled": true, "ExpirationSeconds": 30 },
        "L2Distributed": { "ExpirationSeconds": 180 }
      }
    }
  }
}
```

- Cada perfil herda `Defaults` e sobrescreve apenas o que precisar (TTLs, namespaces, versão de chave ou timeouts). Pode se desligar, mas não religar o que `Defaults` desligou (seção 10).
- Chaves de cifra podem permanecer compartilhadas em `Defaults:Protection:CryptographyKey` **ou** isoladas por perfil (ex.: segredo separado para `AuthIdentityLookup`, caso o PO deseje segregação criptográfica).
- Circuit breaker isolado por `(profileName, provider)` para que uma falha de um perfil de alto volume não afete outro, ou compartilhado por `provider` quando ambos usam o mesmo cluster Redis (decisão `D2`).

### 2.3. Garantias Herdadas Integralmente da v0.6

1. **Proteção única antes dos provedores:** serializar, comprimir (`Zstd`) e cifrar (`AES-GCM`) uma única vez; passar `Compression = None` e `CryptographyType = None` ao provedor L1/L2.
2. **Envelope estrito:** aceitar apenas prefixos `czm:` e `gcm:`. Qualquer payload fora do padrão ou com `JsonException` vira `Result=Unreadable`, remove a chave do nível afetado e **não** abre o circuit breaker.
3. **Fail-closed e higiene de chave:** chave Base64 de 32 bytes validada com `CryptographicOperations.ZeroMemory` na stack. Sem chave válida, o perfil desliga L1 e L2 (nunca grava texto claro nem cai para `SecuritySettings`).
4. **TLS obrigatório no L2:** rejeitar connection strings sem `rediss://` ou `ssl=True`.
5. **Logs `RN-27`:** apenas `Operation`, `Profile`, `Level`, `Result`, `DurationMs`, `EntryId` (8 chars) e `ExceptionType` (nunca chave bruta, conteúdo, login, e-mail, hash de senha ou `ex.Message`).

---

## 3. Caso de Uso Futuro — Cache no Login (Senha e Google/Microsoft)

O objetivo do PO é **reduzir leituras repetidas ao banco nos fluxos de autenticação** (login por senha e login externo Google/Microsoft), mantendo segurança e conformidade LGPD.

### 3.1. O que PODE vs. O que NUNCA deve entrar no cache

| Categoria | Pode cachear? | Detalhes e justificativa |
|---|:---:|---|
| Lookup de identidade por `LoginBlindIndex` (login por senha) | ✅ **Sim** | DTO mínimo: `UserKinkId`, `PayloadId`, `KekVersion`, `PasswordHash`, `IsActive`, `EmailConfirmed`, `PlanTier`, `SecurityStamp`/carimbo de versão, `HasPassword`, `AcceptedTermsVersion` (sem `LoginUnProtected` se desnecessário) |
| Lookup de vínculo externo por `(Provider, ProviderKeyHash)` (Google/Microsoft) | ✅ **Sim** | DTO mínimo: `UserKinkId`, `ExternalLoginId`, `IsActive`, `PlanTier`, metadados de elegibilidade do vínculo |
| Senha digitada em claro / resultado de validação por senha | ❌ **Nunca** | Nunca guardar senha em claro nem cachear `login + senha -> ok` (risco altíssimo se vazar a chave de cache) |
| `id_token` / `access_token` / `refresh_token` de OAuth ou da API | ❌ **Nunca** | Tokens têm ciclo de vida curto, rotação estrita e não devem ser duplicados em cache compartilhado |
| Contadores de *lockout* / tentativas falhas de senha | ❌ **Nunca** em L1/L2 eventual | Exigem atomicidade estrita no banco ou comando atômico dedicado (`INCR`/`EXPIRE` no Redis), nunca snapshot estático |
| *Refresh token rotation* e revogação de sessão | ❌ **Nunca** | Fluxo crítico de segurança com verificação atômica de reuso no banco |
| Aceite legal / auditoria (`TermsAcceptance`) | ❌ **Nunca** como fonte de verdade | O registro legal continua sendo exclusivamente o banco |

> [!WARNING]
> **Impacto real no alívio do banco:** mesmo com o lookup de usuário cacheado, um login bem-sucedido ainda executa escrita de `UserKinkRefreshTokens` e possivelmente `LastLoginAt`. Para realmente desafogar o banco em picos de login, será necessário avaliar em `D4` se `LastLoginAt` pode ser atualizado com *throttle* (ex.: só se passaram mais de `N` minutos desde o último registro) ou de forma assíncrona.

### 3.2. Chaves, TTLs e Janela de Consistência

- **Chaves:**
  - Login por senha: `kcm:auth:v1:{sha256("login:{loginBlindIndex}")}` (por e-mail, `sha256("email:{emailHash}")`)
  - Login externo: `kcm:auth:v1:{sha256("ext:{provider}:{providerSubjectHash}")}`
- **TTLs recomendados (muito mais curtos que os 60 min do compartilhamento):**
  - `L1Memory`: **`30 s` a `60 s`** (ou `Enabled: false` se múltiplas réplicas exigirem propagação imediata de bloqueio/troca de senha).
  - `L2Distributed`: **`180 s` a `300 s`** (3 a 5 min).
- **Por que TTL curto?** Porque, diferentemente de um link de leitura compartilhado, dados de autenticação envolvem **troca/reset de senha, desativação de conta, desvínculo Google/Microsoft e exclusão de conta (LGPD)**. Um TTL curto limita o risco residual mesmo em caso de falha de invalidação no L2.

### 3.3. Mapa Completo de Invalidação Pós-Commit (`RN-02` / `RN-03`)

Nenhum fluxo de escrita grava no cache — todos **invalidam** com `CancellationToken.None` e falha isolada após o commit no banco:

| Evento / Escrita no Banco | Chaves a invalidar |
|---|---|
| `ChangePassword` / `ResetPassword` | `auth:login:{loginBlindIndex}` |
| `ActivateAccount` (confirmação de e-mail) | `auth:login:{loginBlindIndex}` |
| `ChangeLogin` (troca de apelido) | `auth:login:{oldLoginBlindIndex}` **e** `auth:login:{newLoginBlindIndex}` |
| Vincular / desvincular Google ou Microsoft | `auth:ext:{provider}:{providerKeyHash}` (+ `auth:login:{loginBlindIndex}` se afetar `HasPassword`/elegibilidade) |
| Mudança de `PlanTier` / `AccountKind` | `auth:login:{loginBlindIndex}` + todos `auth:ext:*` do usuário |
| Desativação / bloqueio da conta | `auth:login:{loginBlindIndex}` + todos `auth:ext:*` do usuário |
| **`DeleteAccount` (LGPD)** | `auth:login:{loginBlindIndex}` + todos `auth:ext:*` do usuário + tokens de compartilhamento (isolando falhas por chave, conforme `R-GOV-ACCOUNT-DELETION`) |

### 3.4. Riscos Adicionais em Autenticação

1. **Ataque de enumeração / miss em massa (bots):**
   - Consultar logins inexistentes sempre vai ao banco se não houver proteção. **Não** usar *negative caching* amplo sem análise de memória no Redis (risco de *cache exhaustion* com logins aleatórios). A defesa primária continua sendo o rate limiting dedicado (`Auth` / `ExternalAuth`) já ativo na API.
2. **Tempo de verificação de senha (CPU / *timing*):**
   - Manter a verificação de hash (`PasswordHasher`/equivalente) sempre igual, vindo do banco ou do cache, para não criar diferença perceptível de tempo (*timing side-channel*) entre cache hit e miss.
3. **Observabilidade e privacidade:**
   - Logs do perfil `AuthIdentityLookup` nunca podem registrar login, e-mail, `LoginBlindIndex` completo, `ProviderKey`, `PasswordHash` ou mensagem da exceção — apenas `Profile=AuthIdentityLookup`, `EntryId` (8 chars do SHA-256), `Level`, `Result`, `DurationMs` e `ExceptionType`.
4. **Política de Privacidade:**
   - Caso `AuthIdentityLookup` passe a armazenar no cache temporário (Upstash) o `PasswordHash` (cifrado via AES-GCM), revisar a frase sobre cache temporário na Política de Privacidade (hoje descreve especificamente links compartilhados) para manter total exatidão e transparência.

---

## 4. Fases Sugeridas de Implementação (Futuro)

| Fase | Escopo | Risco | Dependência |
|---|---|---|---|
| **Fase 1** | ✅ **Concluída (`25/12/2026`)** — Extraídos `IResilientMultiTierCacheService`, `MultiTierCacheOptions`, `IMultiTierCacheProfileResolver`, `IMultiTierCacheResiliencePolicyRegistry` e `ResilientMultiTierCacheService` em `Infrastructure/Caching/MultiTier/`; `SharedChecklistCacheService` e `SharedChecklistCacheResiliencePolicyRegistry` refatorados como wrappers finos preservando retrocompatibilidade (`D1`) e circuit breaker por perfil (`D2`) | Baixo | Decisões `D1` e `D2` ✅ |
| **Fase 2** *(opcional)* | Promover o motor centralizado para o `SmartCoreHub.Core.SDK` (`SDK-M02`..`SDK-M07`), eliminando código duplicado entre projetos | Baixo/Médio | Repositório `SmartCoreHub` |
| **Fase 3** | ✅ **Implementada (`25/12/2026`, desligada por padrão)** — `IAuthIdentityCacheService` (perfil `AuthIdentityLookup`: L1 `30 s`, L2 `180 s`, `Enabled: false`) integrado em login por senha, Google/Microsoft, throttle de `LastLoginAt` (`15 min`) e todos os fluxos de invalidação pós-commit (`ChangePassword`, `ResetPassword`, `ActivateAccount`, `ChangeLogin`, `Link`/`Unlink`/`UnlinkAll`, `DeleteAccount`) | Médio | Fase 1 ✅ + `D3`/`D6` antes de ligar em produção |

---

## 5. Decisões em Aberto para o PO

| ID | Decisão | Opções | Recomendação inicial |
|---|---|---|---|
| `D1` | Manter retrocompatibilidade com `ChecklistSharing:MultiTierCache` ao extrair o motor genérico? | (a) Sim, fallback temporário; (b) Migrar direto para `MultiTierCache:Profiles:ChecklistSharing` | ✅ **Decidida pelo PO (`25/12/2026`): (a)** — mantido fallback via `ISharedChecklistMultiTierCacheConfigurationResolver` |
| `D2` | Circuit breaker do L2 compartilhado por provedor ou isolado por perfil? | (a) Por `(Profile, Provider)`; (b) Por `Provider` | ✅ **Decidida pelo PO (`25/12/2026`): (a)** — isolado por `(profileName, provider)` |
| `D3` | Chave AES-GCM de `AuthIdentityLookup` compartilhada com `ChecklistSharing` ou exclusiva? | (a) Chave exclusiva por perfil; (b) Mesma chave `Defaults:Protection` | **(a)** em produção, permitindo rotação independente de credenciais de cache |
| `D4` | Escrita de `LastLoginAt` no login: manter síncrona ou aplicar *throttle*? | (a) Síncrona (comportamento atual); (b) Atualizar somente se > 15 min / 1 h | ✅ **Adotada na Fase 3 (`25/12/2026`): (b)** — throttle de `15 min` em cache hit |
| `D5` | L1 em memória habilitado para `AuthIdentityLookup`? | (a) Desligado (só L2, consistência imediata entre réplicas); (b) L1 curto (30 s) | ✅ **Decidida pelo PO (`25/12/2026`): (b)** — L1 curto `30 s` / L2 `180 s` (perfil `Enabled: false` por padrão até Fase 3) |
| `D6` | Atualizar a Política de Privacidade se `AuthIdentityLookup` usar cache externo? | (a) Sim, ampliar frase de "cache temporário" para cobrir autenticação e links | **(a)** antes de ligar a feature em produção |

---

## 6. Critérios de Aceite Futuros (Resumo)

- **Fase 1 (Centralização):**
  - Todos os testes existentes de `SharedChecklistCacheService`, resiliência, logging `RN-27`, `JsonException` e 2 réplicas continuam verdes sem alteração de comportamento.
  - Um segundo perfil sintético registrado em teste comprova isolamento de prefixo (`{KeyPrefix}:{KeyNamespace}:{KeyVersion}:{hash}`), TTL e política Polly independentes.
  - Nenhuma regressão na verificação *fail-closed* e `CryptographicOperations.ZeroMemory`.
- **Fase 3 (Login — quando aprovada):**
  - Hit em `AuthIdentityLookup` reduz leituras ao banco no login por senha e Google/Microsoft sem nunca armazenar senha em claro ou tokens OAuth.
  - Todos os 7 eventos de escrita da seção 3.3 invalidam as chaves correspondentes após commit com `CancellationToken.None` e falha isolada.
  - Quatro falhas de `JsonException` no L2 durante login removem a chave corrompida, logam `Result=Unreadable` e não abrem o circuit breaker.
  - Logs de autenticação em cache não vazam login, e-mail, blind index, provider key, password hash ou mensagem de exceção.

---

## 7. Checklist de Implementação e Progresso

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ➖ opcional / futuro

### 7.1. Painel

| Trilha | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| Fase 1 — Motor centralizado (`IResilientMultiTierCacheService`) | 7 | 7 | ✅ |
| Fase 2 — Promoção ao `SmartCoreHub.Core.SDK` *(opcional)* | 1 | 0 | ➖ |
| Fase 3 — Cache no login (`AuthIdentityLookup`, desligado por padrão) | 6 | 3 | 🟨 |
| Cache por usuário (`user:{id}`, blocos `B1` a `B6`) | 6 | 6 | ✅ |
| Ativação em produção (`D3`, `D6` / Política de Privacidade) | 2 | 0 | ⬜ |
| **Total (sem Fase 2 opcional)** | **21** | **16** | **76%** |

### 7.2. Tarefas

| Status | ID | Tarefa | Fase | Data | Evidência / critério |
|:---:|---|---|---|:---:|---|
| ✅ | `CMT-01` | Criar contrato genérico `IResilientMultiTierCacheService` (`TryGetAsync<T>`, `SetAsync<T>`, `InvalidateAsync`) | Fase 1 | 25/12/2026 | `Domain/Interfaces/Services/IResilientMultiTierCacheService.cs` |
| ✅ | `CMT-02` | Criar `MultiTierCacheOptions` (`Defaults` + `Profiles`, `ChecklistSharing`, `AuthIdentityLookup`) | Fase 1 | 25/12/2026 | `Infrastructure/Caching/MultiTier/MultiTierCacheOptions.cs` |
| ✅ | `CMT-03` | Criar `MultiTierCacheResiliencePolicyRegistry` (circuit breaker por `(profile, provider)`, exclusão `JsonException`, `onTimeoutAsync` observando tarefas abandonadas) | Fase 1 | 25/12/2026 | `SharedChecklistCacheAbandonedTaskTests` + `ResilientMultiTierCacheServiceTests` |
| ✅ | `CMT-04` | Criar `MultiTierCacheProfileResolver` (retrocompatibilidade `D1`, *fail-closed*, `ZeroMemory`, TLS obrigatório) | Fase 1 | 25/12/2026 | `ResilientMultiTierCacheServiceTests` |
| ✅ | `CMT-05` | Criar `ResilientMultiTierCacheService` (proteção única `Zstd+AES-GCM`, `czm:`/`gcm:`, promoção L2→L1, autocura `Unreadable`, logs `RN-27`) | Fase 1 | 25/12/2026 | `ResilientMultiTierCacheServiceTests` |
| ✅ | `CMT-06` | Refatorar `SharedChecklistCacheService` e `SharedChecklistCacheResiliencePolicyRegistry` como wrappers finos + registrar no DI + seção `MultiTierCache` nos `appsettings*.json` | Fase 1 | 25/12/2026 | `1270 Core + 156 API = 1426/1426` verdes |
| ✅ | `CMT-07` | Adicionar testes unitários do motor centralizado e atualizar `DependencyInjectionGraphTests` | Fase 1 | 25/12/2026 | `ResilientMultiTierCacheServiceTests` + `DependencyInjectionGraphTests` |
| ➖ | `CMT-08` | Promover motor centralizado ao `SmartCoreHub.Core.SDK` (`SDK-M02`..`SDK-M07`) | Fase 2 | — | Opcional — ver `docs/Improvements/MELHORIA_SMARTCOREHUB_SDK_CACHE_MULTITIER.md` |
| ✅ | `CMT-09` | Criar `IAuthIdentityCacheService` e `AuthIdentityCacheService` sobre `IResilientMultiTierCacheService` (perfil `AuthIdentityLookup`, chaves `login:`, `email:`, `ext:`) | Fase 3 | 25/12/2026 | `AuthIdentityCacheServiceTests` |
| 🟨 | `CMT-10` | Integrar leitura em cache + população no miss + throttle `LastLoginAt` (15 min) no login por senha (`AuthenticationService`) | Fase 3 | 25/12/2026 | `AuthIdentityCacheLifecycleTests`. Implementado, **não pronto para ativação** (seção 8) |
| 🟨 | `CMT-11` | Integrar leitura em cache + população no miss + throttle `LastLoginAt` (15 min) no login externo Google/Microsoft (`ExternalAuthenticationService`) | Fase 3 | 25/12/2026 | `AuthIdentityCacheLifecycleTests`. Implementado, **não pronto para ativação** (seção 8) |
| 🟨 | `CMT-12` | Integrar invalidação pós-commit (`CancellationToken.None`, falha isolada) em `ChangePassword`, `DeleteAccount`, `ActivateAccount`, `ResetPasswordWithTemporary`, `ChangeLogin`, `Link`, `Unlink`, `UnlinkAll` | Fase 3 | 25/12/2026 | `AuthIdentityCacheLifecycleTests` + `AuthIdentityCacheServiceTests`. Implementado, **não pronto para ativação**; sem teste em `ActivateAccount`, `ResetPassword`, `ChangeLogin`, `Link`, `Unlink` e `UnlinkAll` |
| ✅ | `CMT-13` | Registrar `IAuthIdentityCacheService` no DI e validar grafo completo | Fase 3 | 25/12/2026 | `DependencyInjectionGraphTests` |
| ✅ | `CMT-14` | Validar solução completa backend (`dotnet build` + `dotnet test -c Release`) sem regressão | Fase 3 | 25/12/2026 | `0` avisos/erros; `1277 Core + 156 API = 1433/1433` aprovados. Atual, após os ajustes dos interruptores: `1289 Core + 156 API = 1445/1445` |
| ⬜ | `CMT-15` | Decidir `D3` (chave AES-GCM exclusiva vs compartilhada para `AuthIdentityLookup`) e validar com Upstash real antes de ativar `Enabled: true` | Ativação | — | Decisão do PO |
| ⬜ | `CMT-16` | Atualizar frase de cache temporário na Política de Privacidade nos 3 idiomas (`D6`) para cobrir também autenticação antes de ligar `AuthIdentityLookup:Enabled=true` em produção | Ativação | — | `npm.cmd run check:i18n` + `legal:docs:check` |
| ✅ | `CMT-17` | `B1`: consultas de identidade `AsNoTracking` sem `Include` em `UserKinkRepository` | Cache por usuário | 25/12/2026 | `UserKinkRepositoryTests` |
| ✅ | `CMT-18` | `B2`: cache por usuário (`user:{id}`, `KeyVersion` `v2`, L2 `30 min`) sem dados de credencial | Cache por usuário | 25/12/2026 | `AuthIdentityCacheServiceTests` |
| ✅ | `CMT-19` | `B3`: login por senha com o banco identificando e validando a credencial | Cache por usuário | 25/12/2026 | `AuthenticationServiceLoginPathTests` |
| ✅ | `CMT-20` | `B4`: login externo com o banco identificando o vínculo | Cache por usuário | 25/12/2026 | `ExternalAuthenticationIdentityCacheTests` |
| ✅ | `CMT-21` | `B5`: invalidação por id do usuário após a confirmação do banco | Cache por usuário | 25/12/2026 | `AuthIdentityCacheLifecycleTests` |
| ✅ | `CMT-22` | `B6`: validação do perfil de login na subida e interruptores | Cache por usuário | 25/12/2026 | `SharedChecklistCacheStartupCheckTests`, `DependencyInjectionGraphTests`, `MultiTierCacheKillSwitchTests` |

---

## 8. Bloqueios para ligar `AuthIdentityLookup`

> [!NOTE]
> **Histórico.** Esta lista descreve a versão anterior, com chaves `login:`, `email:` e `ext:`. A situação atual de cada item está na [seção 5 do documento de alterações](./ALTERACOES_CACHE_LOGIN_POR_USUARIO.md#5-situação-dos-17-bloqueios-anteriores).

### 8.1. Reproduzidos pelo `qa` em 25/12/2026

1. A resposta vinda do cache não traz termos nem vínculos; no login externo, `hasPassword`, `hasEmail` e `createdAt` vêm errados.
2. Um vínculo Google removido continua entrando pela outra instância.
3. A senha antiga é aceita por até 30 s em outra instância, mesmo sem corrida. Com corrida, ver o item 9.
4. Conta excluída gera erro 500.
5. A troca de login não invalida as chaves `ext:*`.
6. Com o Redis fora, a troca de senha leva cerca de 6,3 s.
7. Não houve ganho de tempo medido no login (cerca de 125 ms com ou sem cache). A redução de leituras no banco não foi medida.
8. As decisões `D3` e `D6` seguem abertas.

### 8.2. Achados do `revisor` por leitura do código

O `qa` reproduziu o item 9 em parte e o efeito do item 10 (item 3). Os demais não foram reproduzidos.

9. **Regravação após a invalidação:** o login lê a conta, a troca de senha grava e invalida, e o login regrava a entrada antiga no cache. Janela teórica de cerca de 210 s (L2 180 s + L1 30 s). A sessão aberta assim nasce depois da revogação, com refresh token de 7 dias. Vale também para vínculo removido. O `qa` viu a senha antiga entrar logo após a troca, com refresh válido, mas não a partir de 40 s. Este caso é a regravação no **cache**; o risco aceito na seção 9 é a regravação no **banco**.
10. **Login por e-mail:** a conta é relida do banco, mas o hash da senha relido não é comparado com o do cache.
11. **Invalidação pulada:** se a revogação das sessões falhar depois de gravar a senha nova, o cache não é invalidado.
12. **Invalidação interrompida:** um cancelamento vindo do SDK interrompe as chaves restantes e derruba uma operação já gravada.
13. **Entrada não conferida:** no login externo, provedor e identificador da entrada não são comparados com os do pedido. Quem puder escrever no Redis copia a entrada de outra pessoa e entra como ela, mesmo com AES-GCM.
14. **Login por e-mail não economiza banco:** sempre relê e atualiza a conta.
15. **Dependências opcionais:** se nulas, desligam a invalidação sem aviso.
16. **Subida:** o perfil de login não é validado ao iniciar; chave ausente só aparece no primeiro login.
17. **Memória:** os bytes em claro, com `PasswordHash`, não são zerados após o uso.

## 9. Risco aceito

Decisão do PO em 25/12/2026: um login simultâneo à troca de senha pode regravar a senha antiga, porque o login salva a conta inteira. O comportamento é anterior a esta feature e não será corrigido.

## 10. Interruptores e chave legada

- `MultiTierCache:Defaults:Enabled=false` desliga todos os perfis. `MultiTierCache:Defaults:L2Distributed:Enabled=false` desliga o L2 de todos. Perfis e chaves legadas não religam.
- A chave legada `ChecklistSharing:MultiTierCache:Protection:CryptographyKey` prevalece no compartilhamento (`D1`); se diferir da chave nova, há um aviso na subida, sem valores. O perfil de login não a lê.

