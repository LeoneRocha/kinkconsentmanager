# Diretrizes para Testes Automatizados e Cobertura (Coverage) — Backend (KinkConsentManager)

**Documento:** Guia operacional específico da suíte de testes e cobertura backend  
**Solução:** [KinkConsentManager.sln](../../../backend/KinkConsentManager.sln)  
**Total de Testes:** **248 testes automatizados** (212 Core + 36 API) — baseline [2026-11-29-ConjuntoHomologado.md](../UpdatePackages/2026-11-29-ConjuntoHomologado.md)  
**Configuração Central de Asserções:** [backend/build/TestAssertions.props](../../../backend/build/TestAssertions.props)  
**Configuração Sonar:** exclusões no CI (`ci-cd/azure-devops/azure-pipelines.yml`, `ci-cd/gitlab/.gitlab-ci.yml`)  
**Guia-Base Genérico:** [Diretrizes-Coverage-Backend-Generico.md](./Diretrizes-Coverage-Backend-Generico.md)  
**Data:** 2026-11-29  

---

## 1. Mapa Consolidado da Suíte de Testes (248 Testes)

A suíte de testes do **KinkConsentManager Backend** é composta por **2 projetos de teste**, ambos em **NUnit 4**:

```mermaid
flowchart TD
    subgraph TestSuite["Suíte de Testes Automatizados Backend (248 Testes)"]
        T1["KinkConsentManager.Core.Tests\n(212 testes — NUnit 4)\nDomain / Infrastructure / Service"]
        T2["KinkConsentManager.API.Tests\n(36 testes — NUnit 4)\nControllers + Integration HTTP"]
    end
```

### 1.1 Detalhamento por Projeto de Teste

| Projeto de Teste | Caminho | Framework | Qtd Testes | Foco Principal |
| ---------------- | ------- | --------- | ---------- | -------------- |
| **KinkConsentManager.Core.Tests** | `backend/Core/KinkConsentManager.Core.Tests/` | NUnit 4 | **212** | Validators FluentValidation, repositórios EF, serviços (Auth, Checklist, JWT), Mapperly adapter, proteção de payload, DI graph |
| **KinkConsentManager.API.Tests** | `backend/APIs/KinkConsentManager.API.Tests/` | NUnit 4 | **36** | Controllers REST (Auth, Checklists, Shared), integração HTTP (`CustomWebApplicationFactory` + EF InMemory), segurança e performance |
| **TOTAL CONSOLIDADO** | — | — | **248** | Unitários + integração sem Docker |

### 1.2 Áreas Cobertas no Core.Tests

| Pasta | Exemplos | Foco |
| ----- | -------- | ---- |
| `Domain/Validators/` | `RegisterUserKinkRequestValidatorTests`, `PasswordValidatorTests`, `ChecklistCompletionValidatorTests` | Regras FluentValidation e mensagens localizadas |
| `Domain/Security/` | `EmailHashHelperTests` | Hash determinístico de e-mail |
| `Infrastructure/` | `UserKinkRepositoryTests`, `UserKinkChecklistRepositoryTests`, `KinkConsentManagerDbContextTests` | Persistência EF Core InMemory / helpers PostgreSQL |
| `Service/` | `AuthenticationServiceTests`, `UserKinkChecklistServiceTests`, `MapperlySmartCoreHubMapperAdapterTests` | Casos de uso, JWT, mapeamento, proteção AesGcm+Zstd |

### 1.3 Áreas Cobertas no API.Tests

| Pasta | Exemplos | Foco |
| ----- | -------- | ---- |
| `Controllers/` | `AuthControllerTests`, `ChecklistsControllerTests`, `SharedChecklistsControllerTests` | Unitários de controllers com Moq |
| `Integration/` | `AuthApiIntegrationTests`, `ChecklistsApiIntegrationTests`, `SecurityMiddlewareIntegrationTests` | Fluxos HTTP reais via `WebApplicationFactory` |

---

## 2. Governança e Bibliotecas de Teste no KinkConsentManager

### 2.1 Centralização via `TestAssertions.props`
Todos os projetos `*.Tests` importam [backend/build/TestAssertions.props](../../../backend/build/TestAssertions.props) (via `Directory.Build.props`), garantindo:

- **`AwesomeAssertions 9.6.0`:** Fork Apache 2.0 (evita licença comercial do FluentAssertions 8+); `global using` automático.
- **Coverlet MSBuild:** exclusões padrão de Migrations, Designer, ModelSnapshot e assemblies `*.Tests`.
- **`IsTestProject=true` / `IsPackable=false`.**

### 2.2 Versões Homologadas (`Directory.Packages.props`)

| Pacote | Versão | Uso |
| ------ | ------ | --- |
| **NUnit** | 4.6.1 | Framework de testes |
| **NUnit3TestAdapter** | 6.3.1 | Descoberta/execução no VSTest |
| **NUnit.Analyzers** | 4.15.0 | Analisadores (ex.: `EnterMultipleScope`) |
| **Moq** | 4.21.0 | Mocks de contratos |
| **AwesomeAssertions** | 9.6.0 | Asserções fluentes |
| **Bogus** | 35.6.5 | Geração de massa de dados |
| **coverlet.collector / coverlet.msbuild** | 10.1.1 | Cobertura OpenCover / Cobertura |
| **Microsoft.AspNetCore.Mvc.Testing** | 10.0.15 | `WebApplicationFactory` (API.Tests) |
| **Microsoft.EntityFrameworkCore.InMemory** | 9.0.23 | Persistência efêmera em testes |

> **Nota:** O projeto **não** utiliza xUnit, Moq.EntityFrameworkCore nem Testcontainers. Integração HTTP usa `CustomWebApplicationFactory` com provider `INMEMORY`.

---

## 3. Gestão de Gaps de Cobertura e Isolamento

### 3.1 Tratamento de Gaps de Cobertura
Ao analisar relatórios do SonarCloud ou Coverlet:

1. **Identificar métodos não cobertos** com `CoveragePct < 100%`.
2. **Priorizar lógica de negócio:** `Service/Services`, `Domain/Validators`, repositórios e proteção criptográfica.
3. **Exclusões válidas:** Migrations, DataSeed, `UserKinkMockData.cs`, Designer/ModelSnapshot — confirmar no CI antes de criar testes redundantes.

### 3.2 Isolamento em Testes de Integração
- Cada factory gera database name único: `InMemoryTestDb-{Guid}`.
- Ambiente `Testing` com JWT secret e chave AesGcm gerados por teste.
- Evitar estado compartilhado estático entre fixtures; usar `[SetUp]` / `[TearDown]` (ou `IDisposable` da factory) para limpeza.

### 3.3 Concorrência e Recursos
Ao executar testes em paralelo que tocam arquivos `.resx` / localization:

- Se ocorrer `MSB3026` (*file locked*), isolar o projeto afetado ou marcar a classe com `[NonParallelizable]`.

---

## 4. Procedimento Operacional de Execução

```powershell
cd c:\git\kinkconsentmanager\backend

# 1. Build + todos os 248 testes
dotnet build KinkConsentManager.sln -c Release
dotnet test KinkConsentManager.sln -c Release --no-build

# 2. Suíte completa com cobertura (mesmo formato do CI)
dotnet test KinkConsentManager.sln -c Release --no-build `
  --logger "trx;LogFilePrefix=test-results" `
  --results-directory TestResults `
  --collect:"XPlat Code Coverage" `
  -- DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=cobertura,opencover

# 3. Apenas Core.Tests
dotnet test Core/KinkConsentManager.Core.Tests/KinkConsentManager.Core.Tests.csproj -c Release

# 4. Apenas API.Tests (controllers + integração)
dotnet test APIs/KinkConsentManager.API.Tests/KinkConsentManager.API.Tests.csproj -c Release

# 5. Coverlet MSBuild em projeto específico
dotnet test Core/KinkConsentManager.Core.Tests/KinkConsentManager.Core.Tests.csproj `
  -c Release /p:CollectCoverage=true /p:CoverletOutputFormat=opencover
```

---

## 5. Checklist de Homologação de Testes

- [ ] Todos os **248 testes** executando e passando em modo Release.
- [ ] Novos testes no padrão tripartite `Metodo_Cenario_Resultado` em inglês.
- [ ] Comentários `// Cenário:` e `// Objetivo:` em português acima de cada método.
- [ ] Seções `// Arrange`, `// Act`, `// Assert` demarcadas explicitamente.
- [ ] Dados dinâmicos via Bogus quando fizer sentido; Moq com `Verify` em dependências.
- [ ] Asserções com AwesomeAssertions; `Assert.EnterMultipleScope` para multi-assert.
- [ ] Integração HTTP via `CustomWebApplicationFactory` (sem Docker obrigatório).
- [ ] Métricas de cobertura sem regressão em relação ao baseline do SonarCloud.

---

## 6. Referências Internas

- [backend/KinkConsentManager.sln](../../../backend/KinkConsentManager.sln) — Solução backend
- [backend/build/TestAssertions.props](../../../backend/build/TestAssertions.props) — Import centralizado de assertions e Coverlet
- [backend/Directory.Packages.props](../../../backend/Directory.Packages.props) — Versões CPM de pacotes de teste
- [Diretrizes-Coverage-Backend-Generico.md](./Diretrizes-Coverage-Backend-Generico.md) — Guia genérico de cobertura backend
- [Diretrizes-CodeSmell-Backend-KinkConsentManager.md](./Diretrizes-CodeSmell-Backend-KinkConsentManager.md) — Code smells específicos do backend
- [DOCUMENTO_IMPLEMENTACAO_BACKEND.md](../others/DOCUMENTO_IMPLEMENTACAO_BACKEND.md) — Arquitetura e estratégia de testes
