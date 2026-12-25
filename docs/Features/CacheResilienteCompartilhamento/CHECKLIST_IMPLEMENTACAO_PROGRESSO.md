# Checklist de Implementação e Progresso — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.1 · **Criado em:** 25/12/2026  
**Status geral:** ⬜ Implementação não iniciada (0 de 21 tarefas). Documentação inicial pronta.  
**Próximo passo:** o PO responde às [decisões D1 a D8](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#7-decisões).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md)

**Legenda:** ⬜ não iniciado · 🟨 em andamento · ✅ concluído · ⛔ bloqueado

> Atualizar este arquivo no início (🟨) e no término (✅, com data) de cada bloco, junto com o painel.

---

## 1. Ondas

```mermaid
flowchart LR
  DEC["Decisões do PO"] --> B0["CRC-B0 Opções, Entry e Resolver"]
  B0 --> B1["CRC-B1 Polly e Service L1+L2"]
  B1 --> B2["CRC-B2 Orquestração, DI e appsettings"]
  B2 --> B3["CRC-B3 Testes"]
  B3 --> INT["INT Validação e fechamento"]
```

---

## 2. Painel

| Trilha | Tarefas | Concluídas | Status |
|---|:---:|:---:|:---:|
| Documentação (CRC-W0) | 4 | 4 | ✅ |
| Decisões do PO | 1 | 0 | ⬜ |
| CRC-B0 Opções, Entry e Resolver | 4 | 0 | ⬜ |
| CRC-B1 Polly e Service L1+L2 | 4 | 0 | ⬜ |
| CRC-B2 Orquestração, DI e appsettings | 5 | 0 | ⬜ |
| CRC-B3 Testes backend | 4 | 0 | ⬜ |
| INT Validação e fechamento | 3 | 0 | ⬜ |
| **Total sem a documentação** | **21** | **0** | **0%** |

---

## 3. Tarefas

### CRC-W0: documentação

- ✅ `CRC-01` Levantamento funcional e técnico (25/12/2026)
- ✅ `CRC-02` Plano backend (25/12/2026)
- ✅ `CRC-03` Checklist de progresso (25/12/2026)
- ✅ `CRC-25` Guia de configuração L1 + L2 no Azure App Service (`GUIA_APP_SERVICE_CACHE_MULTITIER.md`), estratégia sem dupla compressão/criptografia e configuração local em `appsettings.Development.json` (25/12/2026)

### Decisões

- ⬜ `CRC-04` Respostas do PO registradas em [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#7-decisões) (D1–D8)

### CRC-B0: opções, entry e resolver

- ⬜ `CRC-05` Conferir registro de `ICustomDistributedCacheProvider`, `IOptions<CacheConfigurationDto>` e disponibilidade transitiva de `Polly` no `SmartCoreHub.Core.SDK` `20261216.2150.0`
- ⬜ `CRC-06` Criar `ChecklistSharingMultiTierCacheOptions` (`L1Memory` e `L2Distributed`, seção `ChecklistSharing:MultiTierCache`)
- ⬜ `CRC-07` Adicionar `ExpiresAtUtc` em `SharedChecklistCacheEntry`
- ⬜ `CRC-08` Criar `SharedChecklistMultiTierCacheConfigurationResolver` (com fallback legado de `ChecklistSharing:Cache` e `ApplyRuntimeDefaults`)

### CRC-B1: Polly e service L1+L2

- ⬜ `CRC-09` Criar `SharedChecklistCacheResiliencePolicyRegistry` (Singleton, `CircuitBreaker` + `Timeout`)
- ⬜ `CRC-10` Implementar `ResolveTierTtl` (L2 até `ExpiresAtUtc`; L1 limitado por `Min(L1.ExpirationSeconds, restante)`)
- ⬜ `CRC-11` Atualizar `SharedChecklistCacheService.TryGetAsync` (cascata L1 → L2, promoção L2 → L1, checagem de expiração)
- ⬜ `CRC-12` Atualizar `SharedChecklistCacheService.SetAsync` e `InvalidateAsync` em L1 + L2 com falha isolada

### CRC-B2: orquestração, DI e appsettings

- ⬜ `CRC-13` Atualizar criação e reaproveitamento no plano gratuito (`InvalidateAsync` anterior antes → `SetAsync` novo depois)
- ⬜ `CRC-14` Atualizar regeneração (`InvalidateAsync` anterior antes → `SetAsync` novo depois)
- ⬜ `CRC-15` Atualizar `PUT` checklist (atualizar se completo com link ativo; apagar se vazio/incompleto) e `UpdateExistingShareOptionsAsync`
- ⬜ `CRC-16` Atualizar `PATCH` (`UpdateShareMetadataAsync`) para atualizar/recalcular TTL ou invalidar se já expirado
- ⬜ `CRC-17` Registrar DI em `WebApplicationBuilderServicesConfigure.cs` e adicionar seção em `appsettings.json` (sem segredos, `L2Distributed.Enabled = false`)

### CRC-B3: testes backend

- ⬜ `CRC-18` `SharedChecklistCacheServiceTests` (`BE-T01` a `BE-T03`, `BE-T10`, `BE-T11`, `BE-T13`)
- ⬜ `CRC-19` `SharedChecklistMultiTierCacheConfigurationResolverTests` (`BE-T12`)
- ⬜ `CRC-20` `UserKinkChecklistShareCacheLifecycleTests` (`BE-T04` a `BE-T09`, `BE-T14`)
- ⬜ `CRC-21` `dotnet build KinkConsentManager.sln -c Release` e `dotnet test KinkConsentManager.sln -c Release` sem falhas

### INT: validação e fechamento

- ⬜ `CRC-22` Teste real com L2 ativo (`Redis` ou `CustomDistributed`/Upstash) e simulação de queda do L2 comprovando fallback para PostgreSQL
- ⬜ `CRC-23` Atualizar documentos vivos (`ARCHITECTURE.md`, `README-TECNICO.md`, `CHANGELOG.md`, `GUIA_VARIAVEIS_APP_SERVICE.md`) e fechar referência do achado §12 de `ProtecaoCompartilhamentoExportacao`
- ⬜ `CRC-24` Revisão final, stage parcial conforme [GIT_STAGING_GUIDELINES.md](../../GIT_STAGING_GUIDELINES.md) e mover pasta para `done/` com autorização do PO

---

## 4. Critério de pronto

- [ ] `CA-01` a `CA-12` do [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#8-critérios-de-aceite) atendidos.
- [ ] Nenhum segredo, chave ou token completo em `appsettings.json`, código ou logs.
- [ ] `dotnet build` e `dotnet test` da solução sem falhas.
- [ ] Nenhum commit, push, branch ou PR automático (`R-GOV-GIT`).

---

## 5. Notas

- **25/12/2026 (ajuste):** documentada a estratégia de não recomprimir nem recifrar campos `*Protected` que já vêm em `Zstd`/`KCM1` do banco (com chave segregada `L2Distributed:CryptographyKey` caso `CryptographyType` seja ligado), criado [GUIA_APP_SERVICE_CACHE_MULTITIER.md](./GUIA_APP_SERVICE_CACHE_MULTITIER.md), atualizado `ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md` e adicionada seção local em `appsettings.Development.json` (fora do Git).
