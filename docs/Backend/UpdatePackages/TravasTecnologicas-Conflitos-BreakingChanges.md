# Matriz de Travas Tecnológicas, Conflitos e Breaking Changes — KinkConsentManager

**Documento:** Catálogo rastreável de travas arquiteturais, incompatibilidades de grafo e breaking changes  
**Arquivo:** `TravasTecnologicas-Conflitos-BreakingChanges.md`  
**Data da Última Revisão:** 2026-12-05  
**Solução:** [KinkConsentManager.sln](../../../backend/KinkConsentManager.sln)  
**Governança Centralizada:** [backend/Directory.Packages.props](../../../backend/Directory.Packages.props)  
**Guias Relacionados:** [GuiaAtualizacaoPacotes-KinkConsentManager.md](./GuiaAtualizacaoPacotes-KinkConsentManager.md) · [GuiaGenericoAtualizacaoPacotes.md](./GuiaGenericoAtualizacaoPacotes.md) · [Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md](./Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md)  
**Ciclo Homologado Vigente:** [2026-12-05-ConjuntoHomologado.md](./2026-12-05-ConjuntoHomologado.md)

---

## 1. Visão Geral e Propósito

Cataloga as **travas tecnológicas deliberadas** do backend KinkConsentManager. Cada item detalha pacotes/versões, causa raiz, impacto e critérios de destrave.

```mermaid
flowchart TD
    subgraph Travas["Travas Ativas (2026-12-05)"]
        T1["TRV-01 EF Core 9.0.23 + Npgsql 9.0.4"]
        T2["TRV-02 MediatR OSS via SmartCoreHub.Core.SDK"]
        T3["TRV-03 NUnit 4.6.1"]
        T4["TRV-04 xUnit fora do escopo"]
        T8["TRV-08 Swashbuckle 10.3.1"]
        T9["TRV-09 Mapperly sem AutoMapper"]
        T10["TRV-10 Pin SmartCoreHub.Core.SDK"]
        T11["TRV-11 Plataforma AspNetCore 10.0.x"]
        T12["TRV-12 NotificationDispatch ServiceEndpointUrl"]
    end

    T1 --> Core["KinkConsentManager.Core / Infra"]
    T2 --> Cqrs["Service/Cqrs + MediatRAdapter"]
    T3 --> Tests["Core.Tests + API.Tests"]
    T4 --> Tests
    T8 --> API["KinkConsentManager.API docs"]
    T9 --> Map["Service/Mappings"]
    T10 --> Core
    T11 --> API
    T12 --> Notif["AccountNotificationExtensions"]
```

> Travas herdadas do ecossistema SmartCoreHub que **não se aplicam** a este repositório (sem referência direta): Pomelo/MySqlConnector, OpenTelemetry host local, PDFsharp, Moq.EntityFrameworkCore, Testcontainers, Aspire. Mantêm-se apenas como contexto se o pin do SDK for elevado e puxar transitivos novos.

---

## 2. Matriz Resumida de Rastreabilidade

| ID | Domínio | Versão Fixada | Latest típico no NuGet | Tipo | Causa Primária | Impacto se Forçado |
| :---: | :--- | :---: | :---: | :---: | :--- | :--- |
| **TRV-01** | `Microsoft.EntityFrameworkCore.*`<br>`Npgsql.EntityFrameworkCore.PostgreSQL` | `9.0.23`<br>`9.0.4` | `11.0.0` / também `10.0.15`<br>`11.0.0` / também `10.0.4` | Grafo + alinhamento SDK | SDK `20261205.135.0` declara EF **9.0.23**; `9.0.23`/`9.0.4` já são teto da linha 9.x | Restore/runtime quebrados; migrations drift |
| **TRV-02** | MediatR (transitivo via SDK) | `12.5.x` (OSS) | `15.x` comercial | Licenciamento | MediatR 13+ Lucky Penny | Compliance / LicenseKey |
| **TRV-03** | `NUnit` / `NUnit.Analyzers` | `4.6.1` / `4.15.0` | `5.0.0` | Breaking change | `NUnit2059` em `ThrowsAsync` não awaited | Erros de compilação na suíte |
| **TRV-04** | xUnit / MTP | *não usado* | xUnit 4 / MTP v2 | Escopo arquitetural | Stack exclusiva NUnit + VSTest | Complexidade de runner/CI sem ganho |
| **TRV-08** | `Swashbuckle.AspNetCore.*` | `10.3.1` | `11.x` | OpenApi 2.x ↔ 3.x | Swashbuckle 11 exige OpenApi ≥ 3.11; AspNetCore.OpenApi 10 restringe `< 3.0` | `NU1107` / `NU1608` |
| **TRV-09** | Mapeamento | `Riok.Mapperly 4.3.1` | — | Licença / arquitetura | AutoMapper comercial; projeto já em Mapperly | Regressão de compliance e acoplamento |
| **TRV-10** | `SmartCoreHub.Core.SDK` | `20261205.135.0` | conforme feed | Pin de produto | Contratos CQRS, JWT, DI, notifications | Quebra silenciosa de adapters |
| **TRV-11** | `Microsoft.AspNetCore.*` | `10.0.15` | `11.0.0` | Runtime | Host e Docker em .NET 10 | Incompatibilidade TFM / imagens |
| **TRV-12** | `NotificationDispatchClientOptions` | `ServiceEndpointUrl` | — | Breaking config | SDK renomeou `BaseUrl` → `ServiceEndpointUrl` | DI cai no NullClient / `Validate` falha |

---

## 3. Detalhamento Técnico das Travas

### 3.1 TRV-01: EF Core 9.0.23 + Npgsql 9.0.4

**Contexto:** Persistência única PostgreSQL/Supabase via `KinkConsentManagerDbContext` e `Npgsql.EntityFrameworkCore.PostgreSQL`. O `SmartCoreHub.Core.SDK` **20261205.135.0** declara no `.nuspec` `Microsoft.EntityFrameworkCore` / `Relational` **`9.0.23`**.

**Estado homologado (já no teto 9.x):**
- `Microsoft.EntityFrameworkCore*` → `9.0.23` (último patch 9.x; **não** há 9.0.24+)
- `Npgsql.EntityFrameworkCore.PostgreSQL` → `9.0.4` (último patch 9.x)

**Por que não subir para EF 10.0.15 neste ciclo:** o SDK corporativo ainda não publica suporte a EF 10; forçar `10.0.15` conflitaria com o grafo pinado do SDK (TRV-10).

**Destrave:**
- [ ] SDK publicar suporte oficial a EF 10/11 **ou** ciclo RFC com validação completa.
- [ ] Atualizar Bloco B no CPM em conjunto (EF + Npgsql na mesma major).
- [ ] Migration temporária com `Up`/`Down` vazios.
- [ ] `dotnet test` 363/363 + smoke da API.

---

### 3.2 TRV-02: MediatR OSS via SmartCoreHub.Core.SDK

**Contexto:** CQRS usa `AddSmartCoreHubMediatRAdapter` — MediatR não é PackageReference direto em `Directory.Packages.props`.

**Regra:** Não adicionar `MediatR` 13+ como dependência direta. Qualquer elevação ocorre só elevando o SDK após compliance.

**Opções futuras:** (A) licença Lucky Penny no ecossistema SDK; (B) alternativa OSS no SDK; (C) manter pin 12.5.x.

---

### 3.3 TRV-03: NUnit 4.6.1

**Contexto:** `dotnet list package --outdated` reporta NUnit `5.0.0`. No ecossistema SmartCoreHub, NUnit 5 gerou erros `NUnit2059` em massa. Neste repositório a suíte é menor e majoritariamente usa AwesomeAssertions, mas o bump permanece **ciclo dedicado**.

**Destrave:**
- [ ] Auditar todos os `Assert.ThrowsAsync` sem `await`.
- [ ] Preferir `await act.Should().ThrowAsync<T>()`.
- [ ] Elevar `NUnit` → `5.0.0` e revalidar 363 testes + Coverlet no CI.

---

### 3.4 TRV-04: xUnit fora do escopo

Ver [Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md](./Analise-StackTestes-NUnit-MicrosoftTestingPlatform.md).

**Regra:** Não introduzir `xunit.v3` / xUnit 4 neste repositório. A suíte é 100% NUnit 4 + VSTest (`dotnet test` clássico), compatível com Coverlet e pipelines atuais.

---

### 3.5 TRV-08: Swashbuckle 10.3.1

**Causa:** Swashbuckle 11 puxa `Microsoft.OpenApi >= 3.11`; `Microsoft.AspNetCore.OpenApi 10.0.15` exige OpenApi 2.x.

**Estado:** `Swashbuckle.AspNetCore` / `Annotations` → `10.3.1`.

**Destrave:** Upgrade coordenado para .NET 11 / OpenApi 11 **ou** remoção de AspNetCore.OpenApi 10 do grafo.

---

### 3.6 TRV-09: Mapperly sem AutoMapper

**Contexto:** `MapperlySmartCoreHubMapperAdapter` + `KinkConsentManagerMapperlyMapper` sob contratos `ISmartCoreHubMapper` / `IAppMapper`.

**Regra:** Proibido adicionar AutoMapper. Novos mapas = métodos Mapperly + testes em `MapperlySmartCoreHubMapperAdapterTests`.

---

### 3.7 TRV-10: Pin SmartCoreHub.Core.SDK `20261205.135.0`

**Regra:** Elevar o SDK somente com changelog revisado, restore limpo, build Release e 363 testes. Documentar no Conjunto Homologado o delta de versão. Ciclos recentes: `20261120.2351.0` → `20261205.135.0` (NotificationDispatch + `[ActivatorUtilitiesConstructor]`).

---

### 3.8 TRV-11: Plataforma AspNetCore / TestHost 10.0.15

**Contexto:** `outdated` oferece `11.0.0` para JwtBearer, Mvc.Testing, etc. Runtime e Docker permanecem em **.NET 10**.

**Regra:** Manter família `Microsoft.AspNetCore.*` em `10.0.x` até upgrade formal de TFM + imagens Docker + `global.json`.

---

### 3.9 TRV-12: NotificationDispatch `ServiceEndpointUrl`

**Contexto:** Em `SmartCoreHub.Core.SDK` ≥ `20261205.135.0`, `NotificationDispatchClientOptions.BaseUrl` foi renomeado para **`ServiceEndpointUrl`**. A validação exige `ServiceEndpointUrl`, `ApiKey`, `TimeoutSeconds` (> 0); `CryptographyKey` pode ficar vazia com `CryptographyType=None`.

**Estado neste repo:**
- `appsettings.json` e `IsNotificationDispatchConfigured` usam `ServiceEndpointUrl`.
- Contorno local de DI (factory com ctor de 3 args) **removido** — o SDK marca `[ActivatorUtilitiesConstructor]` no ctor de 2 args.
- App Service / Key Vault: `SmartCoreHub__NotificationDispatch__ServiceEndpointUrl` (não mais `...__BaseUrl`).

**Impacto se App Settings antigas permanecerem com `BaseUrl`:** a API sobe com `NullNotificationDispatchClient` e **nenhum e-mail** é despachado.

---

## 4. Instruções para os Próximos Ciclos

1. Consultar este documento **antes** de bumps.
2. Não forçar TRV-01, 02, 03, 08, 09, 10, 11, 12 sem cumprir destrave.
3. Novos conflitos → registrar `TRV-13+` com log real e roteiro.
