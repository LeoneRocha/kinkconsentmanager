# Levantamento Funcional e Técnico — Limpeza de `UserKinkRefreshTokens` (Retenção Configurável)

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação Funcional, Regras de Negócio, Segurança LGPD e Contratos de Configuração (Backend .NET 10 + Supabase PostgreSQL)  
**Versão:** 1.2  
**Data:** 29 de Novembro de 2026  
**Status:** Pronto para Implementação  

---

## Sumário

1. [Visão Geral, Propósito e Regras de Negócio Centrais](#1-visão-geral-propósito-e-regras-de-negócio-centrais)
2. [Análise do Estado Atual no Repositório](#2-análise-do-estado-atual-no-repositório)
3. [Regras de Negócio Detalhadas (`RN-RT-01` a `RN-RT-09`)](#3-regras-de-negócio-detalhadas-rn-rt-01-a-rn-rt-09)
4. [Requisitos Funcionais (`RF-RT-01` a `RF-RT-10`)](#4-requisitos-funcionais-rf-rt-01-a-rf-rt-10)
5. [Requisitos Não-Funcionais, Segurança & LGPD (`RNF-RT-01` a `RNF-RT-09`)](#5-requisitos-não-funcionais-segurança--lgpd-rnf-rt-01-a-rnf-rt-09)
6. [Contratos de Configuração e Dados Oficiais](#6-contratos-de-configuração-e-dados-oficiais)
7. [Diagramas de Fluxo e Critérios de Aceite (Given / When / Then)](#7-diagramas-de-fluxo-e-critérios-de-aceite-given--when--then)

---

## 1. Visão Geral, Propósito e Regras de Negócio Centrais

Com a autenticação JWT (`UserKink` / `UserKinkRefreshToken`) operacional — incluindo **rotação de refresh token**, **Reuse Detection** e **logout com revogação** — a tabela `kink_consent."UserKinkRefreshTokens"` acumula registros expirados e revogados ao longo do tempo (login, refresh, logout e detecção de reúso).

Esta feature introduz uma **limpeza automática (purge)** que **remove fisicamente** da tabela os refresh tokens cuja data de expiração (`ExpiresAtUtc`) já passou há **mais dias do que a retenção configurada** em `appsettings` (padrão: **7 dias**).

### 1.1. Princípios e Decisões de Produto

| Pilar | Regra Fechada |
| :--- | :--- |
| **Gatilho principal = `RefreshToken`** | A limpeza é **automatizada no fluxo de `RefreshTokenAsync`**: sempre que o refresh for executado com sucesso, o sistema **dispara** o `IRefreshTokenCleanupService` em **modo assíncrono fire-and-forget**. |
| **Não bloquear o RefreshToken** | O disparo **não usa `await`** no caminho crítico. A resposta HTTP de refresh **não espera** o término da limpeza. Falhas do purge **nunca** alteram o status/resultado do refresh. |
| **HostedService opcional (desligado no App Service)** | Existe um `IHostedService`/`BackgroundService` **opcional**, controlado por `RefreshTokenCleanup:HostedService:Enabled` (**padrão `false`**). No App Service da API **não fica rodando** continuamente — só se habilitar explicitamente (appsettings / Application Setting). Preparado para migrar/ativar rápido em **WebJob** ou **Worker** futuro. |
| **Um único service de domínio** | Tanto o gancho do `RefreshToken` quanto o HostedService (e futuros WebJob/Worker) chamam o **mesmo** `IRefreshTokenCleanupService` — zero duplicação da regra de retenção. |
| **Critério único de elegibilidade** | Um registro é elegível para exclusão **somente** quando `ExpiresAtUtc < UtcNow − RetentionDays`. Tokens ainda dentro da validade (`ExpiresAtUtc > UtcNow`) **nunca** são apagados, mesmo que estejam revogados (`RevokedAtUtc != null` / `IsActive = false`). |
| **Retenção pós-expiração (janela de auditoria)** | Após expirar, o token permanece no banco por `RetentionDays` (padrão **7**) para preservar evidência útil à **Reuse Detection**, auditoria de rotação (`ReplacedByTokenHash`) e investigação operacional. Só depois dessa janela o purge remove a linha. |
| **Configuração via `appsettings`** | Os parâmetros (`Enabled`, `RetentionDays`, `BatchSize`, `MinIntervalMinutes`, `HostedService.*`) vivem na seção `RefreshTokenCleanup`, com override por variáveis de ambiente / App Service Application Settings. |
| **Backend-only (sem UI)** | Não há endpoint público, tela Angular nem ação manual do usuário final. |
| **Exclusão física (hard delete)** | O processo **apaga** as linhas elegíveis (`DELETE`), não apenas desativa (`IsActive = false`). Soft-delete já ocorre na revogação/rotação; aqui o objetivo é **reduzir volume e resíduos de hash** após a janela de retenção. |
| **Idempotência e segurança operacional** | Execuções repetidas sem candidatos elegíveis são no-op seguro. O purge nunca toca tokens válidos para refresh (`IsValidForRefresh == true`). |

> [!NOTE]
> **`TokenConfigurations:DaysToExpiry` (já existente)** define por quanto tempo um refresh token **recém-emitido** permanece válido (hoje = `7`).  
> **`RefreshTokenCleanup:RetentionDays` (novo)** define por quanto tempo um token **já expirado** ainda permanece no banco antes do purge (padrão = `7`). São conceitos distintos e coexistentes.

> [!IMPORTANT]
> **Decisão de arquitetura (v1.2):**  
> 1. **Caminho padrão (App Service API):** limpeza disparada no `RefreshToken` (fire-and-forget), **sem** HostedService ativo — economiza CPU/memória no plano da web app.  
> 2. **Caminho opcional:** `RefreshTokenCleanupBackgroundService` pode ser ligado por config (`HostedService:Enabled = true`) quando necessário.  
> 3. **Futuro (WebJob / Worker):** o mesmo `IRefreshTokenCleanupService` é reutilizável; basta apontar o job para o service e manter `HostedService:Enabled` (ou equivalente) só no host do worker.

---

## 2. Análise do Estado Atual no Repositório

### 2.1. O que já existe pronto no Backend

1. **Entidade `UserKinkRefreshToken`** (`Domain/Entities/UserKinkRefreshToken.cs`):
   - Campos: `Id`, `UserKinkId`, `TokenHash` (SHA-256 hex), `ExpiresAtUtc`, `RevokedAtUtc`, `ReplacedByTokenHash`, `CreatedByIp`, `CreatedAt`, `UpdatedAt`, `IsActive` (via `LongEntityBase`).
   - Método de domínio: `IsValidForRefresh(utcNow)` → `IsActive && RevokedAtUtc == null && ExpiresAtUtc > utcNow`.
2. **Fluent API & Tabela** (`UserKinkRefreshTokenConfiguration.cs` + migration `InitialCreateAuth`):
   - Tabela `kink_consent."UserKinkRefreshTokens"` no Supabase/PostgreSQL.
   - Índices: `IX_UserKinkRefreshTokens_TokenHash` (UNIQUE) e `IX_UserKinkRefreshTokens_UserKinkId`.
   - FK `UserKinkId` → `UserKinks` com `ON DELETE CASCADE`.
3. **Repositório** (`IUserKinkRefreshTokenRepository` / `UserKinkRefreshTokenRepository`):
   - `GetByTokenHashAsync` (com `Include` de `UserKink`).
   - `RevokeAllActiveByUserKinkIdAsync` (revogação em lote + soft deactivate).
   - **Ainda não existe** método de purge por `ExpiresAtUtc` + retenção.
4. **Ciclo de vida no `AuthenticationService`:**
   - Login cria token com `ExpiresAtUtc = UtcNow + DaysToExpiry`.
   - **`RefreshTokenAsync`** rota o token (revoga o antigo, grava `ReplacedByTokenHash`, cria o novo) — **ponto de integração do disparo fire-and-forget**.
   - Logout / Reuse Detection revogam tokens (`RevokedAtUtc`, `IsActive = false`) **sem apagar** a linha.
5. **Configuração JWT existente** (`TokenConfigurations` em `appsettings.json`):
   - `Minutes`, `DaysToExpiry`, `Secret`, `Issuer`, `Audience`.
   - **Não há** seção de limpeza/retenção de refresh tokens.
6. **Infraestrutura de Options já usada no projeto:**
   - Padrão `IOptions<T>` + `Configure<T>(section)` já consolidado (ex.: `ChecklistSharingCacheOptions`).

### 2.2. Frontend

- **Fora de escopo.** Nenhuma alteração em Angular, i18n de UI ou rotas.

### 2.3. Lacunas a Implementar (Escopo Desta Entrega)

- Seção `RefreshTokenCleanup` em `appsettings.json` / `appsettings.Development.json` (e documentação de env vars).
- Classe `RefreshTokenCleanupOptions` + registro DI (`Configure<RefreshTokenCleanupOptions>`).
- Método de repositório `DeleteExpiredBeforeAsync(cutoffUtc, batchSize, ct)` (exclusão em lote).
- Serviço de domínio `IRefreshTokenCleanupService` / `RefreshTokenCleanupService` (calcula cutoff, chama repo, registra métricas/logs) — **único núcleo reutilizável**.
- **Scheduler/dispatcher singleton** `IRefreshTokenCleanupScheduler` que agenda a execução **fire-and-forget** com `IServiceScopeFactory` (escopo próprio, isolado do request de refresh).
- Integração em `AuthenticationService.RefreshTokenAsync`: após sucesso do refresh, chamar `scheduler.TrySchedule()` **sem `await`**.
- **`RefreshTokenCleanupBackgroundService` opcional** (`BackgroundService`), registrado sempre, mas **só executa ciclos** quando `HostedService:Enabled = true` (padrão `false` no App Service).
- Índice de suporte à consulta de purge em `ExpiresAtUtc` (migration EF Core, se necessário para performance).
- Testes unitários (options, service, scheduler fire-and-forget, HostedService gated, integração no `RefreshTokenAsync`).

---

## 3. Regras de Negócio Detalhadas (`RN-RT-01` a `RN-RT-09`)

| ID | Regra | Descrição Fechada |
| :--- | :--- | :--- |
| **RN-RT-01** | Elegibilidade por expiração + retenção | Apagar **apenas** linhas onde `ExpiresAtUtc < DateTime.UtcNow.AddDays(-RetentionDays)`. |
| **RN-RT-02** | Retenção padrão | `RetentionDays = 7` quando não configurado ou inválido (`<= 0` → fallback seguro para `7`, **exceto** se `Enabled = false`). |
| **RN-RT-03** | Tokens válidos intocáveis | Tokens com `ExpiresAtUtc > UtcNow` **não** entram no purge, independentemente de `IsActive` / `RevokedAtUtc`. |
| **RN-RT-04** | Tokens expirados dentro da janela | Tokens com `ExpiresAtUtc` no passado, porém ainda dentro de `RetentionDays`, **permanecem** no banco (suporte a Reuse Detection / auditoria). |
| **RN-RT-05** | Hard delete | A operação remove fisicamente as linhas elegíveis; não altera `IsActive` nem grava soft-delete adicional. |
| **RN-RT-06** | Limpeza desabilitável | Se `RefreshTokenCleanup:Enabled = false`, **nenhum** caminho (scheduler nem HostedService) executa exclusões. |
| **RN-RT-07** | Processamento em lotes | Exclusões usam `BatchSize` (padrão `500`) para evitar locks longos; um ciclo pode repetir lotes até esgotar candidatos ou atingir teto por execução. |
| **RN-RT-08** | Fire-and-forget no RefreshToken | O disparo ocorre no `RefreshTokenAsync` **sem aguardar** o purge. Exceções do purge são engolidas/logadas no scheduler e **não propagam** para o caller do refresh. |
| **RN-RT-09** | HostedService opt-in | `HostedService:Enabled` padrão **`false`**. Com `true`, o `BackgroundService` roda ciclos periódicos; com `false`, o hosted **não consome recurso de loop** (idle/no-op até cancelamento do host). |

---

## 4. Requisitos Funcionais (`RF-RT-01` a `RF-RT-10`)

| ID | Requisito Funcional | Comportamento Esperado | Prioridade |
| :--- | :--- | :--- | :---: |
| **RF-RT-01** | Configurar retenção em `appsettings` | Expor seção `RefreshTokenCleanup` com `Enabled`, `RetentionDays` (padrão `7`), `BatchSize` (padrão `500`), `MinIntervalMinutes` (padrão `60`) e bloco `HostedService` (`Enabled` padrão `false`, `IntervalHours`, `InitialDelaySeconds`). | Alta |
| **RF-RT-02** | Calcular cutoff UTC | `cutoffUtc = UtcNow − TimeSpan.FromDays(RetentionDays)`. | Alta |
| **RF-RT-03** | Purge por `ExpiresAtUtc` | `DELETE FROM kink_consent."UserKinkRefreshTokens" WHERE "ExpiresAtUtc" < @cutoffUtc` (via EF / ExecuteDelete em lotes). | Alta |
| **RF-RT-04** | Disparo automático no RefreshToken | Ao concluir com sucesso `AuthenticationService.RefreshTokenAsync`, chamar `IRefreshTokenCleanupScheduler.TrySchedule()` **sem `await`**. | Alta |
| **RF-RT-05** | Não bloquear latência do refresh | O tempo de resposta do refresh **não inclui** a duração do purge; o request HTTP retorna independentemente do cleanup. | Alta |
| **RF-RT-06** | HostedService opcional | Implementar `RefreshTokenCleanupBackgroundService`; com `HostedService:Enabled = false` (padrão App Service) **não executa** ciclos periódicos. Ligar via Application Setting quando necessário. | Média |
| **RF-RT-07** | Observabilidade | Logar quantidade de linhas removidas, `cutoffUtc`, `RetentionDays`, origem do disparo (`RefreshToken` \| `HostedService`) e duração **sem** imprimir `TokenHash` completo. | Alta |
| **RF-RT-08** | Desligar sem redeploy de código | `Enabled = false` e/ou `HostedService:Enabled = false` via appsettings / App Service Application Settings. | Média |
| **RF-RT-09** | Extensão do repositório | Adicionar `DeleteExpiredBeforeAsync` em `IUserKinkRefreshTokenRepository` / implementação. | Alta |
| **RF-RT-10** | Testes automatizados | Cobrir cutoff, fire-and-forget no refresh, HostedService gated (`Enabled` true/false), preservação de tokens e options inválidas. | Alta |

---

## 5. Requisitos Não-Funcionais, Segurança & LGPD (`RNF-RT-01` a `RNF-RT-09`)

- **RNF-RT-01 — Minimização de dados:** Remover hashes de refresh tokens e metadados de sessão (`CreatedByIp`, `ReplacedByTokenHash`) após a janela de retenção, alinhado à minimização LGPD.
- **RNF-RT-02 — Sem vazamento em logs:** Proibido logar `TokenHash`, `ReplacedByTokenHash` ou IP completo em nível Information; usar apenas contagens e IDs agregados.
- **RNF-RT-03 — Não impactar autenticação ativa:** O purge não pode causar logout de sessões válidas, nem alterar o resultado/latência crítica de `RefreshTokenAsync`.
- **RNF-RT-04 — Performance no App Service:** Padrão operacional = **sem loop de HostedService**; limpeza sob demanda do refresh. HostedService só sob demanda operacional / futuro worker.
- **RNF-RT-05 — Resiliência do fire-and-forget:** Qualquer exceção no purge é capturada no scheduler, logada e descartada em relação ao request de refresh. O host da API permanece estável.
- **RNF-RT-06 — Escopo de DI isolado:** Scheduler e HostedService criam **`IServiceScope` próprio** (via `IServiceScopeFactory`) — **nunca** reutilizar o DbContext scoped do request HTTP de refresh.
- **RNF-RT-07 — Anti-stampede:** `MinIntervalMinutes` (padrão `60`) no scheduler do refresh; o HostedService usa seu próprio `IntervalHours` e compartilha o service (e idealmente a mesma exclusão mútua/`_isRunning` do scheduler, se ambos ativos).
- **RNF-RT-08 — Preparado para WebJob/Worker:** A regra de negócio fica só em `IRefreshTokenCleanupService`. Migrar = hospedar o mesmo service em WebJob/Worker e ligar `HostedService:Enabled` (ou entrypoint do job) **sem reescrever** a limpeza.
- **RNF-RT-09 — Governança Git:** Proibido `git commit` / `git push` / abertura de PR automática; sem alteração de frontend nesta feature.

---

## 6. Contratos de Configuração e Dados Oficiais

### 6.1. Seção `appsettings` (nova)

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

| Propriedade | Tipo | Padrão | Descrição |
| :--- | :--- | :---: | :--- |
| `Enabled` | `bool` | `true` | Master switch: liga/desliga **qualquer** purge (refresh + hosted). |
| `RetentionDays` | `int` | `7` | Dias após `ExpiresAtUtc` em que o registro ainda é mantido. Elegível quando `ExpiresAtUtc < UtcNow − RetentionDays`. |
| `BatchSize` | `int` | `500` | Máximo de linhas por comando de exclusão. |
| `MinIntervalMinutes` | `int` | `60` | Cooldown do disparo via `RefreshToken` (anti-stampede). `0` = sem cooldown. |
| `HostedService:Enabled` | `bool` | **`false`** | Opt-in do `BackgroundService`. **Manter `false` no App Service da API** para não consumir recurso em loop. |
| `HostedService:IntervalHours` | `int` | `24` | Intervalo entre ciclos quando o HostedService está ligado. |
| `HostedService:InitialDelaySeconds` | `int` | `60` | Atraso após start do host antes do 1º ciclo (só se HostedService ativo). |

**App Service Application Settings (exemplos):**

| Setting | Valor típico API App Service | Valor típico futuro WebJob/Worker |
| :--- | :--- | :--- |
| `RefreshTokenCleanup__Enabled` | `true` | `true` |
| `RefreshTokenCleanup__HostedService__Enabled` | **`false`** | **`true`** |
| `RefreshTokenCleanup__HostedService__IntervalHours` | `24` | `6`–`24` |

### 6.2. Options C#

```csharp
public sealed class RefreshTokenCleanupOptions
{
    public const string SectionName = "RefreshTokenCleanup";

    public bool Enabled { get; set; } = true;
    public int RetentionDays { get; set; } = 7;
    public int BatchSize { get; set; } = 500;
    public int MinIntervalMinutes { get; set; } = 60;
    public HostedServiceOptions HostedService { get; set; } = new();

    public int EffectiveRetentionDays => RetentionDays > 0 ? RetentionDays : 7;
    public int EffectiveBatchSize => BatchSize > 0 ? BatchSize : 500;
    public int EffectiveMinIntervalMinutes => MinIntervalMinutes < 0 ? 60 : MinIntervalMinutes;
}

public sealed class HostedServiceOptions
{
    public bool Enabled { get; set; } = false; // opt-in; false no App Service
    public int IntervalHours { get; set; } = 24;
    public int InitialDelaySeconds { get; set; } = 60;

    public int EffectiveIntervalHours => IntervalHours > 0 ? IntervalHours : 24;
    public int EffectiveInitialDelaySeconds => InitialDelaySeconds >= 0 ? InitialDelaySeconds : 60;
}
```

### 6.3. Contrato de Repositório (extensão)

```csharp
/// <summary>
/// Remove fisicamente refresh tokens com ExpiresAtUtc estritamente anterior ao cutoff informado.
/// </summary>
/// <returns>Quantidade de linhas excluídas neste lote.</returns>
Task<int> DeleteExpiredBeforeAsync(
    DateTime cutoffUtc,
    int batchSize,
    CancellationToken cancellationToken = default);
```

### 6.4. Scheduler (disparo fire-and-forget)

```csharp
public interface IRefreshTokenCleanupScheduler
{
    /// <summary>
    /// Agenda a limpeza em background sem bloquear o caller.
    /// Não lança exceções para o fluxo de RefreshToken.
    /// </summary>
    void TrySchedule();
}
```

### 6.5. Resultado do ciclo (interno)

```csharp
public sealed record RefreshTokenCleanupResult(
    DateTime CutoffUtc,
    int RetentionDays,
    int DeletedCount,
    TimeSpan Duration,
    bool SkippedBecauseDisabled);
```

### 6.6. Predicado SQL / LINQ canônico

```csharp
// Elegível para exclusão:
t.ExpiresAtUtc < cutoffUtc
// onde cutoffUtc = DateTime.UtcNow.AddDays(-effectiveRetentionDays)
```

**Exemplos (RetentionDays = 7, UtcNow = 2026-11-29 16:00Z):**

| `ExpiresAtUtc` | Situação | Ação do purge |
| :--- | :--- | :--- |
| `2026-12-06` | Ainda válido | **Manter** |
| `2026-11-28` | Expirado há ~1 dia | **Manter** (dentro da retenção) |
| `2026-11-20` | Expirado há ~9 dias | **Apagar** |
| `2026-11-15` + `RevokedAtUtc` preenchido | Expirado há 14 dias (revogado antes) | **Apagar** |
| `2026-12-05` + `IsActive = false` | Revogado, mas ainda não expirou | **Manter** até expirar + retenção |

### 6.7. Integração no `RefreshTokenAsync` (contrato comportamental)

```csharp
// Pseudocódigo — caminho crítico do refresh NÃO aguarda o purge:
var response = /* ... rotação + persistência do refresh ... */;

if (response.Success) // ou equivalente StatusCode 200
{
    // Fire-and-forget: sem await, sem Task.Wait, sem Continuação no request
    _refreshTokenCleanupScheduler.TrySchedule();
}

return response;
```

---

## 7. Diagramas de Fluxo e Critérios de Aceite (Given / When / Then)

### 7.1. Fluxo RefreshToken + limpeza assíncrona (caminho padrão)

```mermaid
flowchart TD
    Req([POST /api/v1/auth/refresh]) --> Refresh[AuthenticationService.RefreshTokenAsync]
    Refresh --> Ok{Refresh sucesso?}
    Ok -->|Não| Fail[Retorna 401/erro ao cliente]
    Ok -->|Sim| Schedule["TrySchedule() — sem await"]
    Schedule --> Return[Retorna 200 + novos tokens imediatamente]
    Schedule -. fire-and-forget .-> Bg[Scheduler em background]
    Bg --> Enabled{Enabled e cooldown OK?}
    Enabled -->|Não| Skip[No-op / skip]
    Enabled -->|Sim| Scope[Cria IServiceScope isolado]
    Scope --> Service[IRefreshTokenCleanupService.ExecuteAsync]
    Service --> Log[Log DeletedCount + Duration]
```

### 7.2. HostedService opcional (opt-in / futuro WebJob-Worker)

```mermaid
flowchart TD
    Boot([API / Worker host sobe]) --> HS[RefreshTokenCleanupBackgroundService]
    HS --> Gate{HostedService.Enabled?}
    Gate -->|false padrão App Service| Idle[Idle — sem loop de purge / sem consumir recurso de ciclo]
    Gate -->|true| Delay[InitialDelaySeconds]
    Delay --> Master{RefreshTokenCleanup.Enabled?}
    Master -->|Não| WaitSkip[Aguarda IntervalHours]
    Master -->|Sim| Run[IRefreshTokenCleanupService.ExecuteAsync]
    Run --> Wait[Aguarda IntervalHours]
    WaitSkip --> Gate
    Wait --> Gate
```

### 7.3. Critérios de Aceite

| ID | Given | When | Then |
| :--- | :--- | :--- | :--- |
| **CA-RT-01** | Existem tokens com `ExpiresAtUtc` há mais de 7 dias; `RetentionDays = 7` | Um refresh bem-sucedido dispara o scheduler e o ciclo roda | Esses tokens são removidos; tokens válidos e expirados há ≤ 7 dias permanecem. |
| **CA-RT-02** | `Enabled = false` | Refresh bem-sucedido chama `TrySchedule()` | Nenhuma exclusão ocorre. |
| **CA-RT-03** | Token revogado (`IsActive = false`) com `ExpiresAtUtc` no futuro | Ciclo de purge executa | O token **não** é apagado. |
| **CA-RT-04** | `RetentionDays` ausente no appsettings | A API sobe | Options usam padrão `7`. |
| **CA-RT-05** | Purge demora / falha no banco | Refresh é chamado | Cliente recebe a resposta do refresh **normalmente**; falha do purge só aparece em log. |
| **CA-RT-06** | Vários refreshes em sequência dentro de `MinIntervalMinutes` | Cada um chama `TrySchedule()` | Apenas a primeira execução elegível no intervalo roda o purge (anti-stampede); demais são no-op. |
| **CA-RT-07** | Teste unitário do `RefreshTokenAsync` | Refresh sucesso | Verifica que `TrySchedule()` foi invocado **e** que o método retornou sem aguardar o purge. |
| **CA-RT-08** | `HostedService:Enabled = false` (padrão App Service) | API sobe e permanece idle | Nenhum ciclo periódico de purge é executado pelo BackgroundService. |
| **CA-RT-09** | `HostedService:Enabled = true` | Passa `IntervalHours` após delay inicial | O BackgroundService chama o **mesmo** `IRefreshTokenCleanupService`. |

---

## 8. Fora de Escopo (desta entrega)

- Provisionamento Azure do WebJob/Worker Service em si (apenas **preparação** no código/options para migração rápida).
- Endpoint HTTP administrativo de purge manual.
- UI Angular / i18n de frontend.
- Alteração de `TokenConfigurations:DaysToExpiry` ou da lógica de emissão/rotação (além do gancho fire-and-forget).
- Arquivamento cold-storage / exportação dos tokens antes do delete.
- Limpeza de outras tabelas (`UserKinkCheclists`, logs, etc.).
