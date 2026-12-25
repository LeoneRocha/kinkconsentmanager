# Análise Técnica — Stack de Testes NUnit 4 e Posição sobre xUnit / Microsoft Testing Platform

**Data:** 2026-12-25  
**Guia Genérico:** [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md)  
**Guia Específico:** [GuiaAtualizacaoPacotes-KinkConsentManager.md](./GuiaAtualizacaoPacotes-KinkConsentManager.md)  
**Travas:** [TravasTecnologicas-Conflitos-BreakingChanges.md](./TravasTecnologicas-Conflitos-BreakingChanges.md) (TRV-03, TRV-04)  
**Projetos Afetados:**
- [KinkConsentManager.Core.Tests.csproj](../../../backend/Core/KinkConsentManager.Core.Tests/KinkConsentManager.Core.Tests.csproj)
- [KinkConsentManager.API.Tests.csproj](../../../backend/APIs/KinkConsentManager.API.Tests/KinkConsentManager.API.Tests.csproj)

---

## 1. Resumo Executivo

O backend **KinkConsentManager** utiliza **exclusivamente NUnit 4** (`4.6.1`) com `NUnit3TestAdapter`, `AwesomeAssertions`, `Moq`, `Bogus` e Coverlet, executados pela engine **VSTest** via `dotnet test` clássico.

- **xUnit não faz parte** do `Directory.Packages.props` nem de nenhum projeto de teste.
- A análise histórica de bloqueio do **xUnit 4 / MTP v2** (origem SmartCoreHub) permanece válida como **referência de risco**: não introduzir xUnit 4 “de carona” sob .NET 10 SDK sem opt-in MTP e ciclo de CI dedicado.
- O risco ativo local é o bump **NUnit 4 → 5** (`NUnit2059`), catalogado como **TRV-03**.

---

## 2. Estado Homologado da Stack de Testes

| Pacote | Versão | Papel |
| ------ | ------ | ----- |
| `Microsoft.NET.Test.Sdk` | `18.13.0` | Host VSTest |
| `NUnit` | `4.6.1` | Framework |
| `NUnit3TestAdapter` | `6.4.0` | Descoberta/execução |
| `NUnit.Analyzers` | `4.16.0` | Analisadores |
| `Moq` | `4.21.0` | Mocks |
| `AwesomeAssertions` | `9.6.0` | Asserções |
| `Bogus` | `35.6.5` | Dados sintéticos |
| `coverlet.collector` / `coverlet.msbuild` | `10.1.1` | Cobertura |
| `Microsoft.AspNetCore.Mvc.Testing` | `10.0.16` | `WebApplicationFactory` (API.Tests) |

**Baseline (`2026-12-25`):** **1445** testes (1289 Core + 156 API), 100% NUnit.  
**Ciclo Homologado:** [2026-12-25-ConjuntoHomologado.md](./packagelogs/2026-12-25-ConjuntoHomologado.md)

---

## 3. Por que não introduzir xUnit 4 / MTP v2 neste repositório (TRV-04)

No ecossistema SmartCoreHub, a elevação de `xunit.v3` 3.x → 4.0 falhou sob .NET 10 SDK com:

```text
error : Testing with VSTest target is no longer supported by Microsoft.Testing.Platform on .NET 10 SDK and later.
If you use dotnet test, you should opt-in to the new dotnet test experience.
For more information, see https://aka.ms/dotnet-test-mtp-error
```

Efeitos colaterais observados naquela análise:
1. Exigência de opt-in `TestingPlatformDotnetTestSupport`.
2. Conflito CPM `NU1109` em `xunit.analyzers` se a atualização não for coordenada.
3. Impacto em `coverlet.*` e tasks `DotNetCoreCLI@2` / collectors XPlat do CI.

**Decisão KinkConsentManager:** manter um único framework (NUnit 4) alinhado ao CI atual (Azure DevOps, GitLab, GitHub) com `--collect:"XPlat Code Coverage"`. Introduzir xUnit exigiria RFC + migração de cobertura + validação de pipelines.

---

## 4. Risco Ativo — NUnit 5.0.0 (TRV-03)

`dotnet list package --outdated` reporta NUnit **5.0.0** disponível. No NUnit 5, `Assert.ThrowsAsync` sem observação do `Task` vira erro **`NUnit2059`**.

Padrão recomendado neste repositório (já predominante):

```csharp
Func<Task> act = async () => await _sut.ExecuteAsync(...);
await act.Should().ThrowAsync<InvalidOperationException>();
```

Ou, se usar NUnit puro:

```csharp
await Assert.ThrowsAsync<InvalidOperationException>(async () => await _sut.ExecuteAsync(...));
```

**Não elevar NUnit no lote rotineiro** — abrir ciclo dedicado com auditoria da suíte e revalidação Coverlet.

---

## 5. Pré-requisitos se no futuro houver migração MTP (qualquer runner)

1. Opt-in no `.csproj` de testes:
   ```xml
   <PropertyGroup>
     <TestingPlatformDotnetTestSupport>true</TestingPlatformDotnetTestSupport>
     <TestingPlatformCaptureOutput>false</TestingPlatformCaptureOutput>
   </PropertyGroup>
   ```
2. Validar Coverlet **ou** migrar para `Microsoft.Testing.Extensions.CodeCoverage`.
3. Validar parsers de `.trx` / Cobertura / OpenCover em Azure DevOps, GitLab e GitHub Actions.
4. PR dedicado — nunca “de carona” em bump de AspNetCore/EF.

---

## 6. Conformidade com as Diretrizes

Fundamentado em [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md):

> **Major bump exige atenção individual** — libs de teste nunca sobem de carona no lote.  
> **Respeitar travas de grafo e runtime** — documentar condição de destrave (TRV-03 / TRV-04).
