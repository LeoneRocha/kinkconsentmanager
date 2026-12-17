# Levantamento Funcional e Técnico — Links de Compartilhamento (Tabela Separada + Limite por Plano)

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação de evolução do compartilhamento: tabela dedicada de links, limite free = 1 link único, base para múltiplos links em planos pagos  
**Versão:** 1.2  
**Data:** 5 de Dezembro de 2026  
**Status:** F0 + F2a (tabela dedicada, free = 1, PATCH Label/Expires pago-only)  
**Documento legado (V1, token na própria checklist):** [../CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md](../CompartilhamentoChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Documentos irmãos:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) · [ROADMAP.md](./ROADMAP.md)  
**Analogia de produto:** mesmo padrão do histórico de preenchimentos (free = 1 current; pago = N) — ver [../HistoricoChecklists/](../HistoricoChecklists/).

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Estado Atual (V1)](#2-estado-atual-v1)
3. [Decisões de Produto (V2)](#3-decisões-de-produto-v2)
4. [Modelo de Dados](#4-modelo-de-dados)
5. [Regras de Negócio](#5-regras-de-negócio)
6. [Validação e Orquestração (Service + FluentValidation)](#6-validação-e-orquestração-service--fluentvalidation)
7. [Contratos de API](#7-contratos-de-api)
8. [Frontend](#8-frontend)
9. [Segurança, LGPD e Observabilidade](#9-segurança-lgpd-e-observabilidade)
10. [Critérios de Aceite](#10-critérios-de-aceite)

---

## 1. Visão Geral e Motivação

Hoje o compartilhamento guarda **um único token** (`ShareToken`, `IsShareEnabled`, `SharedAtUtc`) **dentro** de `UserKinkCheclists`. Isso acopla o ciclo de vida do preenchimento ao do link e impede:

- vários links ativos por checklist (ex.: um para parceiro A, outro para parceiro B);
- metadados do link (rótulo, expiração, último acesso, revogação seletiva) sem poluir a tabela de respostas;
- limites de plano distintos entre **quantidade de preenchimentos** e **quantidade de links**.

A evolução V2 move o compartilhamento para uma **tabela dedicada** (`UserKinkChecklistShares`), mantém a rota pública por GUID e aplica o mesmo princípio comercial do free:

| Recurso | Plano free (sem contratação) | Planos pagos (futuro) |
| :--- | :--- | :--- |
| Preenchimentos on-line | 1 current (substituir / Iniciar novo) | N históricos |
| **Links de compartilhamento** | **1 link único ativo por conta (ou por checklist current)** | **N links** com rótulos / expiração |

Quem não contratou plano pago **só pode ter um link único** de compartilhamento. Criar outro exige **substituir** (revogar o anterior) ou fazer upgrade.

---

## 2. Estado Atual (após F0)

| Peça | Situação |
| :--- | :--- |
| Tabela `UserKinkChecklistShares` | Fonte da verdade dos links; backfill dos tokens legados na migration |
| Colunas legadas em `UserKinkCheclists` | `ShareToken` / `IsShareEnabled` / `SharedAtUtc` ainda no schema (não são mais escritas no fluxo F0; drop em F1) |
| Limite | `IChecklistSharePlanLimitService` stub free = 1; create vs replace **interno** (sem flag no request) |
| Completude | Inalterada (`IChecklistCompletionService` + FluentValidation → 422) |
| API autenticada | `POST/DELETE /api/v1/checklists/current/share` (aliases preservados) |
| API pública | `GET /api/v1/shared-checklists/{token}` resolve na tabela de shares |
| FE | Painel export + confirm danger no regenerate (free: 1 link) |
| Cache | `ISharedChecklistCacheService` invalidado em revoke/regenerate/replace/delete |

---

## 3. Decisões de Produto (V2)

| Decisão | Escolha fechada |
| :--- | :--- |
| **Onde vive o link** | Tabela separada `kink_consent.UserKinkChecklistShares` (1:N com `UserKinkCheclists`) |
| **Free** | Máximo **1 link ativo** (`IsActive = true` e não expirado/revogado) |
| **Free (max = 1)** | **Sempre substitui** o link atual (decisão interna do service). |
| **Pago com vaga** | **Cria link novo** sem revogar os existentes. |
| **Pago no teto** | Service **substitui** conforme política do plano; o request **não** traz flag de replace |
| **Completude** | Continua obrigatória: só checklist `Completed` gera/mantém link resolvível no GET público |
| **URL** | Backend devolve só o `Guid`; FE monta `{origin}/checklist/shared/{token}` |
| **Regenerar** | No free: substitui o token do **único** registro ativo (ou cria um novo e revoga o antigo — mesma UX) |
| **Revogar / excluir** | Hard-delete da linha em `UserKinkChecklistShares`; GET público → 404. Replace do free também remove o link anterior. |
| **Iniciar novo / apagar checklist** | Cascata: links do checklist removido/substituído são revogados ou apagados |
| **Validação** | Regra de limite em **FluentValidator**; service só orquestra (mesmo padrão de `ChecklistPlanLimitService`) |

---

## 4. Modelo de Dados

### 4.1. Nova entidade `UserKinkChecklistShare`

| Coluna | Tipo | Notas |
| :--- | :--- | :--- |
| `Id` | `bigint` PK | Herda padrão `LongEntityBase` |
| `UserKinkCheclistId` | `bigint` FK | Checklist dono do link |
| `UserKinkId` | `bigint` | Desnormalizado para contar limite por conta sem join pesado |
| `ShareToken` | `uuid` | GUID v4 opaco; único global |
| `IsActive` | `bool` | Link utilizável |
| `Label` | `varchar(120)` | Padrão na criação = data/hora UTC (`yyyy-MM-dd HH:mm UTC`); **só plano pago** pode alterar depois |
| `CreatedAtUtc` / `UpdatedAt` | timestamptz | Auditoria |
| `RevokedAtUtc` | timestamptz? | Revogação explícita |
| `ExpiresAtUtc` | timestamptz? | **Só plano pago** edita; free permanece `null` (sem expiração automática) |
| `LastAccessedAtUtc` | timestamptz? | Telemetria agregada futura (sem PII do visitante) |

Índices sugeridos:

- único em `ShareToken`;
- `(UserKinkId, IsActive)` para contagem de limite;
- `(UserKinkCheclistId)` para listar/revogar por checklist;
- índice filtrado opcional free: no máximo 1 ativo por `UserKinkId` **não** é obrigatório no banco se a regra for só no serviço/validador (planos pagos quebrariam o índice); preferir **enforcement na aplicação** + stub de limite.

### 4.2. Colunas legadas em `UserKinkCheclists`

Migração em duas etapas:

1. **Backfill:** para cada checklist com `ShareToken` + `IsShareEnabled`, inserir 1 linha em `UserKinkChecklistShares`.
2. **Deprecar:** parar de ler/gravar `ShareToken` / `IsShareEnabled` / `SharedAtUtc` no código; depois migration drop (ou manter nullable legadas até F1 estável).

### 4.3. Relação

```text
UserKink 1 ── N UserKinkCheclist (current via IsCurrent)
UserKinkCheclist 1 ── N UserKinkChecklistShare
```

---

## 5. Regras de Negócio

| Código | Regra |
| :--- | :--- |
| **RN-SL-01** | Link só pode ser criado se o checklist alvo estiver `Status = Completed` (revalidado no servidor). |
| **RN-SL-02** | Free: `GetMaxActiveShares(user) = 1`. Contar apenas `IsActive && RevokedAtUtc is null && (ExpiresAtUtc is null \|\| ExpiresAtUtc > now)`. |
| **RN-SL-03** | Free (`max = 1`) no teto: service **sempre substitui** o link atual. |
| **RN-SL-04** | Pago com vaga: cria link adicional. Pago no teto: service aplica replace interno. Cliente nunca envia flag de replace. |
| **RN-SL-05** | GET público resolve por `ShareToken`: exige share ativo, checklist ativo, `Status = Completed`; senão `404 SharedNotFound`. |
| **RN-SL-06** | Regressão de completude do checklist: GET público falha com 404 até voltar a `Completed` (links permanecem no banco, mas inacessíveis). |
| **RN-SL-07** | Revogar é idempotente; regenerar invalida o GUID anterior. |
| **RN-SL-08** | Apagar checklist / start-new com replace no free: revoga ou remove shares associados. |
| **RN-SL-09** | Nunca logar `ShareToken` completo nem `AnswersJson`. |
| **RN-SL-10** | Planos pagos elevam o teto via `IChecklistSharePlanLimitService` — sem mudar o fluxo de create. |
| **RN-SL-11** | Só plano pago (`CanEditShareMetadata` = `maxShares > 1`) pode alterar `Label` e `ExpiresAtUtc`. Free → `403 Checklist.ShareMetadataPaidOnly`. |
| **RN-SL-12** | **Padrão:** create/regenerate **sem expiração** (`ExpiresAtUtc = null`) para free e pago. Pago pode escolher na geração (`ExpiresPreset` no POST) ou depois via PATCH: `none` / `30` / `60` / `90` / `custom`. Free que envia preset ≠ `none` → 403. |

---

## 6. Validação e Orquestração (Service + FluentValidation)

Espelhar o padrão já adotado em limites de preenchimento:

| Peça | Responsabilidade |
| :--- | :--- |
| `ChecklistSharePlanLimitValidationInput` | `UserKinkId`, `ActiveCount`, `MaxShares` (sem flag do client) |
| `ChecklistSharePlanLimitValidator` | FluentValidation: teto >= 1; bloqueio sem replace no limite |
| `IChecklistSharePlanLimitService` / `ChecklistSharePlanLimitService` | Orquestra: resolve `GetMaxActiveSharesAsync` (stub free = 1) + chama o validador → `ChecklistSharePlanLimitResult` |
| `UserKinkChecklistShareService` (ou extensão do checklist service) | Persistência, completude, cache, CQRS — **sem** regra de limite inline |

`MessageKey` novos sugeridos:

- `Checklist.ShareStarted` / `Checklist.ShareCreated`
- `Checklist.SharePlanLimitReached`
- `Checklist.ShareRevoked` (já existe conceito)
- `Checklist.ShareListRetrieved` (F1)

---

## 7. Contratos de API

### 7.1. Compatibilidade F0 (alias current)

Manter rotas atuais funcionando contra a tabela nova:

| Método | Rota | Comportamento V2 |
| :--- | :--- | :--- |
| `POST` | `/api/v1/checklists/current/share` | Cria/obtém o link; body `{ regenerate?, expiresPreset?, expiresAtUtc? }` — expiração opcional **só pago**; default = sem expiração |
| `PATCH` | `/api/v1/checklists/current/share` | **Pago:** atualiza só `Label` e/ou expiração (`ExpiresPreset` + `ExpiresAtUtc` se custom). Free → 403 |
| `DELETE` | `/api/v1/checklists/current/share` | Revoga o link ativo do current |
| `GET` | `/api/v1/shared-checklists/{token}` | Resolve na tabela de shares |

### 7.2. Evolução F1+ (explícito)

| Método | Rota | Uso |
| :--- | :--- | :--- |
| `GET` | `/api/v1/checklists/current/shares` | Lista metadados dos links do current |
| `POST` | `/api/v1/checklists/current/shares` | Cria link (respeita limite / replace) |
| `DELETE` | `/api/v1/checklists/current/shares/{id}` | Revoga por id |
| `POST` | `/api/v1/checklists/current/shares/{id}/regenerate` | Novo GUID no mesmo registro |

DTO de resposta mínimo:

```csharp
public sealed record ChecklistShareLinkDto(
    long Id,
    Guid ShareToken,
    bool IsActive,
    string Label,
    DateTime CreatedAtUtc,
    DateTime? RevokedAtUtc,
    DateTime? ExpiresAtUtc,
    bool CanEditShareMetadata);

public sealed record UpdateChecklistShareMetadataRequestDto(
    string? Label,
    string? ExpiresPreset, // none | 30 | 60 | 90 | custom | null (= não alterar)
    DateTime? ExpiresAtUtc);
```

---

## 8. Frontend

### F0 (paridade UX)

- Painel atual continua: gerar / copiar / regenerar / revogar.
- Em free no limite: confirm danger “substituirá o link atual” (espelho de **Iniciar novo**).
- Sem UI de lista ainda.

### Metadados (pago)

- Com `canEditShareMetadata`: editar rótulo + expiração (sem / 30 / 60 / 90 / data custom) e salvar via PATCH.
- Free: UI de edição oculta; Label permanece o default de criação.

### F1+

- Lista “Meus links” com rótulo, data, copiar, revogar, regenerar.
- Upsell quando `409 SharePlanLimitReached`.

---

## 9. Segurança, LGPD e Observabilidade

- Token opaco GUID; sem sequencial.
- Público Zero-PII (sem e-mail, sem ids internos no payload).
- Cache Memory invalida no revoke/regenerate/delete checklist.
- Logs: apenas prefixo do token (8 chars) se necessário.
- Contagem de acessos agregada sem IP/UA persistidos nesta fase (ou só métricas App Insights).

---

## 10. Critérios de Aceite

| # | Given / When / Then |
| :--- | :--- |
| CA-01 | Given checklist completo free sem link, When POST share, Then 200 com GUID e 1 linha ativa na tabela. |
| CA-02 | Given 1 link ativo free, When POST share novo, Then antigo revogado, novo ativo, GET old → 404 (política interna). |
| CA-03 | Given plano pago com vaga, When POST share, Then link adicional ativo sem revogar o anterior. |
| CA-04 | Given link ativo e checklist volta a `InProgress`, When GET público, Then 404. |
| CA-05 | Given migration, When checklist legado com `ShareToken`, Then backfill cria 1 share ativo equivalente. |
| CA-06 | Given DELETE share, When GET público, Then 404 idempotente. |
| CA-07 | Given start-new replace do preenchimento, When checklist antigo some, Then shares associados não resolvem mais. |
| CA-08 | Given free com link ativo, When PATCH metadata, Then 403 `ShareMetadataPaidOnly`. |
| CA-09 | Given pago com link ativo, When PATCH Label + preset 30, Then 200 e GET público respeita `ExpiresAtUtc`. |

---

## Fora de escopo desta especificação

- Billing real / gateway de pagamento (apenas stub de limite).
- Assinatura / watermark no link.
- Links com senha ou E2E zero-knowledge (roadmap de produto maior).
- Analytics individuais de visitantes.
