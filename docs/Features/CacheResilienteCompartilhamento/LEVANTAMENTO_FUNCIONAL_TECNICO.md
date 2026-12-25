# Levantamento Funcional e Técnico — Cache Resiliente em 2 Níveis no Compartilhamento

**Projeto:** KinkConsentManager · **Feature:** `CacheResilienteCompartilhamento`  
**Versão:** 0.1 · **Criado em:** 25/12/2026  
**Status:** Levantamento inicial, aguardando decisões do PO (seção 7). **Nada implementado.**  
**Referência de arquitetura:** padrão `MultiTierCache` de `C:\git\SmartCoreHub\` (`LocalizationMultiTierCacheConfigurationResolver`, `LocalizationResourceMultiTierCacheService`, `MultiTierCacheResiliencePolicyRegistry`) adaptado sobre **`SmartCoreHub.Core.SDK` `20261216.2150.0`**.  
**Documentos:** [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> Esta feature também resolve o achado de validade do link no cache registrado na [seção 12 de ProtecaoCompartilhamentoExportacao](../ProtecaoCompartilhamentoExportacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md#12-achado-fora-do-escopo-validade-do-link-e-cache).

---

## Sumário

1. [Resumo](#1-resumo)
2. [Estado atual do código e limitações](#2-estado-atual-do-código-e-limitações)
3. [Arquitetura em 2 níveis (L1 + L2) simplificada](#3-arquitetura-em-2-níveis-l1--l2-simplificada)
4. [Regras de ciclo de vida e TTL](#4-regras-de-ciclo-de-vida-e-ttl)
5. [Comparativo: SmartCoreHub completo vs. KinkConsentManager enxuto](#5-comparativo-smartcorehub-completo-vs-kinkconsentmanager-enxuto)
6. [Estratégia de compressão e criptografia (sem dupla aplicação)](#6-estratégia-de-compressão-e-criptografia-sem-dupla-aplicação)
7. [Configuração JSON e variáveis de ambiente](#7-configuração-json-e-variáveis-de-ambiente)
8. [Decisões](#8-decisões)
9. [Critérios de aceite](#9-critérios-de-aceite)
10. [Privacidade, segurança e governança](#10-privacidade-segurança-e-governança)
11. [Fora de escopo](#11-fora-de-escopo)
12. [Histórico de revisões](#12-histórico-de-revisões)

---

## 1. Resumo

Hoje, a leitura pública de um checklist compartilhado (`GET /api/v1/shared-checklists/{token}`) usa apenas um cache em memória local (`Memory`) com TTL fixo de 5 minutos. Isso traz três problemas:

1. Em reinício da API ou múltiplas instâncias, cada instância perde ou diverge do cache.
2. O cache atual é reativo (*cache-aside* só na leitura) e não pré-aquece nem atualiza quando o dono gera, regenera, edita metadados ou altera o checklist.
3. `SharedChecklistCacheEntry` não guarda `ExpiresAtUtc`, podendo perder o aviso "Expira em" em leitura quente e servir link vencido por até 5 minutos.

A entrega evolui o `SharedChecklistCacheService` existente para um **cache resiliente em 2 níveis** usando o `ICacheService` do `SmartCoreHub.Core.SDK`:

- **L1 (Memória local do host):** latência `< 1 ms`.
- **L2 (Distribuído — `Redis` ou `CustomDistributed`):** compartilhado entre instâncias/reinícios, com **Timeout + Circuit Breaker (Polly)**, compressão e criptografia opcionais do SDK.
- **Fallback automático:** se L2 falhar, estourar timeout ou abrir o circuito, a leitura cai transparentemente para o **PostgreSQL** sem derrubar a requisição.

---

## 2. Estado atual do código e limitações

| Peça | Situação atual | Limitação |
|---|---|---|
| `SharedChecklistCacheService` | Usa `ICacheService` com `ECacheProvider.Memory` fixo | Sem L2 distribuído, sem Polly (Timeout/CircuitBreaker), sem promoção L2→L1 |
| `SharedChecklistCacheEntry` | Não possui `ExpiresAtUtc` | Leitura do cache perde `ExpiresAtUtc` e não expira imediatamente ao vencer |
| `ChecklistSharingCacheOptions` | Apenas `Enabled` e `ExpirationMinutes` (`5`) | Não suporta L1/L2, timeout, circuit breaker, compressão, criptografia ou prefixo |
| `GenerateShareTokenAsync` | Não pré-aquece o cache ao criar/regenerar | Primeiro acesso vai sempre ao banco |
| `UpdateShareMetadataAsync` (`PATCH`) | Não invalida nem atualiza o cache | Mudança de validade demora até 5 min para refletir |
| `UpdateExistingChecklistAsync` (`PUT`) | Apenas invalida o cache | Poderia já atualizar o cache do link ativo com os novos dados |
| `RevokeShareTokenAsync` / `DeleteCurrentAsync` | Invalidam apenas `Memory` | Com múltiplas instâncias, outras instâncias continuam servindo |
| `AccountService.DeleteAccountAsync` | Precisa garantir invalidação também em L2 | Coberto por `R-GOV-ACCOUNT-DELETION` |

---

## 3. Arquitetura em 2 níveis (L1 + L2) simplificada

```mermaid
flowchart LR
  REQ["GET /api/v1/shared-checklists/{token}"] --> L1["L1: Memory (< 1 ms)"]
  L1 -->|"Hit + não expirado"| OK["Retorna DTO"]
  L1 -->|"Miss ou falha"| L2["L2: Redis / CustomDistributed\n(Polly: CircuitBreaker + Timeout)"]
  L2 -->|"Hit + não expirado"| PROM["Promove para L1"] --> OK
  L2 -->|"Miss / Timeout / Circuito aberto"| DB["PostgreSQL"]
  DB -->|"Encontrado + ativo + não expirado"| SET["Grava L1 e L2 (TTL dinâmico)"] --> OK
  DB -->|"Inexistente ou expirado"| NOTFOUND["404 Not Found"]
```

### Princípios de simplicidade

- **Sem L3 (MongoDB/CosmosDB):** o próprio **PostgreSQL** já é a fonte durável e rápida no KinkConsentManager.
- **Sem resolver multi-tenant por `ApplicationId`:** o KinkConsentManager é uma única aplicação; não há `IApplicationConfigurationRepository`.
- **Sem fila/worker de promoção assíncrona:** a promoção L2 → L1 é uma escrita em RAM (`< 1 ms`), feita direto na leitura.
- **Reaproveita o contrato existente:** `ISharedChecklistCacheService` continua sendo o ponto único usado por `UserKinkChecklistService` e `AccountService`.

---

## 4. Regras de ciclo de vida e TTL

| # | Evento | Regra obrigatória no cache (L1 + L2) |
|---|---|---|
| RN-01 | **Gerar novo link** (sem link ativo) | Se houver token anterior reaproveitado (plano gratuito) ou substituído, **apagar o cache anterior antes** de gravar o novo token; após persistir no banco, **gravar L1 + L2** |
| RN-02 | **Regenerar link** (`regenerate: true`) | **Apagar o cache do token anterior antes** de gerar/persistir o novo link; após persistir, **gravar L1 + L2** para o novo token |
| RN-03 | **Excluir/revogar link** (`DELETE .../share`, `DELETE .../current`, `StartNew` com replace, `DeleteAccount`) | **Apagar L1 + L2** do(s) token(s) |
| RN-04 | **Alterar dados do checklist** (`PUT .../current`) | Se o checklist continuar completo e com link ativo: **atualizar L1 + L2** com a versão nova. Se ficar vazio ou incompleto (ou revogar): **apagar L1 + L2** |
| RN-05 | **Alterar opções do link** (`IncludeProfile`, `AllowPartnerExport`) | **Atualizar L1 + L2** com o novo snapshot/opção preservando o TTL da expiração do link |
| RN-06 | **Alterar validade/rótulo** (`PATCH .../share`) | **Atualizar L1 + L2** com o novo `ExpiresAtUtc` e recalcular o TTL; se a nova validade já tiver passado, **apagar L1 + L2** |
| RN-07 | **Leitura pública (`GET`)** | L1 → L2 → PostgreSQL. Se a entrada lida tiver `ExpiresAtUtc <= UtcNow`, tratar como *miss*, **apagar L1 + L2** e retornar `404` |
| RN-08 | **TTL com data de expiração** | Quando o link tem `ExpiresAtUtc` futura: `restante = ExpiresAtUtc - UtcNow`. **L2** expira exatamente em `restante` (opcionalmente limitado por `MaxExpirationSeconds` se definido na decisão `D3`). **L1** usa `Min(L1.ExpirationSeconds, restante)` para não reter links longos indefinidamente em RAM |
| RN-09 | **TTL sem data de expiração** | Quando `ExpiresAtUtc` é `null`: usar `L1.ExpirationSeconds` (ex.: `600s`) e `L2.ExpirationSeconds` (ex.: `1800s`) |
| RN-10 | **Resiliência (fail-open para o banco)** | Qualquer exceção, `TimeoutRejectedException` ou `BrokenCircuitException` no L2 é **capturada e logada como warning** (sem token completo e sem payload); nunca falha o `POST`/`PUT`/`PATCH`/`DELETE`/`GET` |

---

## 5. Comparativo: SmartCoreHub completo vs. KinkConsentManager enxuto

| Recurso no `SmartCoreHub` | Entra no KinkConsentManager? | Motivo |
|---|:---:|---|
| `L1Memory` (`Enabled`, `Provider`, `ExpirationSeconds`) | **Sim** | Cache local rápido em RAM |
| `L2Distributed` (`Enabled`, `Provider`, `ExpirationSeconds`, `TimeoutMilliseconds`, `CircuitBreakerFailureThreshold`, `CircuitBreakerBreakDurationSeconds`, `Compression`, `MinBytesToCompress`, `KeyPrefix`, `TimeoutSeconds`, `CryptographyType`, `CryptographyKey`) | **Sim** | Mesma semântica e configuração do `LocalizationMultiTierCacheConfigurationResolver` |
| `L3Persistent` (MongoDB / CosmosDB) | **Não** | Desnecessário; o PostgreSQL já é a fonte da verdade |
| `MultiTierCacheResiliencePolicyRegistry` (Singleton Polly) | **Sim** | Circuit Breaker precisa acumular falhas entre requisições HTTP |
| `ApplyRuntimeDefaults` no `CustomDistributedCacheProvider` | **Sim** | Reaproveita o suporte nativo do SDK a Upstash/Redis REST/TCP |
| Resolver hierárquico por `ApplicationId` no banco | **Não** | Aplicação única; opções vêm do `appsettings` / variáveis de ambiente |
| `MultiTierCachePromotionQueue` + `BackgroundService` | **Não** | Sem L3; promover L2 → L1 em memória é trivial e imediato |

---

## 6. Estratégia de compressão e criptografia (L1 e L2)

Por decisão do PO (25/12/2026), **tanto o L1 (`Memory`) quanto o L2 (`CustomDistributed` ou `Redis`)** recebem a entrada `SharedChecklistCacheEntry` **comprimida e criptografada** pelo `SmartCoreHub.Core.SDK` — no L1 para reduzir consumo de RAM no **Azure Container Apps**, e no L2 para economizar espaço/banda e proteger também todos os metadados (`SchemaVersion`, `Language`, `VersionType`, `AllowPartnerExport`, `ExpiresAtUtc`).

### 6.1. Valores reais dos enums no `SmartCoreHub.Core.SDK`

| Enum | Valores |
|---|---|
| `ECompressionType` | `0 = None` · `1 = Brotli` · `2 = GZip` · **`3 = Zstd`** *(recomendado)* |
| `ECryptoServiceType` | `0 = Aes` · `1 = Rsa` · **`2 = AesGcm`** *(recomendado)* · `3 = Base64` · `4 = None` |

> [!IMPORTANT]
> **Atenção ao valor `4`:** em `ECryptoServiceType`, `4` significa **`None`** (sem criptografia). Para criptografia autenticada `AesGcm`, use **`2`** (ou o nome `"AesGcm"` no JSON).

### 6.2. Regras de aplicação e chave segregada

- Os campos `AnswersJsonProtected`, `OwnerLoginProtected` e `ProfileSnapshotProtected` já vêm do PostgreSQL no envelope `KCM1` (`Zstd` + `AES-256-GCM`).
- Tanto **L1 (`Memory`)** quanto **L2 (`CustomDistributed` / `Redis`)** são gravados com:
  - `Compression: 3` (`Zstd`) + `MinBytesToCompress: 1024` (o SDK só comprime quando o payload serializado ultrapassa o limiar);
  - `CryptographyType: 2` (`AesGcm`) + `CryptographyKey`.
- **Chave obrigatoriamente segregada (fallback L1 → L2):** `L1Memory:CryptographyKey` faz **fallback automático** para `L2Distributed:CryptographyKey` quando vazia, permitindo cadastrar **uma única chave dedicada de cache** no ambiente (ou chaves distintas se desejado). Nunca reutilizar `KcmCrypto:Kek` nem `TokenConfigurations:Secret`, para permitir rotacionar ou descartar o cache sem impacto nos dados do PostgreSQL.
- **Promoção L2 → L1:** ao promover uma entrada lida do L2 para o L1, o serviço grava no L1 respeitando as mesmas opções de compressão e criptografia (com `TTL = Min(L1.ExpirationSeconds, restante)`).

---

## 7. Configuração JSON e variáveis de ambiente

Exemplo para `appsettings.json` (**sem segredos**; chaves e URLs reais ficam em variáveis de ambiente / Key Vault / `appsettings.Development.json`). Passo a passo completo no [Guia App Service](./GUIA_APP_SERVICE_CACHE_MULTITIER.md) e no [GUIA_VARIAVEIS_APP_SERVICE.md](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md):

```json
{
  "CacheConfig": {
    "Enabled": true,
    "Provider": "Memory",
    "FallbackToMemoryOnConnectionFailure": true,
    "DefaultEntryOptions": {
      "AbsoluteExpirationRelativeToNow": "00:05:00"
    },
    "ProviderOptions": {
      "Redis": {
        "ConnectionString": "",
        "InstanceName": "kcm:"
      },
      "CustomDistributed": {
        "Mode": "Rest",
        "Endpoint": "",
        "Token": "",
        "KeyPrefix": "kcm:share:",
        "TimeoutSeconds": 10,
        "CryptographyType": 4,
        "CryptographyKey": ""
      }
    }
  },
  "ChecklistSharing": {
    "MultiTierCache": {
      "Enabled": true,
      "L1Memory": {
        "Enabled": true,
        "Provider": "Memory",
        "ExpirationSeconds": 600,
        "Compression": 3,
        "MinBytesToCompress": 1024,
        "CryptographyType": 2,
        "CryptographyKey": ""
      },
      "L2Distributed": {
        "Enabled": true,
        "Provider": "CustomDistributed",
        "ExpirationSeconds": 1800,
        "TimeoutMilliseconds": 150,
        "CircuitBreakerFailureThreshold": 3,
        "CircuitBreakerBreakDurationSeconds": 30,
        "Compression": 3,
        "MinBytesToCompress": 1024,
        "KeyPrefix": "kcm:share:",
        "TimeoutSeconds": 10,
        "CryptographyType": 2,
        "CryptographyKey": ""
      }
    }
  }
}
```

> **Nota sobre `Provider` do L2:** o `SmartCoreHub.Core.SDK` aceita tanto `"Redis"` (TCP/StackExchange.Redis) quanto `"CustomDistributed"` (ex.: Upstash REST/TLS com `ApplyRuntimeDefaults`). O resolver trata ambos de forma transparente pela configuração. A separação entre variáveis obrigatórias e opcionais no Azure App Service está centralizada em [GUIA_APP_SERVICE_CACHE_MULTITIER.md](./GUIA_APP_SERVICE_CACHE_MULTITIER.md) e [GUIA_VARIAVEIS_APP_SERVICE.md](../../../ci-cd/azure-devops/GUIA_VARIAVEIS_APP_SERVICE.md).

---

## 8. Decisões

O PO ainda não respondeu. O **padrão assumido** permite planejar e pode mudar antes da implementação.

| # | Pergunta | Padrão assumido | Motivo | Confirmado |
|---|---|---|---|:---:|
| D1 | Qual provedor L2 será usado em produção inicialmente? | `CustomDistributed` (Upstash REST/TLS) ou `Redis` via config — `L2Distributed.Enabled = true` por padrão (sem endpoint/token, cai para L1 + PostgreSQL sem erro) | Mantém o L2 pronto e ligado por padrão via JSON; basta informar endpoint/segredos | ✅ |
| D2 | Quando `ExpiresAtUtc` for informado (ex.: 30 dias), o L2 deve expirar exatamente nessa data ou respeitar um teto? | Expirar em `ExpiresAtUtc` (sem teto menor que a validade), como pedido; opção opcional `CapL2ToExpirationSeconds` fica disponível | Atende exatamente ao pedido do PO ("até a data de expiração") | ⬜ |
| D3 | Para o L1 (RAM da API), quando o link vale 30 dias, limitar ao `L1.ExpirationSeconds` (`600s`)? | Sim: `Min(L1.ExpirationSeconds, restante)` | Evita consumo ilimitado de RAM no App Service | ⬜ |
| D4 | Se a escrita/invalidação no L2 falhar, a operação principal do usuário (`POST`/`PUT`/`DELETE`) deve continuar com sucesso? | Sim (warning no log, sem expor dados nem travar o usuário) | Garante disponibilidade e resiliência | ⬜ |
| D5 | Evoluir o `SharedChecklistCacheService` atual (mantendo `ISharedChecklistCacheService`) em vez de criar um serviço paralelo? | Sim | Mais simples, menos duplicação e aproveita todos os pontos já integrados | ⬜ |
| D6 | Incluir `ExpiresAtUtc` em `SharedChecklistCacheEntry` e invalidar/atualizar cache no `PATCH`? | Sim | Corrige o achado da seção 12 de `ProtecaoCompartilhamentoExportacao` | ⬜ |
| D7 | Manter retrocompatibilidade com a seção antiga `ChecklistSharing:Cache` se `MultiTierCache` não estiver presente? | Sim (fallback automático para `ExpirationMinutes` no L1) | Zero quebra em ambientes que ainda não atualizaram o `appsettings` | ⬜ |
| D8 | Atualizar a documentação de variáveis do App Service (`GUIA_VARIAVEIS_APP_SERVICE.md`)? | Sim (já atualizado em 25/12/2026) | Governança operacional | ✅ |
| D9 | Comprimir e criptografar L1 (`Memory`) e L2 (`CustomDistributed`/`Redis`) com chave segregada? | Sim (atualizado em 25/12/2026): `Compression: 3` (`Zstd`) + `MinBytesToCompress: 1024` + `CryptographyType: 2` (`AesGcm`) em **ambos** (L1 economiza RAM no Azure Container Apps; `L1Memory:CryptographyKey` faz fallback para `L2Distributed:CryptographyKey`) | Economiza RAM/banda e protege dados e metadados em memória e no L2 com isolamento criptográfico | ✅ |

---

## 9. Critérios de aceite

| # | Critério | Testes |
|---|---|---|
| CA-01 | Leitura faz cascata L1 → L2 → PostgreSQL; hit em L2 promove para L1 | BE-T01, BE-T02 |
| CA-02 | Timeout ou falha repetida no L2 abre o Circuit Breaker e cai para o PostgreSQL sem erro 500 | BE-T03 |
| CA-03 | Criar link grava L1 + L2 com TTL até `ExpiresAtUtc` (quando informado) e apaga token reaproveitado antes | BE-T04, BE-T05 |
| CA-04 | Regenerar link apaga o token anterior **antes** de gravar o novo e pré-aquece L1 + L2 do novo token | BE-T06 |
| CA-05 | Excluir/revogar link apaga L1 + L2 | BE-T07 |
| CA-06 | Alterar respostas do checklist (`PUT`) atualiza L1 + L2 se completo com link ativo, ou apaga se vazio/incompleto | BE-T08 |
| CA-07 | Alterar `IncludeProfile`, `AllowPartnerExport` ou `PATCH` (`Label`/`ExpiresAtUtc`) atualiza L1 + L2 e recalcula TTL | BE-T09 |
| CA-08 | Link expirado no cache retorna `404` e remove entrada de L1 + L2 | BE-T10 |
| CA-09 | `L1.ExpirationSeconds` limita a permanência em RAM mesmo para links com validade longa | BE-T11 |
| CA-10 | `CustomDistributedCacheProvider` recebe `ApplyRuntimeDefaults` corretamente e `CryptographyType`/`Compression` vêm das opções (sem recomprimir `*Protected` por padrão) | BE-T12 |
| CA-11 | `SharedChecklistCacheEntry` antiga (sem `ExpiresAtUtc`, `AllowPartnerExport`) continua sendo lida sem erro | BE-T13 |
| CA-12 | Nenhum log contém `ShareToken` completo, `AnswersJson`, `CryptographyKey` ou credenciais Redis | Revisão + BE-T14 |

---

## 10. Privacidade, segurança e governança

- **Dados em cache continuam protegidos:** `SharedChecklistCacheEntry` guarda apenas `AnswersJsonProtected`, `OwnerLoginProtected` e `ProfileSnapshotProtected` (envelopes `KCM1` — **nunca** texto plano no Redis/L2).
- **Compressão e criptografia em L1 e L2:** configuradas via `Compression: 3` (`Zstd`), `MinBytesToCompress: 1024` e `CryptographyType: 2` (`AesGcm`) com chave exclusiva do cache (`L1Memory:CryptographyKey` faz fallback para `L2Distributed:CryptographyKey`, separada de `KcmCrypto:Kek`). Atenção: `ECryptoServiceType.None = 4` no SDK.
- **Logs sanitizados:** registrar somente prefixo de 8 caracteres do `ShareToken` e nome da camada (`L1_Memory` / `L2_Distributed`), nunca valores ou chaves.
- **Exclusão de conta (`R-GOV-ACCOUNT-DELETION`):** `AccountService.DeleteAccountAsync` continua invalidando os tokens do usuário via `ISharedChecklistCacheService.InvalidateAsync`, agora limpando L1 + L2.
- **Sem segredos no Git:** `ConnectionString`, `Token` e `CryptographyKey` permanecem vazios em `appsettings.json`.

---

## 11. Fora de escopo

- Camada L3 persistente (MongoDB / CosmosDB).
- Configuração dinâmica por banco/tenant (`ApplicationConfiguration`).
- Fila/worker em background para promoção assíncrona.
- Pub/Sub distribuído para invalidar L1 instantaneamente em **outras** instâncias (em múltiplas instâncias, L1 converge no TTL curto `L1.ExpirationSeconds`, enquanto L2 já está atualizado na hora).
- Mudanças no frontend (contrato HTTP permanece idêntico).

---

## 12. Histórico de revisões

| Versão | Data | Mudança |
|---|---|---|
| 0.1 | 25/12/2026 | Levantamento inicial baseado no `MultiTierCache` de `C:\git\SmartCoreHub\` sobre `SmartCoreHub.Core.SDK` `20261216.2150.0` |
| 0.2 | 25/12/2026 | Inclusão da estratégia de compressão e criptografia sem dupla aplicação (chave segregada para L2), decisão `D9`, guia dedicado de App Service e atualização de `GUIA_VARIAVEIS_APP_SERVICE.md` |
