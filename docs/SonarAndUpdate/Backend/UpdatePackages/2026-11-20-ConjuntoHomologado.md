# Conjunto Homologado — Ciclo 2026-11-20 (Baseline Backend KinkConsentManager)

> **Histórico:** supersedido por [2026-11-29-ConjuntoHomologado.md](./2026-11-29-ConjuntoHomologado.md) (revalidação com EF `9.0.23` confirmado como teto SDK e suíte **248** testes). Mantido como evidência do baseline anterior.

**Data:** 2026-11-20 (revisão documental alinhada ao repositório: 2026-11-29)  
**Guia Genérico Base:** [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md)  
**Guia Específico:** [GuiaAtualizacaoPacotes-KinkConsentManager.md](./GuiaAtualizacaoPacotes-KinkConsentManager.md)  
**Catálogo de Travas:** [TravasTecnologicas-Conflitos-BreakingChanges.md](./TravasTecnologicas-Conflitos-BreakingChanges.md)  
**Análise de Testes:** [Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md](./Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md)  
**Escopo:** `backend/Directory.Packages.props`, `backend/Directory.Build.props`, `backend/KinkConsentManager.sln`  

**Exclusões explícitas (travas preservadas):**
- **TRV-01:** `Microsoft.EntityFrameworkCore.*` em **`9.0.23`**; `Npgsql.EntityFrameworkCore.PostgreSQL` em **`9.0.4`** (não elevar para 10/11 sem ciclo + SDK).
- **TRV-02:** MediatR permanece transitivo via `SmartCoreHub.Core.SDK` sob linha OSS **12.5.x** — não adicionar MediatR 13+ direto.
- **TRV-03:** `NUnit` **`4.6.1`** / `NUnit.Analyzers` **`4.15.0`** (NUnit 5.0.0 disponível no NuGet, retido).
- **TRV-04:** xUnit **não utilizado** neste repositório.
- **TRV-08:** `Swashbuckle.AspNetCore*` **`10.3.1`** (Swashbuckle 11 incompatível com OpenApi 10.x).
- **TRV-09:** Mapeamento via **`Riok.Mapperly 4.3.1`** — AutoMapper vedado.
- **TRV-10:** `SmartCoreHub.Core.SDK` pinado em **`20261120.2351.0`**.
- **TRV-11:** `Microsoft.AspNetCore.*` em **`10.0.15`** (não saltar para 11.0.0 sem upgrade de runtime/Docker).

---

## 1. Auditoria de Segurança e Vulnerabilidades

```powershell
dotnet list KinkConsentManager.sln package --vulnerable --include-transitive
```

**Resultado (2026-11-29):** os **4** projetos da solution (`Core`, `API`, `Core.Tests`, `API.Tests`) reportam **ZERO vulnerabilidades** nas fontes NuGet oficiais.

---

## 2. Matriz Homologada (`backend/Directory.Packages.props`)

| Pacote | Versão Homologada | Notas |
| ------ | :---------------: | ----- |
| `SmartCoreHub.Core.SDK` | **`20261120.2351.0`** | TRV-10 — SDK corporativo |
| `Microsoft.AspNetCore.Authentication.JwtBearer` | **`10.0.15`** | TRV-11 |
| `Microsoft.AspNetCore.OpenApi` | **`10.0.15`** | TRV-11 |
| `Microsoft.AspNetCore.Mvc.Testing` | **`10.0.15`** | API.Tests |
| `Microsoft.AspNetCore.TestHost` | **`10.0.15`** | — |
| `Microsoft.EntityFrameworkCore` (+ Design, InMemory, Relational, Tools) | **`9.0.23`** | TRV-01 |
| `Npgsql.EntityFrameworkCore.PostgreSQL` | **`9.0.4`** | TRV-01 |
| `FluentValidation` (+ DI Extensions) | **`12.2.0`** | — |
| `Riok.Mapperly` | **`4.3.1`** | TRV-09 |
| `Serilog.AspNetCore` | **`10.0.0`** | — |
| `Serilog.Sinks.Console` | **`6.1.1`** | — |
| `Serilog.Sinks.File` | **`7.0.0`** | — |
| `Swashbuckle.AspNetCore` (+ Annotations) | **`10.3.1`** | TRV-08 |
| `Microsoft.NET.Test.Sdk` | **`18.12.0`** | — |
| `NUnit` | **`4.6.1`** | TRV-03 |
| `NUnit3TestAdapter` | **`6.3.1`** | — |
| `NUnit.Analyzers` | **`4.15.0`** | TRV-03 |
| `Moq` | **`4.21.0`** | — |
| `AwesomeAssertions` | **`9.6.0`** | — |
| `Bogus` | **`35.6.5`** | — |
| `coverlet.collector` | **`10.1.1`** | — |
| `coverlet.msbuild` | **`10.1.1`** | — |

### 2.1 Latests conscientemente retidos (`dotnet list package --outdated`)

| Pacote | Homologado | Latest reportado | Motivo |
| ------ | ---------- | ---------------- | ------ |
| `Microsoft.AspNetCore.*` / JwtBearer / Mvc.Testing | `10.0.15` | `11.0.0` | TRV-11 — runtime .NET 10 |
| `Microsoft.EntityFrameworkCore.*` / Npgsql | `9.0.23` / `9.0.4` | `11.0.0` | TRV-01 |
| `Serilog.AspNetCore` | `10.0.0` | `11.0.0` | Alinhar com ciclo .NET 11 futuro |
| `NUnit` | `4.6.1` | `5.0.0` | TRV-03 |

---

## 3. Validações e Evidências

### 3.1 Compilação (`dotnet build -c Release`)
```text
Solução: KinkConsentManager.sln (4 projetos)
Status: Compilação com TreatWarningsAsErrors=true — 0 erros esperados no baseline homologado.
```

### 3.2 Suíte de Testes (`dotnet test -c Release --list-tests` / execução)
```text
1. KinkConsentManager.Core.Tests:  209 testes
2. KinkConsentManager.API.Tests:    36 testes

Total Geral Backend: 245 testes (baseline 100% NUnit 4)
```

### 3.3 Runtime / Containers
- Dockerfile: `mcr.microsoft.com/dotnet/aspnet:10.0` + `sdk:10.0`
- Integração de testes: `CustomWebApplicationFactory` + EF InMemory (sem Testcontainers)

---

## 4. Conclusão

O backend C# .NET 10 do **KinkConsentManager** está documentado e pinado sob CPM com:
- 0 vulnerabilidades no inventário NuGet (4 projetos).
- Travas TRV-01, 02, 03, 04, 08, 09, 10 e 11 registradas.
- Baseline de **245** testes NUnit 4 alinhado aos guias de cobertura e code smell do repositório.
