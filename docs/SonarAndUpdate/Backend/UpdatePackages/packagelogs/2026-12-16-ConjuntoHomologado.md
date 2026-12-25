# Conjunto Homologado — Ciclo 2026-12-16 (Baseline Backend KinkConsentManager)

**Data:** 2026-12-16  
**Guia Genérico Base:** [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md)  
**Guia Específico:** [GuiaAtualizacaoPacotes-KinkConsentManager.md](./GuiaAtualizacaoPacotes-KinkConsentManager.md)  
**Catálogo de Travas:** [TravasTecnologicas-Conflitos-BreakingChanges.md](./TravasTecnologicas-Conflitos-BreakingChanges.md)  
**Análise de Testes:** [Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md](./Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md)  
**Ciclo Anterior:** [2026-12-05-ConjuntoHomologado.md](./2026-12-05-ConjuntoHomologado.md)  
**Escopo:** `backend/Directory.Packages.props`, `backend/Directory.Build.props`, `backend/KinkConsentManager.sln`  
**SDK:** `.NET SDK 10.0.300` (`global.json`, `rollForward: latestFeature`)

---

## 0. Decisão de EF Core neste ciclo

| Candidato | Resultado | Motivo |
| --------- | --------- | ------ |
| `Microsoft.EntityFrameworkCore` **11.0.1** | **Retido** | Exige .NET 11; fora do TFM `net10.0` |
| `Microsoft.EntityFrameworkCore` **10.0.x** | **Retido** | `SmartCoreHub.Core.SDK 20261207.2357.0` mantém alinhamento na linha EF **`9.0.23`** (TRV-01 / TRV-10) |
| `Microsoft.EntityFrameworkCore` **9.0.23** | **Mantido (teto compatível)** | Último patch estável da linha 9.x; alinhado ao SDK |
| `Npgsql.EntityFrameworkCore.PostgreSQL` **9.0.4** | **Mantido (teto 9.x)** | Último patch estável da linha 9.x; pares com EF 9 |

> Conclusão: **EF Core permanece em `9.0.23` + Npgsql `9.0.4`** respeitando TRV-01 / TRV-10.

---

## 1. Auditoria de Segurança e Vulnerabilidades

```powershell
dotnet list KinkConsentManager.sln package --vulnerable --include-transitive
```

**Resultado (2026-12-16):** os **4** projetos (`KinkConsentManager.Core`, `KinkConsentManager.API`, `KinkConsentManager.Core.Tests`, `KinkConsentManager.API.Tests`) reportam **ZERO vulnerabilidades** nas fontes NuGet oficiais.

---

## 2. Matriz Homologada (`backend/Directory.Packages.props`)

| Pacote | Versão Homologada | Delta vs ciclo 2026-12-05 | Notas |
| ------ | :---------------: | ------------------------ | ----- |
| `SmartCoreHub.Core.SDK` | **`20261207.2357.0`** | `20261205.135.0` → **`20261207.2357.0`** | TRV-10 — pin corporativo atual |
| `Microsoft.AspNetCore.Authentication.JwtBearer` | **`10.0.16`** | `10.0.15` → **`10.0.16`** | TRV-11 — patch `.NET 10` |
| `Microsoft.AspNetCore.Authentication.OpenIdConnect` | **`10.0.16`** | `10.0.15` → **`10.0.16`** | TRV-11 — patch `.NET 10` |
| `Microsoft.Bcl.Cryptography` | **`10.0.16`** | adicionado em **`10.0.16`** | patch `.NET 10` |
| `Microsoft.AspNetCore.OpenApi` | **`10.0.16`** | `10.0.15` → **`10.0.16`** | TRV-11 — patch `.NET 10` |
| `Microsoft.AspNetCore.Mvc.Testing` | **`10.0.16`** | `10.0.15` → **`10.0.16`** | API.Tests — patch `.NET 10` |
| `Microsoft.AspNetCore.TestHost` | **`10.0.16`** | `10.0.15` → **`10.0.16`** | patch `.NET 10` |
| `Microsoft.EntityFrameworkCore` (+ Design, InMemory, Relational, Tools) | **`9.0.23`** | sem mudança | TRV-01 — **teto 9.x** |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | **`9.0.4`** | sem mudança | TRV-01 — **teto 9.x** |
| `FluentValidation` (+ DI Extensions) | **`12.2.0`** | sem mudança | latest estável |
| `Riok.Mapperly` | **`4.3.1`** | sem mudança | TRV-09 — latest estável |
| `Serilog.AspNetCore` | **`10.0.0`** | sem mudança | TRV-11 alinhado (.NET 10); 11.x retido |
| `Serilog.Sinks.Console` | **`6.1.2`** | sem mudança | patch estável |
| `Serilog.Sinks.File` | **`7.0.0`** | sem mudança | `8.0.0` retido (major — ciclo dedicado) |
| `Swashbuckle.AspNetCore` (+ Annotations) | **`10.3.1`** | sem mudança | TRV-08 |
| `Microsoft.NET.Test.Sdk` | **`18.13.0`** | `18.12.0` → **`18.13.0`** | latest estável |
| `NUnit` | **`4.6.1`** | sem mudança | TRV-03 (`5.0.0` retido) |
| `NUnit3TestAdapter` | **`6.4.0`** | sem mudança | latest estável |
| `NUnit.Analyzers` | **`4.16.0`** | `4.15.0` → **`4.16.0`** | latest estável |
| `Moq` | **`4.21.0`** | sem mudança | latest estável |
| `AwesomeAssertions` | **`9.6.0`** | sem mudança | latest estável |
| `Bogus` | **`35.6.5`** | sem mudança | latest estável |
| `coverlet.collector` | **`10.1.1`** | sem mudança | latest estável |
| `coverlet.msbuild` | **`10.1.1`** | sem mudança | latest estável |

### 2.1 Latests conscientemente retidos (`dotnet list package --outdated`)

| Pacote | Homologado | Latest reportado | Motivo |
| ------ | ---------- | ---------------- | ------ |
| `Microsoft.AspNetCore.*` / JwtBearer / OpenIdConnect / Mvc.Testing | `10.0.16` | `11.0.1` | TRV-11 — runtime .NET 10 |
| `Microsoft.EntityFrameworkCore.*` | `9.0.23` | `11.0.1` | TRV-01 — SDK pin EF 9.0.23 |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | `9.0.4` | `11.0.0` | TRV-01 — teto 9.x |
| `Serilog.AspNetCore` | `10.0.0` | `11.0.1` | Alinhar com ciclo .NET 11 futuro |
| `Serilog.Sinks.File` | `7.0.0` | `8.0.0` | Major — ciclo dedicado |
| `Swashbuckle.AspNetCore*` | `10.3.1` | `11.x` | TRV-08 — OpenApi 2.x ↔ 3.x |
| `NUnit` | `4.6.1` | `5.0.0` | TRV-03 — ciclo dedicado |

---

## 3. Validações e Evidências (`2026-12-16`)

### 3.1 Restore e Compilação (`dotnet restore` + `dotnet build KinkConsentManager.sln -c Release`)
```text
Solução: KinkConsentManager.sln (4 projetos restaurados)
Status: Compilação com êxito (TreatWarningsAsErrors=true) — 0 Aviso(s), 0 Erro(s)
```

### 3.2 Suíte de Testes (`dotnet test KinkConsentManager.sln -c Release --no-build`)
```text
1. KinkConsentManager.Core.Tests:  801 aprovados, 0 falhas (Total: 801)
2. KinkConsentManager.API.Tests:   145 aprovados, 0 falhas (Total: 145)

Total Geral Backend: 946 / 946 (100% NUnit 4)
```

### 3.3 Runtime / Containers
- Dockerfile: `mcr.microsoft.com/dotnet/aspnet:10.0` + `sdk:10.0`
- Integração de testes: `CustomWebApplicationFactory` + EF InMemory (sem Testcontainers)

---

## 4. Conclusão

O backend C# .NET 10 do **KinkConsentManager** foi atualizado e revalidado sob CPM em `2026-12-16`:
- **Plataforma .NET 10 (`Microsoft.AspNetCore.*`)** elevada de `10.0.15` para **`10.0.16`** (com `Microsoft.Bcl.Cryptography` em `10.0.16`).
- **Tooling de Testes:** `Microsoft.NET.Test.Sdk` elevado para **`18.13.0`** e `NUnit.Analyzers` para **`4.16.0`**.
- **SDK:** `SmartCoreHub.Core.SDK` mantido em **`20261207.2357.0`**.
- **EF Core `9.0.23` + Npgsql `9.0.4`** mantidos — máxima versão compatível com o SDK (TRV-01).
- **0 vulnerabilidades NuGet** nos 4 projetos.
- **Travas TRV-01..04, 08..12** preservadas.
- **Baseline de testes:** **946 / 946** aprovados em NUnit 4 (801 Core + 145 API).
