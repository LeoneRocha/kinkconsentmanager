# Guia de Atualização de Pacotes — KinkConsentManager

**Documento:** Guia operacional específico da solução backend  
**Solução:** [KinkConsentManager.sln](../../../backend/KinkConsentManager.sln)  
**Target Framework:** `.NET 10` (`net10.0`)  
**SDK de Referência:** `.NET SDK 10.0.300+` ([global.json](../../../backend/global.json))  
**Governança de Pacotes:** Central Package Management via [backend/Directory.Packages.props](../../../backend/Directory.Packages.props)  
**SDK Corporativo:** `SmartCoreHub.Core.SDK` `20261225.2049.0` (NuGet)  
**Guia-Base Genérico:** [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md)  
**Matriz de Travas:** [TravasTecnologicas-Conflitos-BreakingChanges.md](./TravasTecnologicas-Conflitos-BreakingChanges.md)  
**Análise de Stack de Testes:** [Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md](./Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md)  
**Ciclo Homologado de Referência:** [2026-12-25-ConjuntoHomologado.md](./packagelogs/2026-12-25-ConjuntoHomologado.md)  
**Data:** 2026-12-25  

---

## 1. Objetivo e Contexto da Solução

Padronizar a rotina de atualização de dependências no **KinkConsentManager Backend**, assegurando:

1. **Integridade da API REST:** Estabilidade de [KinkConsentManager.API](../../../backend/APIs/KinkConsentManager.API/KinkConsentManager.API.csproj) (JWT, checklists, share público, middlewares de segurança).
2. **Alinhamento ao SmartCoreHub.Core.SDK:** O Core consome o SDK via NuGet; bumps de EF Core, MediatR e primitivas devem respeitar o grafo do SDK pinado.
3. **Persistência PostgreSQL / Supabase:** EF Core 9 + Npgsql; migrations em `Infrastructure/Migrations/PostgreSql` sem DDL acidental.
4. **Mapeamento OSS (Mapperly):** Manter `Riok.Mapperly` + `MapperlySmartCoreHubMapperAdapter` — **nunca** introduzir AutoMapper.
5. **Suíte de Testes NUnit 4:** 100% de sucesso nos **1445** testes (1289 Core + 156 API), Coverlet e CI (Azure DevOps / GitLab / GitHub).
6. **Frontend companion (quando no ciclo monorepo):** Validar build/test do frontend se o ciclo incluir pacotes compartilhados de pipeline.

---

## 2. Mapa Arquitetural dos Projetos

```mermaid
flowchart TD
    subgraph Host["1. Host HTTP (.NET 10)"]
        API["KinkConsentManager.API"]
        ApiTests["KinkConsentManager.API.Tests\n(156 — NUnit 4)"]
    end

    subgraph Core["2. Core unificado"]
        Domain["Domain/"]
        Infra["Infrastructure/\n(EF Core 9.0.23 + Npgsql 9.0.4)"]
        Service["Service/\n(CQRS via SDK MediatRAdapter,\nMapperly, JWT, DI)"]
        CoreTests["KinkConsentManager.Core.Tests\n(1289 — NUnit 4)"]
    end

    subgraph NuGet["3. SmartCoreHub.Core.SDK"]
        SDK["20261225.2049.0"]
    end

    API --> Service
    ApiTests --> API
    Service --> Domain
    Service --> Infra
    Infra --> Domain
    Domain --> SDK
    Infra --> SDK
    Service --> SDK
    CoreTests -.-> Domain
    CoreTests -.-> Infra
    CoreTests -.-> Service
```

---

## 3. Inventário de Projetos da Solução

| Projeto | Caminho | Tipo | TFM | Pack? | Suíte de Testes |
| ------- | ------- | ---- | --- | ----- | --------------- |
| **KinkConsentManager.API** | `backend/APIs/KinkConsentManager.API/` | Web API | `net10.0` | Não | API.Tests (156) |
| **KinkConsentManager.API.Tests** | `backend/APIs/KinkConsentManager.API.Tests/` | Test | `net10.0` | Não | Controllers + Integration (156) |
| **KinkConsentManager.Core** | `backend/Core/KinkConsentManager.Core/` | Class Library | `net10.0` | Não | Core.Tests (1289) |
| **KinkConsentManager.Core.Tests** | `backend/Core/KinkConsentManager.Core.Tests/` | Test | `net10.0` | Não | Domain / Infra / Service |

---

## 4. Mapeamento de Dependências por Blocos ([Directory.Packages.props](../../../backend/Directory.Packages.props))

### Bloco SDK — SmartCoreHub.Core.SDK
- `SmartCoreHub.Core.SDK` (**`20261225.2049.0`**) — pin deliberado; elevar apenas após ler release notes do SDK e revalidar EF/MediatR/Swagger/NotificationDispatch (TRV-12).

### Bloco A — Plataforma .NET 10
Alinhados no patch **10.0.16** (não subir para `11.0.0` sem upgrade de runtime):
- `Microsoft.AspNetCore.Authentication.JwtBearer`
- `Microsoft.AspNetCore.Authentication.OpenIdConnect`
- `Microsoft.Bcl.Cryptography`
- `Microsoft.AspNetCore.OpenApi`
- `Microsoft.AspNetCore.Mvc.Testing`
- `Microsoft.AspNetCore.TestHost`

### Bloco B — Persistência (EF Core 9 + Npgsql — TRV-01)
> [!IMPORTANT]
> **TRV-01:** Família `Microsoft.EntityFrameworkCore.*` fixada em **`9.0.23`** (último patch 9.x) e `Npgsql.EntityFrameworkCore.PostgreSQL` em **`9.0.4`** (último patch 9.x), alinhada ao `SmartCoreHub.Core.SDK` (`Microsoft.EntityFrameworkCore` **9.0.23** no `.nuspec`). **Não** elevar para EF `10.0.15` / `11.0.0` enquanto o SDK não publicar suporte homologado.

### Bloco C — OpenAPI, Logging
- `Swashbuckle.AspNetCore` / `Annotations` (**`10.3.1`** — TRV-08; Swashbuckle 11 conflita com OpenApi 10.x)
- `Serilog.AspNetCore` (`10.0.0`), `Serilog.Sinks.Console` (`6.1.2`), `Serilog.Sinks.File` (`7.0.0` — `8.0.0` retido)

### Bloco D — Validação e Mapeamento
- `FluentValidation` / `DependencyInjectionExtensions` (`12.2.0`)
- `Riok.Mapperly` (`4.3.1`) — Apache-2.0; substituto deliberado do AutoMapper
- MediatR **não** é PackageReference direto: chega via SDK (`AddSmartCoreHubMediatRAdapter`) sob pin OSS **12.5.x** (TRV-02)

### Bloco E — Testes (NUnit 4 apenas)
> [!NOTE]
> **TRV-03:** `NUnit` **`4.6.1`** / `NUnit.Analyzers` **`4.16.0`**. **Não** há xUnit neste repositório (ver análise de stack de testes).
- `Microsoft.NET.Test.Sdk` (`18.13.0`)
- `NUnit3TestAdapter` (`6.4.0`)
- `Moq` (`4.21.0`), `AwesomeAssertions` (`9.6.0`), `Bogus` (`35.6.5`)
- `coverlet.collector` / `coverlet.msbuild` (`10.1.1`)

**Ausentes de propósito (não adicionar sem RFC):** Pomelo, MongoDB, Redis client, Aspire, OpenTelemetry direto, AutoMapper, PDFsharp, Testcontainers, Moq.EntityFrameworkCore, xUnit.

---

## 5. Roteiro Operacional Passo a Passo

### Passo 1: Diagnóstico Baseline

```powershell
cd c:\git\kinkconsentmanager\backend

dotnet --list-sdks
dotnet list KinkConsentManager.sln package --outdated
dotnet list KinkConsentManager.sln package --vulnerable --include-transitive
```

---

### Passo 2: Aplicação no Directory.Packages.props

Editar [backend/Directory.Packages.props](../../../backend/Directory.Packages.props) por blocos coesos, respeitando TRV-01..12 aplicáveis.

---

### Passo 3: Restore e Build

```powershell
dotnet restore KinkConsentManager.sln
dotnet build KinkConsentManager.sln -c Release
```

- **Aceite:** 0 erros (`TreatWarningsAsErrors=true`).

---

### Passo 4: Testes e Cobertura

```powershell
dotnet test KinkConsentManager.sln -c Release --no-build

dotnet test KinkConsentManager.sln -c Release --no-build `
  --collect:"XPlat Code Coverage" `
  -- DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=cobertura,opencover
```

**Baseline esperado (`2026-12-25`):**
- `KinkConsentManager.Core.Tests`: **1289** aprovados
- `KinkConsentManager.API.Tests`: **156** aprovados
- **Total: 1445 / 1445 (100%)**

---

### Passo 5: Migration Temporária (após bump EF)

```powershell
dotnet ef migrations add ValidacaoPosUpdateTemp `
  --project Core/KinkConsentManager.Core/KinkConsentManager.Core.csproj `
  --startup-project APIs/KinkConsentManager.API/KinkConsentManager.API.csproj `
  --context KinkConsentManagerDbContext

# Inspecionar Up()/Down() — vazios → ok
dotnet ef migrations remove --force `
  --project Core/KinkConsentManager.Core/KinkConsentManager.Core.csproj `
  --startup-project APIs/KinkConsentManager.API/KinkConsentManager.API.csproj
```

---

### Passo 6: Smoke Test da API

```powershell
dotnet run --project APIs/KinkConsentManager.API/KinkConsentManager.API.csproj
# Validar /health (ou health do SDK) e Swagger/OpenAPI
```

---

### Passo 7: Docker (opcional no ciclo)

```powershell
docker build -f APIs/KinkConsentManager.API/Dockerfile -t kinkconsentmanager-api:local .
```

Imagens base: `mcr.microsoft.com/dotnet/aspnet:10.0` e `sdk:10.0`.

---

## 6. Checklist Geral de Homologação

- [ ] `dotnet restore` sem `NU1107`/`NU1202`/`NU1109`.
- [ ] `dotnet build -c Release` com 0 erros.
- [ ] `dotnet test` com **1445/1445** aprovados.
- [ ] Travas aplicáveis preservadas (TRV-01 EF9/Npgsql, TRV-02 MediatR via SDK, TRV-03 NUnit 4, TRV-08 Swashbuckle 10, TRV-09 Mapperly, TRV-10 pin SDK, TRV-12 `ServiceEndpointUrl`).
- [ ] Sem introdução de AutoMapper / xUnit / MediatR 13+ direto.
- [ ] Documento `packagelogs/<AAAA-MM-DD>-ConjuntoHomologado.md` atualizado (vigente: [2026-12-25-ConjuntoHomologado.md](./packagelogs/2026-12-25-ConjuntoHomologado.md)).

---

## 7. Plano de Rollback

```powershell
git checkout <branch-do-ciclo>
git reset --hard <commit-baseline>

cd c:\git\kinkconsentmanager\backend
dotnet restore KinkConsentManager.sln
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release
```

---

## 8. Referências Internas

- [2026-12-25-ConjuntoHomologado.md](./packagelogs/2026-12-25-ConjuntoHomologado.md)
- [2026-12-16-ConjuntoHomologado.md](./packagelogs/2026-12-16-ConjuntoHomologado.md) (histórico)
- [2026-12-05-ConjuntoHomologado.md](./packagelogs/2026-12-05-ConjuntoHomologado.md) (histórico)
- [2026-11-29-ConjuntoHomologado.md](./packagelogs/2026-11-29-ConjuntoHomologado.md) (histórico)
- [2026-11-20-ConjuntoHomologado.md](./packagelogs/2026-11-20-ConjuntoHomologado.md) (histórico)
- [TravasTecnologicas-Conflitos-BreakingChanges.md](./TravasTecnologicas-Conflitos-BreakingChanges.md)
- [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md)
- [Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md](./Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md)
- [Directory.Packages.props](../../../backend/Directory.Packages.props)
- [global.json](../../../backend/global.json)
- [DOCUMENTO_IMPLEMENTACAO_BACKEND.md](../others/DOCUMENTO_IMPLEMENTACAO_BACKEND.md)
