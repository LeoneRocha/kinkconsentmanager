# Conjunto Homologado — Ciclo 2026-12-05 (Baseline Backend KinkConsentManager)

**Data:** 2026-12-05  
**Guia Genérico Base:** [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md)  
**Guia Específico:** [GuiaAtualizacaoPacotes-KinkConsentManager.md](./GuiaAtualizacaoPacotes-KinkConsentManager.md)  
**Catálogo de Travas:** [TravasTecnologicas-Conflitos-BreakingChanges.md](./TravasTecnologicas-Conflitos-BreakingChanges.md)  
**Análise de Testes:** [Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md](./Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md)  
**Ciclo Anterior:** [2026-11-29-ConjuntoHomologado.md](./2026-11-29-ConjuntoHomologado.md)  
**Escopo:** `backend/Directory.Packages.props`, `backend/Directory.Build.props`, `backend/KinkConsentManager.sln`  
**SDK:** `.NET SDK 10.0.300` (`global.json`, `rollForward: latestFeature`)

---

## 0. Decisão de EF Core neste ciclo

| Candidato | Resultado | Motivo |
| --------- | --------- | ------ |
| `Microsoft.EntityFrameworkCore` **11.0.0** | **Retido** | Exige .NET 11; fora do TFM `net10.0` |
| `Microsoft.EntityFrameworkCore` **10.0.15** | **Retido** | `SmartCoreHub.Core.SDK 20261205.135.0` declara dependência explícita de EF **`9.0.23`** |
| `Microsoft.EntityFrameworkCore` **9.0.23** | **Mantido (teto compatível)** | Último patch estável da linha 9.x; alinhado ao SDK |
| `Npgsql.EntityFrameworkCore.PostgreSQL` **9.0.4** | **Mantido (teto 9.x)** | Último patch estável da linha 9.x; pares com EF 9 |

> Conclusão: **não foi possível elevar o EF** além de `9.0.23` sem romper o pin do SDK (TRV-01 / TRV-10).

---

## 1. Auditoria de Segurança e Vulnerabilidades

```powershell
dotnet list KinkConsentManager.sln package --vulnerable --include-transitive
```

**Resultado (2026-12-05):** os **4** projetos (`Core`, `API`, `Core.Tests`, `API.Tests`) reportam **ZERO vulnerabilidades** nas fontes NuGet oficiais.

---

## 2. Matriz Homologada (`backend/Directory.Packages.props`)

| Pacote | Versão Homologada | Delta vs ciclo 2026-11-29 | Notas |
| ------ | :---------------: | ------------------------ | ----- |
| `SmartCoreHub.Core.SDK` | **`20261205.135.0`** | `20261120.2351.0` → **`20261205.135.0`** | TRV-10 + TRV-12 (`BaseUrl` → `ServiceEndpointUrl`) |
| `Microsoft.AspNetCore.Authentication.JwtBearer` | **`10.0.15`** | sem mudança | TRV-11 — teto `10.0.x` |
| `Microsoft.AspNetCore.OpenApi` | **`10.0.15`** | sem mudança | TRV-11 |
| `Microsoft.AspNetCore.Mvc.Testing` | **`10.0.15`** | sem mudança | API.Tests |
| `Microsoft.AspNetCore.TestHost` | **`10.0.15`** | sem mudança | — |
| `Microsoft.EntityFrameworkCore` (+ Design, InMemory, Relational, Tools) | **`9.0.23`** | sem mudança | TRV-01 — **teto 9.x** |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | **`9.0.4`** | sem mudança | TRV-01 — **teto 9.x** |
| `FluentValidation` (+ DI Extensions) | **`12.2.0`** | sem mudança | latest estável |
| `Riok.Mapperly` | **`4.3.1`** | sem mudança | TRV-09 — latest estável |
| `Serilog.AspNetCore` | **`10.0.0`** | sem mudança | TRV-11 alinhado (.NET 10); 11.x retido |
| `Serilog.Sinks.Console` | **`6.1.2`** | `6.1.1` → **`6.1.2`** | patch estável |
| `Serilog.Sinks.File` | **`7.0.0`** | sem mudança | `8.0.0` retido (major — ciclo dedicado) |
| `Swashbuckle.AspNetCore` (+ Annotations) | **`10.3.1`** | sem mudança | TRV-08 |
| `Microsoft.NET.Test.Sdk` | **`18.12.0`** | sem mudança | latest estável |
| `NUnit` | **`4.6.1`** | sem mudança | TRV-03 (`5.0.0` retido) |
| `NUnit3TestAdapter` | **`6.4.0`** | `6.3.1` → **`6.4.0`** | latest estável |
| `NUnit.Analyzers` | **`4.15.0`** | sem mudança | latest estável |
| `Moq` | **`4.21.0`** | sem mudança | latest estável |
| `AwesomeAssertions` | **`9.6.0`** | sem mudança | latest estável |
| `Bogus` | **`35.6.5`** | sem mudança | latest estável |
| `coverlet.collector` | **`10.1.1`** | sem mudança | latest estável |
| `coverlet.msbuild` | **`10.1.1`** | sem mudança | latest estável |

### 2.1 Latests conscientemente retidos (`dotnet list package --outdated`)

| Pacote | Homologado | Latest reportado | Motivo |
| ------ | ---------- | ---------------- | ------ |
| `Microsoft.AspNetCore.*` / JwtBearer / Mvc.Testing | `10.0.15` | `11.0.0` | TRV-11 — runtime .NET 10 |
| `Microsoft.EntityFrameworkCore.*` | `9.0.23` | `11.0.0` (também existe `10.0.15`) | TRV-01 — SDK pin EF 9.0.23 |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | `9.0.4` | `11.0.0` (também existe `10.0.4`) | TRV-01 |
| `Serilog.AspNetCore` | `10.0.0` | `11.0.1` | Alinhar com ciclo .NET 11 futuro |
| `Serilog.Sinks.File` | `7.0.0` | `8.0.0` | Major — ciclo dedicado |
| `Swashbuckle.AspNetCore*` | `10.3.1` | `11.x` | TRV-08 — OpenApi 2.x ↔ 3.x |
| `NUnit` | `4.6.1` | `5.0.0` | TRV-03 — ciclo dedicado |

### 2.2 Breaking change do SDK (NotificationDispatch)

Com `SmartCoreHub.Core.SDK` **`20261205.135.0`** (PR 176 no SmartCoreHub):

| Antes | Depois |
| ----- | ------ |
| `SmartCoreHub:NotificationDispatch:BaseUrl` | **`ServiceEndpointUrl`** |
| Contorno local de DI (2 construtores / `ActivatorUtilities`) | **Removido** — SDK marca `[ActivatorUtilitiesConstructor]` no ctor de 2 args |

Ajustes neste ciclo: `appsettings.json`, `AccountNotificationExtensions.IsNotificationDispatchConfigured`, testes de DI e comentários. App Settings / Key Vault devem usar `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` (ver [GUIA_VARIAVEIS_APP_SERVICE.md](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md)).

---

## 3. Validações e Evidências (`2026-12-05`)

### 3.1 Compilação (`dotnet build KinkConsentManager.sln -c Release`)
```text
Solução: KinkConsentManager.sln (4 projetos)
Status: Compilação com TreatWarningsAsErrors=true — 0 erros, 0 avisos
```

### 3.2 Suíte de Testes (`dotnet test KinkConsentManager.sln -c Release`)
```text
1. KinkConsentManager.Core.Tests:  315 aprovados
2. KinkConsentManager.API.Tests:    48 aprovados

Total Geral Backend: 363 / 363 (100% NUnit 4)
```

### 3.3 Runtime / Containers
- Dockerfile: `mcr.microsoft.com/dotnet/aspnet:10.0` + `sdk:10.0`
- Integração de testes: `CustomWebApplicationFactory` + EF InMemory (sem Testcontainers)

---

## 4. Conclusão

O backend C# .NET 10 do **KinkConsentManager** foi revalidado sob CPM:
- **SDK** elevado para **`20261205.135.0`** com migração `BaseUrl` → `ServiceEndpointUrl` (TRV-12) e remoção do contorno de DI.
- **EF Core `9.0.23` + Npgsql `9.0.4`** — máxima versão compatível com o SDK.
- Patch: `Serilog.Sinks.Console` `6.1.2`, `NUnit3TestAdapter` `6.4.0`.
- 0 vulnerabilidades NuGet nos 4 projetos.
- Travas TRV-01..04, 08..12 preservadas / atualizadas.
- Baseline de testes: **363** NUnit 4 (315 Core + 48 API).
