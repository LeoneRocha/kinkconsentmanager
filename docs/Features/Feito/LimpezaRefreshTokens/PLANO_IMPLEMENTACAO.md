# Plano de Implementação — Limpeza de `UserKinkRefreshTokens` (Retenção Configurável)

**Projeto:** KinkConsentManager  
**Documento:** Plano Técnico Backend — Arquitetura em Ondas, Propriedade de Arquivos e Especificação de Testes  
**Versão:** 1.2  
**Data:** 29 de Novembro de 2026  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  

---

## 1. Diretrizes Arquiteturais e Regras Inegociáveis

1. **Critério canônico de exclusão:**
   - Apagar **somente** quando `ExpiresAtUtc < UtcNow − RetentionDays`;
   - Padrão de retenção: **`RefreshTokenCleanup:RetentionDays = 7`**;
   - Tokens ainda válidos (mesmo revogados) **nunca** entram no purge.
2. **Gatilho principal = `RefreshToken` (fire-and-forget):**
   - Em `AuthenticationService.RefreshTokenAsync`, após **sucesso** da renovação, chamar `IRefreshTokenCleanupScheduler.TrySchedule()`;
   - **Proibido** `await` do purge no caminho crítico;
   - A resposta HTTP do refresh **não espera** e **não depende** do resultado da limpeza;
   - Exceções do purge **nunca** sobem para o caller do refresh.
3. **HostedService opcional (opt-in, padrão desligado no App Service):**
   - Implementar `RefreshTokenCleanupBackgroundService` (`BackgroundService`);
   - `HostedService:Enabled = false` por padrão — **não consome loop/recurso** na API App Service;
   - Ligar só quando necessário (Application Setting / futuro WebJob/Worker);
   - Ambos os gatilhos chamam o **mesmo** `IRefreshTokenCleanupService`.
4. **Reaproveitamento do stack existente:**
   - Extender `IUserKinkRefreshTokenRepository` / `UserKinkRefreshTokenRepository`;
   - Options via `IOptions` / `IOptionsMonitor` no padrão de `ChecklistSharingCacheOptions`;
   - Logging via `IAppLogger` / Serilog **sem** `TokenHash` completo.
5. **Escopo DI isolado:**
   - Scheduler é **singleton**; HostedService usa `IServiceScopeFactory` por ciclo;
   - **Nunca** reutilizar o DbContext do request HTTP de refresh.
6. **Hard delete em lotes + anti-stampede:**
   - `ExecuteDeleteAsync` com `BatchSize`;
   - `MinIntervalMinutes` (padrão `60`) no caminho RefreshToken.
7. **Governança (`R-GOV-GIT`):**
   - Proibido `git commit`, `git push`, troca de branch ou PR automática;
   - Feature **backend-only** — zero alteração no frontend Angular.

---

## 2. Topologia de Execução em Ondas

```mermaid
flowchart TD
    W0["Onda 0: Options & appsettings\n(RefreshTokenCleanupOptions + HostedService opt-in)"]

    W0 --> B1["Onda 1A — Repositório & Índice\n(DeleteExpiredBeforeAsync + Migration índice ExpiresAtUtc)"]
    W0 --> B2["Onda 1B — Service de Domínio único\n(IRefreshTokenCleanupService — reutilizável Refresh/Hosted/WebJob)"]

    B1 --> B3["Onda 2A — Scheduler fire-and-forget + gancho RefreshToken"]
    B2 --> B3
    B2 --> B4["Onda 2B — BackgroundService opcional\n(HostedService:Enabled=false no App Service)"]

    B3 --> W3["Onda 3: Testes, Build & Validação\n(Refresh smoke + Hosted gated)"]
    B4 --> W3
```

### Matriz de Propriedade Exclusiva de Arquivos

| Onda / Trilha | Arquivos Criados ou Alterados | Verificação Independente |
| :--- | :--- | :--- |
| **Onda 0 (Options & Config)** | `Infrastructure/Jobs/RefreshTokenCleanupOptions.cs`<br>`backend/APIs/KinkConsentManager.API/appsettings.json`<br>`backend/APIs/KinkConsentManager.API/appsettings.Development.json`<br>`Core.Tests/.../DependencyInjectionGraphTests.cs`<br>`API.Tests/.../CustomWebApplicationFactory.cs` | `dotnet build` |
| **Onda 1A (Repo & Migration)** | `IUserKinkRefreshTokenRepository.cs`<br>`UserKinkRefreshTokenRepository.cs`<br>`UserKinkRefreshTokenConfiguration.cs`<br>`Migrations/PostgreSql/*_AddUserKinkRefreshTokenExpiresAtIndex.cs` | `dotnet ef migrations` + testes de repositório |
| **Onda 1B (Service único)** | `IRefreshTokenCleanupService.cs`<br>`RefreshTokenCleanupResult.cs`<br>`RefreshTokenCleanupService.cs` | `dotnet test --filter RefreshTokenCleanup` |
| **Onda 2A (Scheduler + Refresh)** | `IRefreshTokenCleanupScheduler.cs`<br>`RefreshTokenCleanupScheduler.cs`<br>`AuthenticationService.cs` (+ dependencies)<br>`WebApplicationBuilderServicesConfigure.cs` | `RefreshTokenAsync` chama `TrySchedule` sem await |
| **Onda 2B (Hosted opt-in)** | `RefreshTokenCleanupBackgroundService.cs`<br>`WebApplicationBuilderServicesConfigure.cs` (`AddHostedService`) | Com `HostedService:Enabled=false` nenhum ciclo; com `true` chama o service |
| **Onda 3 (QA)** | `RefreshTokenCleanupServiceTests.cs`<br>`RefreshTokenCleanupSchedulerTests.cs`<br>`RefreshTokenCleanupBackgroundServiceTests.cs`<br>`AuthenticationServiceTests.cs`<br>`UserKinkRefreshTokenRepositoryCleanupTests.cs` | `dotnet test backend/KinkConsentManager.sln` |

---

## 3. Especificação Técnica Detalhada por Onda

### 3.1. Onda 0 — Options e `appsettings`

1. Criar `RefreshTokenCleanupOptions` + nested `HostedServiceOptions` com:
   - `SectionName = "RefreshTokenCleanup"`;
   - Propriedades: `Enabled`, `RetentionDays`, `BatchSize`, `MinIntervalMinutes`, `HostedService`;
   - Helpers: `EffectiveRetentionDays`, `EffectiveBatchSize`, `EffectiveMinIntervalMinutes`, `HostedService.EffectiveIntervalHours`, `HostedService.EffectiveInitialDelaySeconds`.
2. Inserir bloco em `appsettings.json` e `appsettings.Development.json`:

```json
"RefreshTokenCleanup": {
  "Enabled": true,
  "RetentionDays": 7,
  "BatchSize": 500,
  "MinIntervalMinutes": 60,
  "HostedService": {
    "Enabled": false,
    "IntervalHours": 24,
    "InitialDelaySeconds": 60
  }
}
```

3. Registrar:

```csharp
builder.Services.Configure<RefreshTokenCleanupOptions>(
    builder.Configuration.GetSection(RefreshTokenCleanupOptions.SectionName));
```

4. **App Service:** garantir Application Setting `RefreshTokenCleanup__HostedService__Enabled=false` (ou omitir — default `false`).

---

### 3.2. Onda 1A — Repositório e Índice

1. Estender `IUserKinkRefreshTokenRepository`:

```csharp
Task<int> DeleteExpiredBeforeAsync(
    DateTime cutoffUtc,
    int batchSize,
    CancellationToken cancellationToken = default);
```

2. Implementação sugerida (`UserKinkRefreshTokenRepository`):

```csharp
public async Task<int> DeleteExpiredBeforeAsync(
    DateTime cutoffUtc,
    int batchSize,
    CancellationToken cancellationToken = default)
{
    var safeBatch = batchSize > 0 ? batchSize : 500;

    var ids = await _dbSet
        .AsNoTracking()
        .Where(t => t.ExpiresAtUtc < cutoffUtc)
        .OrderBy(t => t.ExpiresAtUtc)
        .Select(t => t.Id)
        .Take(safeBatch)
        .ToListAsync(cancellationToken);

    if (ids.Count == 0)
    {
        return 0;
    }

    return await _dbSet
        .Where(t => ids.Contains(t.Id))
        .ExecuteDeleteAsync(cancellationToken);
}
```

3. **Migration de performance (recomendado):**
   - Índice não único `IX_UserKinkRefreshTokens_ExpiresAtUtc`.

---

### 3.3. Onda 1B — Serviço de Domínio

1. Contrato:

```csharp
public interface IRefreshTokenCleanupService
{
    Task<RefreshTokenCleanupResult> ExecuteAsync(CancellationToken cancellationToken = default);
}
```

2. Responsabilidades de `RefreshTokenCleanupService`:
   - Se `!Enabled` → `SkippedBecauseDisabled = true` sem tocar no banco;
   - `cutoffUtc = DateTime.UtcNow.AddDays(-EffectiveRetentionDays)`;
   - Loop de `DeleteExpiredBeforeAsync` até `0` ou teto de lotes (ex.: `MaxBatchesPerCycle = 20`);
   - Logar resumo **sem** `TokenHash`;
   - **Único núcleo** reutilizado por: scheduler do RefreshToken, HostedService e futuro WebJob/Worker.

3. Registrar como `AddScoped<IRefreshTokenCleanupService, RefreshTokenCleanupService>()`.

---

### 3.4. Onda 2A — Scheduler fire-and-forget + gancho no RefreshToken

#### 3.4.1. `IRefreshTokenCleanupScheduler` / `RefreshTokenCleanupScheduler` (Singleton)

```csharp
public sealed class RefreshTokenCleanupScheduler : IRefreshTokenCleanupScheduler
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IOptionsMonitor<RefreshTokenCleanupOptions> _options;
    private readonly IAppLogger _logger;
    private readonly object _gate = new();
    private DateTime _lastStartedUtc = DateTime.MinValue;
    private int _isRunning; // 0/1 via Interlocked

    public void TrySchedule()
    {
        var options = _options.CurrentValue;
        if (!options.Enabled)
        {
            return;
        }

        var minInterval = TimeSpan.FromMinutes(options.EffectiveMinIntervalMinutes);
        lock (_gate)
        {
            if (minInterval > TimeSpan.Zero &&
                DateTime.UtcNow - _lastStartedUtc < minInterval)
            {
                return; // anti-stampede
            }

            if (Interlocked.CompareExchange(ref _isRunning, 1, 0) != 0)
            {
                return; // já em execução
            }

            _lastStartedUtc = DateTime.UtcNow;
        }

        // Fire-and-forget: NÃO retornar Task ao caller do RefreshToken
        _ = ExecuteSafeAsync();
    }

    private async Task ExecuteSafeAsync()
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var cleanup = scope.ServiceProvider.GetRequiredService<IRefreshTokenCleanupService>();
            await cleanup.ExecuteAsync(CancellationToken.None).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Refresh token cleanup failed (fire-and-forget).");
        }
        finally
        {
            Interlocked.Exchange(ref _isRunning, 0);
        }
    }
}
```

Registro DI (parcial — ver também Onda 2B):

```csharp
builder.Services.AddSingleton<IRefreshTokenCleanupScheduler, RefreshTokenCleanupScheduler>();
builder.Services.AddScoped<IRefreshTokenCleanupService, RefreshTokenCleanupService>();
```

#### 3.4.2. Integração em `AuthenticationService.RefreshTokenAsync`

1. Injetar `IRefreshTokenCleanupScheduler` via `AuthenticationServiceDependencies` (ou ctor direto, seguindo o padrão atual do serviço).
2. **Após** montar a resposta de sucesso da rotação (e **antes** do `return`), chamar:

```csharp
_refreshTokenCleanupScheduler.TrySchedule(); // sem await
```

3. Regras:
   - Chamar **somente em sucesso** do refresh (não em 401 / token inválido / reuse detection), para evitar trabalho inútil em ataques de força bruta;
   - Não envolver em `try/catch` no `AuthenticationService` além do que o scheduler já isola (o método `TrySchedule` não deve lançar);
   - Não passar o `CancellationToken` do request HTTP para o purge (o request pode terminar antes do cleanup).

---

### 3.5. Onda 2B — `BackgroundService` opcional (opt-in / futuro WebJob-Worker)

1. Criar `RefreshTokenCleanupBackgroundService : BackgroundService`.
2. Comportamento do loop:

```csharp
protected override async Task ExecuteAsync(CancellationToken stoppingToken)
{
    // Lê IOptionsMonitor — permite ligar/desligar sem redesenhar o serviço
    while (!stoppingToken.IsCancellationRequested)
    {
        var options = _options.CurrentValue;
        if (!options.HostedService.Enabled)
        {
            // Idle barato: não executa purge; reavalia periodicamente (ex.: 1 min)
            // Assim o App Service NÃO fica rodando limpeza continuamente.
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
            continue;
        }

        await Task.Delay(
            TimeSpan.FromSeconds(options.HostedService.EffectiveInitialDelaySeconds),
            stoppingToken);

        try
        {
            using var scope = _scopeFactory.CreateScope();
            var cleanup = scope.ServiceProvider.GetRequiredService<IRefreshTokenCleanupService>();
            await cleanup.ExecuteAsync(stoppingToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Refresh token cleanup hosted cycle failed.");
        }

        await Task.Delay(
            TimeSpan.FromHours(options.HostedService.EffectiveIntervalHours),
            stoppingToken);
    }
}
```

> [!NOTE]
> Alternativa equivalente: registrar `AddHostedService` **somente se** `HostedService:Enabled` for `true` no startup. A abordagem com idle + reavaliação é preferível para **ligar/desligar via Application Setting com restart mínimo** e para o mesmo binário servir API e futuro Worker.

3. Registrar:

```csharp
builder.Services.AddHostedService<RefreshTokenCleanupBackgroundService>();
```

4. **Migração futura para WebJob / Worker (rápida):**
   - Manter `IRefreshTokenCleanupService` como contrato estável;
   - No host do WebJob/Worker: `RefreshTokenCleanup__HostedService__Enabled=true`;
   - Na API App Service: manter `HostedService__Enabled=false` (só fire-and-forget do RefreshToken);
   - Opcionalmente desligar o gancho do RefreshToken no worker (`Enabled` continua true para o hosted) — ou deixar ambos, com anti-stampede compartilhado.

---

### 3.6. Onda 3 — Testes e Validação

#### Testes unitários obrigatórios

| Caso | Expectativa |
| :--- | :--- |
| `Enabled = false` | `DeletedCount = 0` / scheduler no-op; repo **não** chamado |
| Token com `ExpiresAtUtc` futuro | **Não** deletado |
| Token expirado há 3 dias (`RetentionDays = 7`) | **Não** deletado |
| Token expirado há 10 dias | **Deletado** |
| Token revogado com `ExpiresAtUtc` futuro | **Não** deletado |
| `RefreshTokenAsync` sucesso | `TrySchedule()` chamado **1 vez**; resposta retornada independentemente do purge |
| `RefreshTokenAsync` 401 | `TrySchedule()` **não** chamado |
| Dois `TrySchedule` dentro do `MinIntervalMinutes` | Segundo é no-op |
| Exceção no cleanup | Não propaga; refresh permanece 200 |
| `HostedService:Enabled = false` | BackgroundService **não** chama `ExecuteAsync` em ciclo de purge |
| `HostedService:Enabled = true` | BackgroundService chama o **mesmo** `IRefreshTokenCleanupService` |

#### Comandos de verificação

```bash
dotnet test backend/KinkConsentManager.sln --filter "FullyQualifiedName~RefreshTokenCleanup|FullyQualifiedName~AuthenticationService"
dotnet build backend/KinkConsentManager.sln
```

#### Smoke operacional (dev)

1. Inserir/ajustar um token de teste com `ExpiresAtUtc = UtcNow.AddDays(-10)`.
2. Configurar `RetentionDays = 7`, `MinIntervalMinutes = 0` e `HostedService:Enabled = false` em Development.
3. Chamar `POST /api/v1/auth/refresh` com token válido.
4. Confirmar: resposta do refresh imediata; em seguida (assíncrono) a linha elegível some no Supabase.
5. Confirmar que tokens com `ExpiresAtUtc` futuro **permanecem**.
6. (Opcional) Ligar `HostedService:Enabled = true` e validar um ciclo periódico sem regressão no refresh.

---

## 4. Pseudocódigo da Regra de Retenção

```text
effectiveRetentionDays = RetentionDays > 0 ? RetentionDays : 7
cutoffUtc = UtcNow - effectiveRetentionDays days

DELETE elegíveis WHERE ExpiresAtUtc < cutoffUtc
MANTER     WHERE ExpiresAtUtc >= cutoffUtc
```

Relação com emissão e gatilhos:

```text
TokenConfigurations:DaysToExpiry = vida útil do refresh token a partir da criação
RefreshTokenCleanup:RetentionDays  = vida residual no banco APÓS ExpiresAtUtc
Gatilho principal                  = RefreshTokenAsync (sucesso) → TrySchedule() fire-and-forget
Gatilho opcional                   = BackgroundService se HostedService:Enabled=true
Futuro                             = mesmo IRefreshTokenCleanupService em WebJob/Worker
```

---

## 5. Riscos e Mitigações

| Risco | Mitigação |
| :--- | :--- |
| Purge aumentar latência do refresh | Fire-and-forget sem `await`; escopo DI isolado |
| DbContext do request disposto durante o purge | `IServiceScopeFactory.CreateScope()` no scheduler/hosted |
| Stampede em muitos refreshes simultâneos | `MinIntervalMinutes` + flag `_isRunning` |
| HostedService consumir recurso no App Service | `HostedService:Enabled=false` por padrão (idle / sem ciclo) |
| Dois gatilhos ativos ao mesmo tempo | Anti-stampede compartilhado + mesma rule no service único |
| Apagar tokens ainda úteis à Reuse Detection | Janela `RetentionDays` após `ExpiresAtUtc` |
| Lock longo na tabela | Lotes (`BatchSize`) + teto por ciclo |
| Exceção em background derrubar request | `try/catch` total em `ExecuteSafeAsync` / loop hosted |
| Config inválida (`RetentionDays = 0`) | Fallback para `7` via `EffectiveRetentionDays` |

---

## 6. Ordem Recomendada de Merge Interno (sem git automático)

1. Options + appsettings (incl. `HostedService:Enabled=false`)  
2. Repositório + migration de índice  
3. `RefreshTokenCleanupService` + testes unitários  
4. `RefreshTokenCleanupScheduler` + gancho em `AuthenticationService.RefreshTokenAsync`  
5. `RefreshTokenCleanupBackgroundService` opt-in + DI  
6. `dotnet test` completo + smoke via `POST /auth/refresh`  
7. Mover docs para `docs/Features/Feito/LimpezaRefreshTokens/` após conclusão  
