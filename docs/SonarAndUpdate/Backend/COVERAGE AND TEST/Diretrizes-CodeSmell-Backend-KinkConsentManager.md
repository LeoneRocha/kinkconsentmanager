# Diretrizes para Ajuste de Issues e Code Smells — Backend (KinkConsentManager)

**Documento:** Guia operacional específico da solução backend  
**Solução:** [KinkConsentManager.sln](../../../backend/KinkConsentManager.sln)  
**Configuração Sonar:** exclusões definidas no CI (`ci-cd/azure-devops/templates/sonar-dotnet-prepare.yml`, `ci-cd/gitlab/.gitlab-ci.yml`)  
**Target Framework:** `.NET 10` (`net10.0`, SDK `10.0.300`)  
**SDK Corporativo:** `SmartCoreHub.Core.SDK` `20261120.2351.0` (NuGet)  
**Guia-Base Genérico:** [Diretrizes-CodeSmell-Backend-Generico.md](./Diretrizes-CodeSmell-Backend-Generico.md)  
**Data:** 2026-11-29  

---

## 1. Contexto Arquitetural e Governança no KinkConsentManager

A solução **KinkConsentManager Backend** é composta por **4 projetos** em topologia Clean Architecture consolidada: o host HTTP + testes de API, e um único `KinkConsentManager.Core` com pastas `Domain/`, `Infrastructure/` e `Service/`, reutilizando primitivas do `SmartCoreHub.Core.SDK` via NuGet (sem clonar o SDK no repositório).

```mermaid
flowchart TD
    subgraph Host["1. Host HTTP (.NET 10)"]
        API["KinkConsentManager.API\n(Controllers/V1, Program.cs)"]
        ApiTests["KinkConsentManager.API.Tests\n(Controllers + Integration)"]
    end

    subgraph Core["2. Core unificado"]
        Domain["Domain/\n(Entidades, DTOs, Validators,\nInterfaces, MessageKeys, Security)"]
        Infra["Infrastructure/\n(EF Core 9 + Npgsql/Supabase,\nRepositories, Migrations, .resx,\nSchemas, DataSeed)"]
        Service["Service/\n(Casos de Uso, CQRS MediatRAdapter,\nMapperly Adapter, JWT, DI)"]
    end

    subgraph NuGet["3. SmartCoreHub.Core.SDK (NuGet)"]
        SDK["LongEntityBase, ServiceResponse,\nMediatRAdapter, GenericRepository,\nDependenciesCollection, JWT,\nSwagger/OpenAPI, Middlewares"]
    end

    API --> Service
    ApiTests --> API
    Service --> Domain
    Service --> Infra
    Infra --> Domain
    Domain --> SDK
    Infra --> SDK
    Service --> SDK
```

**Projetos da solution:**

| Projeto | Caminho | Papel |
| ------- | ------- | ----- |
| **KinkConsentManager.API** | `backend/APIs/KinkConsentManager.API/` | Host ASP.NET Core 10, controllers REST v1 |
| **KinkConsentManager.API.Tests** | `backend/APIs/KinkConsentManager.API.Tests/` | Testes de controllers e integração HTTP |
| **KinkConsentManager.Core** | `backend/Core/KinkConsentManager.Core/` | Domain + Infrastructure + Service |
| **KinkConsentManager.Core.Tests** | `backend/Core/KinkConsentManager.Core.Tests/` | Testes unitários de Domain, Infra e Service |

---

## 2. Padrões Específicos de Resolução de Code Smells no KinkConsentManager

### 2.1 Padrão `DependenciesCollection` contra `csharpsquid:S107` (Muitos Parâmetros no Construtor)

Serviços de orquestração (ex.: `AuthenticationService` e `UserKinkChecklistService`) disparam `S107` quando o construtor ultrapassa 7 parâmetros. O projeto já consome as extensões do SDK em `SmartCoreHub.Core.SDK.Service.DependenciesCollection.Extensions`.

- **Problema:** Construtor com 8+ parâmetros (DI Explosion).
- **Solução Arquitetural Homologada:** Agrupar dependências coesas em classes `*Dependencies` / collections do SDK (validators + localization, repositórios + cache + proteção, etc.) e injetar a coleção agregada.
  - Exemplos: `AuthenticationPersistenceDependencies` / `AuthenticationSecurityDependencies` / `AuthenticationValidationDependencies`; `UserKinkChecklistPersistenceDependencies` / `UserKinkChecklistValidationDependencies`.
- **Regra:** Nunca suprimir `S107` com `#pragma`; sempre adotar ou estender collections de dependências.

---

### 2.2 Isolamento de Mapeamento com `ISmartCoreHubMapper` + Mapperly

- **Problema:** Acoplamento direto a bibliotecas de mapeamento (especialmente AutoMapper, licença comercial) em services/controllers.
- **Solução Arquitetural Homologada:**
  - Contrato de aplicação: **`ISmartCoreHubMapper`** / **`IAppMapper`** (definidos no `SmartCoreHub.Core.SDK`).
  - Implementação concreta: **`MapperlySmartCoreHubMapperAdapter`** encapsulando `KinkConsentManagerMapperlyMapper` (`Riok.Mapperly` 4.3.1, Apache-2.0).
  - Registro DI: `services.AddKinkConsentManagerMapper()` em `MapperServiceCollectionExtensions`.
  - Ao refatorar code smells de mapeamento, **nunca** acoplar AutoMapper nem chamar Mapperly fora do adapter.

---

### 2.3 Persistência PostgreSQL / Supabase e EF Core 9

- **Problema:** Consultas síncronas em pipelines assíncronos, ausência de `CancellationToken`, SQL concatenado.
- **Solução Arquitetural Homologada:**
  - Sempre usar APIs assíncronas do EF Core: `ToListAsync()`, `FirstOrDefaultAsync()`, `AnyAsync()`.
  - Passar `CancellationToken` em repositórios e serviços.
  - Preferir LINQ / `FromSqlInterpolated` (nunca concatenação de SQL — `S2077`).
  - Respeitar `KinkConsentManagerDbContext`, provider Npgsql e exclusões de migrations no Sonar/Coverlet.

---

### 2.4 Segurança, JWT e Proteção de Payload

- **Problema:** Hotspots de criptografia, cookies inseguros, exposição de PII.
- **Solução Arquitetural Homologada:**
  - Autenticação **Bearer JWT** (API stateless — CSRF de cookie não se aplica aos endpoints autenticados).
  - Hash de e-mail (`EmailHashHelper`), BCrypt para senhas, AesGcm + Zstd para payload de checklist (`ChecklistPayloadProtector`).
  - Não logar secrets, tokens ou payloads decifrados; manter `TreatWarningsAsErrors=true` do `Directory.Build.props`.

---

### 2.5 Convenções de Testes (NUnit 4 + AwesomeAssertions)

- **Escopos Múltiplos NUnit 4:** Utilizar `using var scope = Assert.EnterMultipleScope();` (não o legado `Assert.Multiple`).
- **Agrupamento de Asserções Independentes:** Duas ou mais asserções independentes consecutivas devem ficar dentro do escopo múltiplo.
- **Asserções de Tipo:** Preferir `.Should().Be<TExpected>()` (AwesomeAssertions) em vez de `.Should().Be(typeof(TExpected))`.
- **Padrão AAA + comentários:** Manter `// Cenário:` / `// Objetivo:` em português e seções `Arrange` / `Act` / `Assert` (já adotado na suíte).

---

## 3. Configuração do Sonar e Exclusões Homologadas

Não há `sonar-project.properties` dedicado no backend; as exclusões são aplicadas no CI (Azure DevOps / GitLab) via `dotnet-sonarscanner`:

```properties
sonar.exclusions=**/Migrations/**/*.*,**/Infrastructure/DataSeed/**/*,**/UserKinkMockData.cs,ci-cd/**,.github/workflows/**,docs/**,references/**
sonar.coverage.exclusions=**/Migrations/**/*.*,**/Infrastructure/DataSeed/**/*,**/UserKinkMockData.cs,ci-cd/**,.github/workflows/**,docs/**,references/**
```

Coverlet (via `build/TestAssertions.props`) também exclui:

```text
**/Migrations/**/*.cs, **/*.Designer.cs, **/*ModelSnapshot.cs, **/*.g.cs
```

> **Atenção:** Nunca adicionar exclusões arbitrárias para arquivos com lógica de negócio para "burlar" o Quality Gate.

---

## 4. Procedimento Operacional de Saneamento no KinkConsentManager

### Passo 1: Diagnóstico e Compilação

```powershell
cd c:\git\kinkconsentmanager\backend

# 1. Build Release (TreatWarningsAsErrors=true no Directory.Build.props)
dotnet build KinkConsentManager.sln -c Release

# 2. (Opcional) Verificar formatação
dotnet format KinkConsentManager.sln --verify-no-changes
```

---

### Passo 2: Aplicação das Correções

Aplicar refatorações limpas em `KinkConsentManager.Core` (Domain / Infrastructure / Service) e `KinkConsentManager.API`, seguindo o [Diretrizes-CodeSmell-Backend-Generico.md](./Diretrizes-CodeSmell-Backend-Generico.md).

---

### Passo 3: Validação da Suíte de Testes

```powershell
# 1. Executar todos os testes da solução
dotnet test KinkConsentManager.sln -c Release --no-build

# 2. Coleta de cobertura (Coverlet MSBuild / XPlat Code Coverage)
dotnet test KinkConsentManager.sln -c Release `
  --collect:"XPlat Code Coverage" `
  -- DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=cobertura,opencover
```

- **Critério de Aceite:** 100% de aprovação nos **2** projetos de teste (**1274** testes: 1121 Core + 153 API).

---

## 5. Checklist de Homologação

- [ ] `dotnet build KinkConsentManager.sln -c Release` conclui com 0 erros.
- [ ] Todos os **1274** testes automatizados aprovados (NUnit 4).
- [ ] Contrato `ISmartCoreHubMapper` preservado via `MapperlySmartCoreHubMapperAdapter` (sem AutoMapper).
- [ ] Padrão `DependenciesCollection` / Parameter Object usado para mitigar `S107` quando necessário.
- [ ] Exclusões Sonar/Coverlet não ampliadas indevidamente.
- [ ] Quality Gate do SonarCloud verde (Maintainability, Reliability e Security).

---

## 6. Referências Internas

- [backend/KinkConsentManager.sln](../../../backend/KinkConsentManager.sln) — Solução principal backend
- [backend/Directory.Packages.props](../../../backend/Directory.Packages.props) — Central Package Management
- [backend/build/TestAssertions.props](../../../backend/build/TestAssertions.props) — AwesomeAssertions + exclusões Coverlet
- [Diretrizes-CodeSmell-Backend-Generico.md](./Diretrizes-CodeSmell-Backend-Generico.md) — Guia genérico de Code Smells C#
- [Diretrizes-Coverage-Backend-KinkConsentManager.md](./Diretrizes-Coverage-Backend-KinkConsentManager.md) — Diretrizes de cobertura e testes backend
- [DOCUMENTO_IMPLEMENTACAO_BACKEND.md](../others/DOCUMENTO_IMPLEMENTACAO_BACKEND.md) — Arquitetura e stack homologada
