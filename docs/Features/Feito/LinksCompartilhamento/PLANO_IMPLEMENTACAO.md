# Plano de Implementação — Links de Compartilhamento (Tabela Separada)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico FE/BE para migrar share tokens para tabela dedicada com limite free = 1  
**Versão:** 1.1  
**Data:** 5 de Dezembro de 2026  
**Status F0:** Concluído  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [ROADMAP.md](./ROADMAP.md)

---

## 1. Diretrizes

1. **Service orquestra; FluentValidation valida** — espelhar `ChecklistPlanLimitService` + `ChecklistPlanLimitValidator` em `ChecklistSharePlanLimitService` + `ChecklistSharePlanLimitValidator`.
2. **Compatibilidade de rotas** — `POST/DELETE .../current/share` e `GET /shared-checklists/{token}` continuam; a persistência muda para a tabela nova.
3. **Migração com backfill** — nenhum link legado some sem linha correspondente em `UserKinkChecklistShares`.
4. **Sem URL no backend** — só GUID no DTO.
5. **Privacidade** — não logar token completo nem `AnswersJson`.

---

## 2. Ondas de Entrega

```mermaid
flowchart TD
  F0["F0: Tabela + limite 1 + backfill + alias /current/share"]
  F2a["F2a: PATCH Label/Expires pago-only + presets"]
  F1["F1: GET lista + CRUD por id + UI Meus links"]
  F2["F2: maxShares > 1 via plano"]
  F3["F3: métricas leves + arquivamento soft + share por checklist id"]

  F0 --> F2a --> F1 --> F2 --> F3
```

### F0 — Base — **entregue**

| Trilha | Trabalho | Status |
| :--- | :--- | :--- |
| **BE Dados** | Entidade `UserKinkChecklistShare`, Fluent config, índices, migration + SQL backfill | Feito |
| **BE Limite** | `IChecklistSharePlanLimitService` (stub max = 1), validator Fluent, result DTO | Feito |
| **BE Serviço** | Repo share; Generate/Revoke/GetShared na tabela; cascata start-new/delete; cache | Feito |
| **BE API** | Aliases `/current/share` + GET público; MessageKey `Checklist.SharePlanLimitReached` | Feito |
| **FE** | Confirm regenerate com copy de free = 1 link; sem flag de replace no body | Feito |
| **Tests** | Unit plan-limit + generate share; integration share lifecycle | Feito |

### F2a — Metadados Label/Expires (pago) — **entregue**

- `PATCH /checklists/current/share` — só `Label` + `ExpiresAtUtc`
- Gate: `CanEditShareMetadataAsync` (`maxShares > 1`); free → 403
- Presets: `none` / `30` / `60` / `90` / `custom`
- FE: formulário no painel export quando `canEditShareMetadata`

### F1 — Lista e multi-id (ainda free = 1)

- `GET /checklists/current/shares`
- UI “Meus links” (mesmo com 1 item no free)
- Revogar/regenerar por `id`
- Deprecar escrita nas colunas legadas (leitura só se necessário)

### F2 — Planos pagos (`maxShares` > 1)

- `GetMaxActiveSharesAsync` lê plano (espelho billing stub → real)
- Sem destroy automático ao criar novo (enquanto `count < max`)
- FE: criar link adicional (edição Label/Expires já em F2a)

### F3 — Endurecimento

- Share por `/checklists/{checklistId}/shares` (histórico de preenchimentos)
- Soft-delete / retenção
- Métricas agregadas de acesso

---

## 3. Contratos e arquivos-alvo (F0)

### Backend (principais)

| Área | Caminho sugerido |
| :--- | :--- |
| Entidade | `Domain/Entities/UserKinkChecklistShare.cs` |
| Config EF | `Infrastructure/Data/Configurations/UserKinkChecklistShareConfiguration.cs` |
| Migration | `Infrastructure/Migrations/PostgreSql/*_AddChecklistSharesTable.cs` |
| Repo | `IUserKinkChecklistShareRepository` + implementação |
| Limite | `IChecklistSharePlanLimitService`, `ChecklistSharePlanLimitService`, `ChecklistSharePlanLimitValidator`, models DTO |
| Serviço share | extrair ou estender métodos de share do `UserKinkChecklistService` |
| CQRS | ajustar handlers Generate/Revoke/GetShared |
| Controllers | `ChecklistsController`, `SharedChecklistsController` (sem mudança de rota pública) |
| DI | `WebApplicationBuilderServicesConfigure.cs` |
| i18n BE | `ChecklistMessageKeys` + `ChecklistMessages*.resx` |

### Frontend (principais)

| Área | Caminho sugerido |
| :--- | :--- |
| API | `checklist-cloud-api.service.ts` (share sem flag de replace) |
| Models | `cloud-checklist.model.ts` |
| UI | `export-share-panel` — confirm replace free |
| i18n | `assets/i18n` / pages export |
| Specs | painel share + API |

---

## 4. Sequência de Migração de Dados

1. Criar tabela `UserKinkChecklistShares`.
2. Backfill:

```sql
INSERT INTO kink_consent."UserKinkChecklistShares" (
  "UserKinkCheclistId", "UserKinkId", "ShareToken", "IsActive",
  "CreatedAt", "UpdatedAt", /* demais defaults */
)
SELECT c."Id", c."UserKinkId", c."ShareToken", TRUE, c."SharedAtUtc", c."UpdatedAt"
FROM kink_consent."UserKinkCheclists" c
WHERE c."ShareToken" IS NOT NULL
  AND c."IsShareEnabled" = TRUE;
```

3. Deploy código lendo/escrevendo só a tabela nova.
4. (Onda posterior) Drop colunas legadas após janela de observação.

---

## 5. Testes mínimos F0

| Camada | Caso |
| :--- | :--- |
| Validator | under limit OK; at limit sem replace falha; com replace OK |
| Service limite | orquestra max=1 e `RequiresReplace` |
| Integration | POST share → GET público 200; segundo POST no free replace interno (old 404); pago com vaga → link adicional |
| Integration | checklist incompleto → POST share 422 (inalterado) |
| Migration | backfill cria 1 share por token legado |

---

## 6. Riscos e Mitigações

| Risco | Mitigação |
| :--- | :--- |
| Downtime de links na migração | Backfill na mesma migration Up + deploy atômico |
| Dois writers (legado + novo) | Feature flag ou cutover único: só o novo path grava |
| Índice único free no banco | Não criar unique “1 ativo/user” no SQL — enforcement no serviço para F2 não quebrar |
| Cache stale | Invalidar em revoke/regenerate/delete checklist/start-new |

---

## 7. Fora de escopo F0 / F2a

- UI de múltiplos links (F1/F2)
- Billing real (stub `maxShares`; F2a usa `maxShares > 1` como proxy de pago)
- Remoção física das colunas legadas (pode ficar F1)
