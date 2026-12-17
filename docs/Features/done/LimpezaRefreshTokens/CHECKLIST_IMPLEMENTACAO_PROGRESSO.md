# Checklist de Implementação e Progresso — Limpeza de `UserKinkRefreshTokens`

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.4  
**Data:** 29 de Novembro de 2026  
**Status:** ✅ Concluído e Arquivado  
**Documentos Relacionados:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)  

---

## 1. Visão Geral da Orquestração

```mermaid
flowchart TB
    subgraph O0 ["Onda 0: Options & appsettings"]
        T0["RT-0.1 a RT-0.3: Options + HostedService opt-in false"]
    end

    subgraph O1 ["Onda 1: Repositório, Índice & Service único"]
        direction LR
        B1["RT-B1 a RT-B3: DeleteExpiredBeforeAsync + índice"]
        B2["RT-B4 a RT-B5: IRefreshTokenCleanupService"]
    end

    subgraph O2 ["Onda 2: Gatilhos"]
        direction LR
        H1["RT-H1 a RT-H3: Scheduler fire-and-forget + RefreshToken"]
        H2["RT-H4 a RT-H5: BackgroundService opt-in App Service"]
    end

    subgraph O3 ["Onda 3: Testes & QA"]
        INT["RT-INT.1 a RT-INT.5: Unit/Integration, smoke, arquivamento"]
    end

    O0 --> B1 & B2
    B1 --> H1 & H2
    B2 --> H1 & H2
    H1 --> O3
    H2 --> O3
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **Onda 0 — Options & appsettings** | Options + `HostedService` opt-in (`false`) | 3 | 3 | ✅ Concluído |
| **Onda 1A — Repositório & Índice** | `DeleteExpiredBeforeAsync`, Fluent API, Migration | 3 | 3 | ✅ Concluído |
| **Onda 1B — Service de Domínio** | `IRefreshTokenCleanupService` (núcleo único) | 2 | 2 | ✅ Concluído |
| **Onda 2A — Scheduler & RefreshToken** | Fire-and-forget no refresh | 3 | 3 | ✅ Concluído |
| **Onda 2B — HostedService opt-in** | `BackgroundService` desligado no App Service | 2 | 2 | ✅ Concluído |
| **Onda 3 — Testes & QA Final** | Unit/Integration, smoke, DoD e arquivamento | 5 | 5 | ✅ Concluído |
| **TOTAL DA FEATURE** | **Limpeza RefreshToken + Hosted opcional** | **18** | **18** | **100%** |

*Legenda:* `[ ] Pendente` · `[/] Em Progresso` · `[x] Concluído` · `[!] Bloqueado`

---

## 3. Checklist Granular de Tarefas

### Onda 0: Options & Configuração

- [x] **RT-0.1 — Criar `RefreshTokenCleanupOptions` + `HostedServiceOptions`**
- [x] **RT-0.2 — Adicionar seção em `appsettings.json` e `appsettings.Development.json`**
- [x] **RT-0.3 — Registrar `Configure<RefreshTokenCleanupOptions>` no DI**

### Onda 1: Backend — Repositório, Índice & Service

- [x] **RT-B1 — Estender `IUserKinkRefreshTokenRepository` com `DeleteExpiredBeforeAsync`**
- [x] **RT-B2 — Implementar exclusão em lote no `UserKinkRefreshTokenRepository`**
- [x] **RT-B3 — Índice `ExpiresAtUtc` + Migration EF Core**
  - Migration: `20261129192911_AddUserKinkRefreshTokenExpiresAtIndex` (aplicada no Supabase)
- [x] **RT-B4 — Criar DTO/result `RefreshTokenCleanupResult`**
- [x] **RT-B5 — Implementar `IRefreshTokenCleanupService` / `RefreshTokenCleanupService`**

### Onda 2A: Scheduler fire-and-forget + gancho no RefreshToken

- [x] **RT-H1 — Criar `IRefreshTokenCleanupScheduler` / `RefreshTokenCleanupScheduler` (Singleton)**
- [x] **RT-H2 — Registrar scheduler singleton + service scoped no DI**
- [x] **RT-H3 — Integrar disparo em `AuthenticationService.RefreshTokenAsync`**

### Onda 2B: HostedService opcional (opt-in)

- [x] **RT-H4 — Criar `RefreshTokenCleanupBackgroundService`**
- [x] **RT-H5 — Registrar `AddHostedService` com default desligado**

### Onda 3: Integração Final & QA

- [x] **RT-INT.1 — Testes unitários do Service/Options/Scheduler**
- [x] **RT-INT.2 — Testes do gancho em `AuthenticationService.RefreshTokenAsync`**
- [x] **RT-INT.3 — Build e suíte backend completa** (`257` testes regulares)
- [x] **RT-INT.4 — Smoke no Supabase via `POST /auth/refresh`**
  - Migration listada/aplicada: `20261129192911_AddUserKinkRefreshTokenExpiresAtIndex`
  - Índice `IX_UserKinkRefreshTokens_ExpiresAtUtc` confirmado no banco
  - Smoke Explicit: `RefreshTokenCleanupSupabaseSmokeTests` **aprovado**
  - Log observado: `Refresh token cleanup finished. DeletedCount=1, CutoffUtc=..., RetentionDays=7, DurationMs=348.`
  - Token expirado > 7 dias removido; token dentro da retenção preservado
- [x] **RT-INT.5 — Arquivar documentação**
  - Pasta: `docs/Features/Feito/LimpezaRefreshTokens/`

---

## 4. Critérios de Pronto (Definition of Done)

- [x] `RefreshTokenCleanup:RetentionDays = 7` configurado e documentado.
- [x] Purge remove **apenas** `ExpiresAtUtc < UtcNow − RetentionDays`.
- [x] Tokens válidos e expirados dentro da janela de retenção **não** são apagados.
- [x] Limpeza disparada automaticamente no `RefreshToken` em modo **fire-and-forget**.
- [x] Falhas do purge **não** alteram o resultado do refresh.
- [x] Scheduler/Hosted usam escopo DI isolado (`IServiceScopeFactory`).
- [x] `HostedService:Enabled = false` por padrão no App Service.
- [x] HostedService ativável por config para WebJob/Worker futuro.
- [x] Desabilitável por config (`Enabled=false`) e com anti-stampede (`MinIntervalMinutes`).
- [x] Logs sem vazamento de `TokenHash` / segredos.
- [x] Testes automatizados + smoke Supabase.
- [x] Zero alterações de frontend.
- [x] Documentos 01/02/03 arquivados em `Feito/LimpezaRefreshTokens/`.

---

## 5. Notas Rápidas de Operação

| Config | Valor inicial (API App Service) | Override env |
| :--- | :--- | :--- |
| `RefreshTokenCleanup:Enabled` | `true` | `RefreshTokenCleanup__Enabled` |
| `RefreshTokenCleanup:RetentionDays` | `7` | `RefreshTokenCleanup__RetentionDays` |
| `RefreshTokenCleanup:BatchSize` | `500` | `RefreshTokenCleanup__BatchSize` |
| `RefreshTokenCleanup:MinIntervalMinutes` | `60` | `RefreshTokenCleanup__MinIntervalMinutes` |
| `RefreshTokenCleanup:HostedService:Enabled` | **`false`** | `RefreshTokenCleanup__HostedService__Enabled` |
| `RefreshTokenCleanup:HostedService:IntervalHours` | `24` | `RefreshTokenCleanup__HostedService__IntervalHours` |
| `RefreshTokenCleanup:HostedService:InitialDelaySeconds` | `60` | `RefreshTokenCleanup__HostedService__InitialDelaySeconds` |

**Gatilho principal:** `RefreshTokenAsync` (sucesso) → `TrySchedule()` (async, sem esperar retorno).  
**Gatilho opcional:** `BackgroundService` se `HostedService:Enabled=true` (futuro WebJob/Worker).  
**Smoke:** `dotnet test --filter FullyQualifiedName~RefreshTokenCleanupSupabaseSmokeTests` (teste `[Explicit]`).
