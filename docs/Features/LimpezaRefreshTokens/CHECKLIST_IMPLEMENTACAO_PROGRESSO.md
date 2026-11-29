# Checklist de Implementação e Progresso — Limpeza de `UserKinkRefreshTokens`

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.2  
**Data:** 29 de Novembro de 2026  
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
| **Onda 0 — Options & appsettings** | Options + `HostedService` opt-in (`false`) | 3 | 0 | [ ] Pendente |
| **Onda 1A — Repositório & Índice** | `DeleteExpiredBeforeAsync`, Fluent API, Migration | 3 | 0 | [ ] Pendente |
| **Onda 1B — Service de Domínio** | `IRefreshTokenCleanupService` (núcleo único) | 2 | 0 | [ ] Pendente |
| **Onda 2A — Scheduler & RefreshToken** | Fire-and-forget no refresh | 3 | 0 | [ ] Pendente |
| **Onda 2B — HostedService opt-in** | `BackgroundService` desligado no App Service | 2 | 0 | [ ] Pendente |
| **Onda 3 — Testes & QA Final** | Unit/Integration, smoke, DoD e arquivamento | 5 | 0 | [ ] Pendente |
| **TOTAL DA FEATURE** | **Limpeza RefreshToken + Hosted opcional** | **18** | **0** | **0%** |

*Legenda:* `[ ] Pendente` · `[/] Em Progresso` · `[x] Concluído` · `[!] Bloqueado`

---

## 3. Checklist Granular de Tarefas

### Onda 0: Options & Configuração

- [ ] **RT-0.1 — Criar `RefreshTokenCleanupOptions` + `HostedServiceOptions`**
  - **Arquivos:** `backend/Core/KinkConsentManager.Core/Infrastructure/Jobs/RefreshTokenCleanupOptions.cs`
  - **DoD:** `SectionName = "RefreshTokenCleanup"`; padrões `Enabled=true`, `RetentionDays=7`, `BatchSize=500`, `MinIntervalMinutes=60`; `HostedService.Enabled=false`, `IntervalHours=24`, `InitialDelaySeconds=60`; helpers `Effective*`.
- [ ] **RT-0.2 — Adicionar seção em `appsettings.json` e `appsettings.Development.json`**
  - **Arquivos:** `backend/APIs/KinkConsentManager.API/appsettings.json`, `appsettings.Development.json`
  - **DoD:** Bloco `RefreshTokenCleanup` com `RetentionDays: 7` e `HostedService.Enabled: false` (App Service não consome loop).
- [ ] **RT-0.3 — Registrar `Configure<RefreshTokenCleanupOptions>` no DI**
  - **Arquivos:** `Service/API/DI/WebApplicationBuilderServicesConfigure.cs`
  - **DoD:** Options resolvíveis via `IOptions` / `IOptionsMonitor` no host.

### Onda 1: Backend — Repositório, Índice & Service

- [ ] **RT-B1 — Estender `IUserKinkRefreshTokenRepository` com `DeleteExpiredBeforeAsync`**
  - **Arquivos:** `Domain/Interfaces/Repositories/IUserKinkRefreshTokenRepository.cs`
  - **DoD:** Assinatura documentada (XML) retornando `Task<int>`.
- [ ] **RT-B2 — Implementar exclusão em lote no `UserKinkRefreshTokenRepository`**
  - **Arquivos:** `Infrastructure/Repositories/UserKinkRefreshTokenRepository.cs`
  - **DoD:** Remove apenas `ExpiresAtUtc < cutoffUtc`; respeita `batchSize`; usa `ExecuteDeleteAsync` (ou equivalente set-based).
- [ ] **RT-B3 — Índice `ExpiresAtUtc` + Migration EF Core**
  - **Arquivos:** `UserKinkRefreshTokenConfiguration.cs`, `Infrastructure/Migrations/PostgreSql/*_AddUserKinkRefreshTokenExpiresAtIndex.cs`
  - **DoD:** `IX_UserKinkRefreshTokens_ExpiresAtUtc` gerado; `dotnet ef` aplica sem regressão nas migrations existentes.
- [ ] **RT-B4 — Criar DTO/result `RefreshTokenCleanupResult`**
  - **Arquivos:** `Domain/DTOs/.../RefreshTokenCleanupResult.cs`
  - **DoD:** Record imutável com `CutoffUtc`, `RetentionDays`, `DeletedCount`, `Duration`, `SkippedBecauseDisabled`.
- [ ] **RT-B5 — Implementar `IRefreshTokenCleanupService` / `RefreshTokenCleanupService`**
  - **Arquivos:** interface + `Service/Services/RefreshTokenCleanupService.cs` + registro DI scoped
  - **DoD:** Núcleo único reutilizável por RefreshToken scheduler, HostedService e futuro WebJob/Worker; logs sem `TokenHash`.

### Onda 2A: Scheduler fire-and-forget + gancho no RefreshToken

- [ ] **RT-H1 — Criar `IRefreshTokenCleanupScheduler` / `RefreshTokenCleanupScheduler` (Singleton)**
  - **Arquivos:** interface + `Infrastructure/Jobs/RefreshTokenCleanupScheduler.cs`
  - **DoD:** `TrySchedule()` não bloqueia; cria `IServiceScope` isolado; `try/catch` engole falhas; anti-stampede com `MinIntervalMinutes` + flag `_isRunning`.
- [ ] **RT-H2 — Registrar scheduler singleton + service scoped no DI**
  - **Arquivos:** `WebApplicationBuilderServicesConfigure.cs`
  - **DoD:** `AddSingleton<IRefreshTokenCleanupScheduler, ...>` + `AddScoped<IRefreshTokenCleanupService, ...>`.
- [ ] **RT-H3 — Integrar disparo em `AuthenticationService.RefreshTokenAsync`**
  - **Arquivos:** `AuthenticationService.cs`, `AuthenticationServiceDependencies.cs` (se aplicável) + specs
  - **DoD:** Após refresh **bem-sucedido**, chamar `_scheduler.TrySchedule()` **sem `await`**; em falha 401/`Reuse Detection` **não** dispara; latência do refresh não inclui o purge.

### Onda 2B: HostedService opcional (opt-in)

- [ ] **RT-H4 — Criar `RefreshTokenCleanupBackgroundService`**
  - **Arquivos:** `Infrastructure/Jobs/RefreshTokenCleanupBackgroundService.cs`
  - **DoD:** Com `HostedService:Enabled=false` fica em idle (sem ciclo de purge); com `true` chama o mesmo `IRefreshTokenCleanupService`; falhas do ciclo não derrubam o host.
- [ ] **RT-H5 — Registrar `AddHostedService` e validar default desligado no App Service**
  - **Arquivos:** `WebApplicationBuilderServicesConfigure.cs` + appsettings
  - **DoD:** Hosted registrado, porém **inativo por padrão**; ativável por `RefreshTokenCleanup__HostedService__Enabled=true` (futuro WebJob/Worker sem reescrever a regra).

### Onda 3: Integração Final & QA

- [ ] **RT-INT.1 — Testes unitários do Service/Options/Scheduler/Hosted**
  - Cenários: disabled, retenção 7 dias, token válido, expirado dentro/além da janela, cooldown, exceção engolida, `HostedService` true/false.
  - **DoD:** `dotnet test --filter RefreshTokenCleanup` verde.
- [ ] **RT-INT.2 — Testes do gancho em `AuthenticationService.RefreshTokenAsync`**
  - **DoD:** Sucesso → `TrySchedule` 1x; falha → 0x; retorno do refresh independente do cleanup.
- [ ] **RT-INT.3 — Build e suíte backend completa**
  - **DoD:** `dotnet test backend/KinkConsentManager.sln` sem regressão.
- [ ] **RT-INT.4 — Smoke no Supabase via `POST /auth/refresh`**
  - Inserir token com `ExpiresAtUtc` há > 7 dias; executar refresh válido; confirmar hard delete assíncrono.
  - Confirmar `HostedService:Enabled=false` sem ciclos periódicos na API.
  - (Opcional) Ligar HostedService e validar um ciclo.
  - Aplicar migration do índice se gerada.
- [ ] **RT-INT.5 — Arquivar documentação**
  - **DoD:** Mover pasta para `docs/Features/Feito/LimpezaRefreshTokens/` após 100% das tarefas.

---

## 4. Critérios de Pronto (Definition of Done)

- [ ] `RefreshTokenCleanup:RetentionDays = 7` configurado e documentado.
- [ ] Purge remove **apenas** `ExpiresAtUtc < UtcNow − RetentionDays`.
- [ ] Tokens válidos e expirados dentro da janela de retenção **não** são apagados.
- [ ] Limpeza disparada automaticamente no `RefreshToken` em modo **fire-and-forget** (sem `await`, sem travar a resposta).
- [ ] Falhas do purge **não** alteram o resultado do refresh.
- [ ] Scheduler/Hosted usam escopo DI isolado (`IServiceScopeFactory`).
- [ ] `HostedService:Enabled = false` por padrão no App Service (sem consumir recurso de loop).
- [ ] HostedService ativável por config para uso futuro em WebJob/Worker, reutilizando o mesmo `IRefreshTokenCleanupService`.
- [ ] Desabilitável por config (`Enabled=false`) e com anti-stampede (`MinIntervalMinutes`).
- [ ] Logs sem vazamento de `TokenHash` / segredos.
- [ ] Testes automatizados cobrindo retenção + gancho no refresh + Hosted gated.
- [ ] Zero alterações de frontend.
- [ ] Documentos 01/02/03 atualizados e arquivados em `Feito/` ao concluir.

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
**Lembrete:** `TokenConfigurations:DaysToExpiry` ≠ `RefreshTokenCleanup:RetentionDays`.
