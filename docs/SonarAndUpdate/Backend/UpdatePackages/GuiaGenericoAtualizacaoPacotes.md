# Guia Genérico — Atualização de Pacotes (.NET NuGet, CPM e Frontend npm)

**Documento:** Guia operacional padronizado e reutilizável para governança de dependências  
**Arquivo:** `GuiaGenericoAtualizacaoPacotes.md`  
**Data:** 2026-12-25  
**Aplicabilidade:** Qualquer repositório de software baseado no ecossistema .NET (com ou sem Central Package Management, APIs REST, EF Core, módulos frontend npm, Docker e CI/CD).  
**Ciclo Homologado Atual (este monorepo):** [2026-12-25-ConjuntoHomologado.md](./packagelogs/2026-12-25-ConjuntoHomologado.md)

---

## 1. Objetivo

Padronizar e estruturar o processo de atualização de dependências e gerenciamento de ciclo de vida de pacotes em soluções de software, garantindo:

1. **Estabilidade de Runtime e Zero Regressão:** Preservar rigorosamente contratos públicos (APIs REST, gRPC, GraphQL), regras de negócio, injeção de dependência (DI), serialização JSON e fluxos de segurança (JWT, OAuth, Identity).
2. **Integridade de Persistência e Schemas:** Evitar alterações involuntárias de schema de banco de dados (DDL), falhas em Entity Framework Core migrations ou incompatibilidades entre provedores de dados e o ORM.
3. **Compatibilidade Retroativa de Artefatos Distribuídos:** Preservar contratos públicos e multi-targeting (`TargetFrameworks`) em bibliotecas e SDKs públicos distribuídos via NuGet ou npm, quando existirem.
4. **Governança Centralizada (CPM):** Em soluções .NET, gerenciar versões exclusivamente via **Central Package Management (`Directory.Packages.props`)**, eliminando inconsistências entre projetos e registrando formalmente justificativas para fixações (*pins*). Em projetos npm, manter lockfiles determinísticos (`package-lock.json`).
5. **Segurança Proativa e Compliance de Licenciamento:** Identificar, mitigar e eliminar vulnerabilidades em dependências diretas e transitivas, além de auditar alterações em modelos de licenciamento em grandes atualizações (*major bumps*).
6. **Automação de Qualidade e Reprodutibilidade:** Assegurar builds limpos e determinísticos (0 erros em modo Release), 100% de testes automatizados aprovados, métricas de cobertura de código preservadas e pipelines de CI/CD operacionais.

Este guia define as diretrizes operacionais universais. As versões concretas aplicadas em cada ciclo devem ser formalizadas no documento filho **`packagelogs/<AAAA-MM-DD>-ConjuntoHomologado.md`** correspondente.

---

## 2. Escopo e Não Escopo

### 2.1 Escopo

| Categoria | Ação |
| --------- | ---- |
| **Plataforma e Runtime .NET** | Atualização de versões de pacotes `Microsoft.AspNetCore.*`, `Microsoft.Extensions.*`, `System.Text.Json` no patch release correspondente ao runtime alvo (.NET 8, 9, 10); alinhamento de TFM em upgrades de runtime. |
| **Persistência e Dados** | Atualização de `Microsoft.EntityFrameworkCore.*` e provedores (`Npgsql`, `Pomelo`, `SqlServer`, `Sqlite`, drivers Mongo/Redis), respeitando travas de compatibilidade do grafo e do SDK corporativo consumido. |
| **OpenAPI, Logs e Telemetria** | Atualização de geradores de documentação (`Swashbuckle`, `Microsoft.AspNetCore.OpenApi`, Scalar se aplicável), engines de log (`Serilog` e sinks) e telemetria (`OpenTelemetry`, Application Insights). |
| **Domínio, Resiliência e Utilitários** | Atualização de `FluentValidation`, mapeadores (`Riok.Mapperly` / adapters), `Polly`, SDKs Azure, avaliando licenças e breaking changes. **Evitar** introdução de AutoMapper / MediatR comerciais sem compliance. |
| **Orquestração e IA (se aplicável)** | Atualização de Aspire, SemanticKernel, VectorData — somente quando existirem no repositório. |
| **Suíte de Testes** | Atualização de runners (`Microsoft.NET.Test.Sdk`), frameworks (`NUnit`, eventualmente xUnit), adaptadores, mocks (`Moq`), asserções (`AwesomeAssertions`) e coletores (`coverlet.*`). |
| **Bibliotecas e SDKs Packable (se aplicável)** | Atualização preservando multi-targeting e contratos públicos. |
| **Projetos Frontend / npm (se aplicável)** | Atualização de `dependencies` / `devDependencies`, respeitando `engines` e lockfiles. |
| **Infraestrutura, Docker e CI/CD** | Atualização de imagens base em `Dockerfile`, `docker-compose`, pipelines e scripts. |

### 2.2 Não Escopo

- Modificação de regras de negócio, rotas públicas, endpoints ou payloads de APIs sem justificativa técnica explícita.
- Refatorações arquiteturais amplas não relacionadas à atualização de pacotes.
- Reescrita ampla de suítes de testes além do necessário para compatibilidade.
- Geração de migrations DDL decorrentes puramente da atualização de bibliotecas.
- Substituição de bibliotecas centrais (ORM, framework de testes, mapeador) sem RFC dedicada.

---

## 3. Princípios Fundamentais de Governança

1. **Inventário antes de qualquer alteração:** Mapear estado atual com `dotnet list package --outdated`, `dotnet list package --vulnerable --include-transitive` e, se houver frontend, `npm outdated`.
2. **Formalização do Conjunto Homologado:** Cada ciclo gera matriz `Pacote / Versão Anterior / Versão Aplicada / Latest / Justificativa se != Latest`. Versões `preview`/`rc`/`beta` vedadas em produção, salvo exigência documentada.
3. **Atualização por blocos coesos:** Famílias alinhadas no mesmo patch (ex.: toda `Microsoft.AspNetCore.*` / `Microsoft.Extensions.*`).
4. **Respeito rigoroso às travas de grafo:** Se um provedor ou SDK corporativo travar a major do EF Core / MediatR / etc., reter e documentar condição de destrave.
5. **Centralização via CPM:** Versões apenas em `Directory.Packages.props`; `.csproj` sem atributo `Version=`.
6. **Pinagem transitiva:** `<CentralPackageTransitivePinningEnabled>true</CentralPackageTransitivePinningEnabled>`.
7. **Licenciamento e Compliance:** Auditar majors (MediatR 13+, AutoMapper comercial, PDFsharp dual-license, etc.).
8. **Técnica da Migration Temporária:** Validar ausência de DDL imprevisto após bump de EF Core.
9. **Preservação de Multi-Targeting em SDKs públicos:** Quando aplicável, validar `dotnet pack` e pastas `lib/<tfm>/`.
10. **Branch dedicada e execução incremental:** `chore/update-packages-YYYY-MM`, commits semânticos por fase.
11. **Major bump exige atenção individual:** Nunca subir major de teste/mapeador/ORM “de carona” no lote.

---

## 4. Blocos Estruturais de Dependências

```mermaid
flowchart TD
    BlocoA["Bloco A: Plataforma e Runtime\n(AspNetCore / Extensions / System.Text.Json)"]
    BlocoB["Bloco B: Persistência e Dados\n(EF Core / Npgsql / Provedores)"]
    BlocoC["Bloco C: OpenAPI, Logs e Segurança\n(Swashbuckle / Serilog / JwtBearer)"]
    BlocoD["Bloco D: Domínio, Utilitários e SDK\n(FluentValidation / Mapperly / SDK corporativo)"]
    BlocoE["Bloco E: Suíte de Testes\n(Test.Sdk / NUnit / Moq / AwesomeAssertions / Coverlet)"]
    BlocoG["Bloco G: Frontends (se aplicável)\n(npm / lockfiles)"]
    BlocoH["Bloco H: Containers e CI/CD\n(Dockerfiles / pipelines)"]

    BlocoA --> BlocoB
    BlocoA --> BlocoC
    BlocoB --> BlocoD
    BlocoC --> BlocoD
    BlocoD --> BlocoE
    BlocoE --> BlocoG
    BlocoG --> BlocoH
```

### 4.1 Descrição dos Blocos e Diretrizes

| Bloco | Componentes Típicos | Regra de Governança |
| ----- | ------------------- | ------------------- |
| **A — Plataforma** | `Microsoft.AspNetCore.*`, `Microsoft.Extensions.*` | Mesmo patch do runtime .NET ativo (ex.: 10.0.x); não saltar para 11.x sem upgrade de TFM |
| **B — Persistência** | `Microsoft.EntityFrameworkCore.*`, `Npgsql.*` / outros provedores | Major determinada pelo provedor **e** pelo SDK corporativo consumido |
| **C — OpenAPI & Logs** | `Swashbuckle.*`, `Serilog.*`, JWT | OpenAPI alinhado à plataforma; sinks sincronizados |
| **D — Utilitários & SDK** | `FluentValidation`, `Riok.Mapperly`, pacote SDK NuGet | Latest estável OSS; pin de SDK corporativo documentado |
| **E — Testes** | `NUnit`, `Moq`, `AwesomeAssertions`, `coverlet.*` | Runner alinhado à engine (`dotnet test` / VSTest); major de NUnit só em ciclo dedicado |
| **G — Frontends** | npm packages | `npm ci` + audit + build de produção |
| **H — Infra & CI/CD** | Docker, pipelines | Tags de imagem e SDK alinhados ao TFM |

---

## 5. Roteiro Operacional de Execução por Fases

```mermaid
flowchart TD
    F0[Fase 0 - Diagnóstico e Baseline] --> F1[Fase 1 - CPM e SDK corporativo]
    F1 --> F2[Fase 2 - Domínio / Infra / Serviço]
    F2 --> F3[Fase 3 - Persistência e Migration Temp]
    F3 --> F4[Fase 4 - Host API e Smoke Test]
    F4 --> F5[Fase 5 - Testes e Cobertura]
    F5 --> F6[Fase 6 - Frontend se aplicável]
    F6 --> F7[Fase 7 - Docker / CI/CD e Evidências]
```

### 5.1 Detalhamento das Fases

- **Fase 0:** Branch `chore/update-packages-YYYY-MM`; inventário outdated/vulnerable; build+test baseline.
- **Fase 1:** Atualizar `Directory.Packages.props` (blocos base + pin do SDK corporativo se houver).
- **Fase 2:** Compilar bibliotecas internas (Domain/Infrastructure/Service ou Core unificado).
- **Fase 3:** Bloco B + migration temporária (`Up`/`Down` vazios).
- **Fase 4:** Host API — DI, `/health`, OpenAPI/Swagger.
- **Fase 5:** Bloco E — `dotnet test` Release + cobertura; 100% aprovados.
- **Fase 6:** Frontend (`npm ci` / test / build) quando existir no monorepo.
- **Fase 7:** Dockerfiles, pipelines, documento `<AAAA-MM>-ConjuntoHomologado.md`.

---

## 6. Checklist de Validação e Homologação

### 6.1 .NET — Restauração e Compilação

```powershell
dotnet restore <Solucao>.sln
dotnet build <Solucao>.sln -c Release
```

- [ ] 0 erros `NU1107` / `NU1202` / `NU1109`.
- [ ] Release com 0 erros.
- [ ] `CS0618` tratados ou documentados.
- [ ] `NU190x` saneados via pins transitivos.

### 6.2 .NET — Testes e Cobertura

```powershell
dotnet test <Solucao>.sln -c Release --no-build
dotnet test <Solucao>.sln -c Release --collect:"XPlat Code Coverage" `
  -- DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=cobertura,opencover
```

- [ ] 100% dos testes aprovados.
- [ ] Cobertura sem regressão relevante.

### 6.3 Persistência — Migration Temporária

```powershell
dotnet ef migrations list --project <ProjetoData> --startup-project <ProjetoHost>
dotnet ef migrations add ValidacaoPosUpdateTemp --project <ProjetoData> --startup-project <ProjetoHost>
# Inspecionar Up()/Down() — devem estar vazios
dotnet ef migrations remove --force --project <ProjetoData> --startup-project <ProjetoHost>
```

### 6.4 Smoke Test do Host

```powershell
dotnet run --project <ProjetoHost>.csproj
```

- [ ] DI sem `InvalidOperationException`.
- [ ] `/health` (ou equivalente) 200 OK.
- [ ] OpenAPI/Swagger acessível.
- [ ] Serilog emitindo sem mascarar erros.

### 6.5 Frontend / npm (se aplicável)

```powershell
cd <diretorio-frontend>
npm ci
npm run lint
npm test
npm run build
```

---

## 7. Infraestrutura, Containers e CI/CD

| Componente | Ação |
| ---------- | ---- |
| **Dockerfiles** | Imagens `aspnet`/`sdk`/`node` alinhadas ao runtime; non-root quando possível. |
| **docker-compose** | `build --no-cache` + healthchecks. |
| **global.json** | SDK pin + `rollForward` adequado. |
| **Pipelines** | `UseDotNet@2` / setup-dotnet alinhados. |

---

## 8. Evidências Obrigatórias da Entrega

1. **`<AAAA-MM>-ConjuntoHomologado.md`** com matriz de versões e justificativas.
2. **Inventário de arquivos** (`Directory.Packages.props`, `.csproj`, pipelines, Docker).
3. **Resumo métrico:**
```text
Projetos atualizados: N
Pacotes diretos atualizados: N
Testes executados/aprovados: N / N (100%)
Vulnerabilidades saneadas: N
Persistência validada: Sim (Up/Down vazios)
Build: 0 erros
```
4. **Riscos residuais e travas** (IDs TRV-*).

---

## 9. Plano de Rollback

```powershell
git checkout <branch-do-ciclo>
git reset --hard <commit-baseline>
dotnet restore <Solucao>.sln
dotnet build <Solucao>.sln -c Release
dotnet test <Solucao>.sln -c Release
```

---

## 10. Matriz de Riscos Recorrentes e Mitigações

| Risco / Sintoma | Impacto | Mitigação |
| --------------- | ------- | --------- |
| Provedor/SDK trava major do EF Core | Runtime / DI quebrados | Manter Bloco B alinhado; documentar TRV |
| Divergência de patches de plataforma | `NU1107` | CPM + mesmo patch em toda a família |
| Major com mudança de licença (MediatR 13+, AutoMapper comercial) | Compliance | Pin OSS ou migrar para alternativa (ex.: Mapperly) |
| NUnit 5 / `NUnit2059` | Erros de compilação em testes | Ciclo dedicado com `await Assert.ThrowsAsync` ou AwesomeAssertions |
| xUnit 4 / MTP v2 sob `dotnet test` clássico | Falha no runner e Coverlet | Não introduzir xUnit 4 sem opt-in MTP e ciclo de CI |
| DDL não intencional | Schema de produção | Migration temporária obrigatória |
| Vulnerabilidade transitiva | Alertas CI | Transitive pinning no CPM |

---

## 11. Modo de Execução Recomendado (Engenheiros e Agentes)

1. **Análise:** Ler este guia + guia específico do produto + travas; inventário sem alterar código.
2. **Planejamento:** Proposta do Conjunto Homologado.
3. **Execução:** Fases 1–6 com commits semânticos.
4. **Validação:** Checklist da Seção 6.
5. **Fechamento:** Fase 7 + evidências + PR.
