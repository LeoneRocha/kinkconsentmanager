# Roadmap — Links de Compartilhamento Multiplos

**Projeto:** KinkConsentManager  
**Feature:** Tabela dedicada de shares + limite por plano  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Docs:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## Norte de produto

O preenchimento e o compartilhamento passam a ser **recursos limitados por plano**, com a mesma lógica comercial:

| Capacidade | Free (sem contratação) | Pago |
| :--- | :--- | :--- |
| Checklists / preenchimentos on-line | 1 current | N históricos |
| **Links de compartilhamento** | **1 link único ativo** | **Vários links** (rótulo, expiração, revogação seletiva) |

Sem plano pago, a pessoa **não** acumula vários links: ou usa o único, ou **substitui** (revoga o anterior) após aviso — espelho de **Iniciar novo** no preenchimento.

---

## Fases

### F0 — Fundação — **CONCLUÍDO** (2026-12-05)

**Objetivo:** desacoplar share da linha de checklist; free = 1 link.

- Tabela `UserKinkChecklistShares` + backfill dos tokens atuais.
- `Label` obrigatório com padrão data/hora UTC na criação.
- Stub `GetMaxActiveSharesAsync` → **1**.
- FluentValidator de limite + service orquestrador.
- Alias `/current/share` e GET público inalterados na URL.
- Confirm FE de substituição no regenerate (free: 1 link).
- Colunas `ShareToken` / `IsShareEnabled` / `SharedAtUtc` deixam de ser fonte da verdade (drop em F1).

**Done when:** free com 1 link; create/regenerate com política interna; GET público pela tabela nova.

---

### F2a — Label + Expiração (pago) — **CONCLUÍDO** (2026-12-05)

**Objetivo:** conta paga edita só rótulo e expiração do link ativo.

- `PATCH /current/share` com `Label` e/ou `ExpiresPreset` (`none`/`30`/`60`/`90`/`custom`).
- Gate `CanEditShareMetadataAsync` (`maxShares > 1`); free → 403.
- FE: formulário no painel quando `canEditShareMetadata`.

**Done when:** free não edita; pago altera Label/Expires; GET público respeita expiração.

---

### F1 — Gestão explícita (ainda free = 1)

**Objetivo:** UX e API preparadas para N, sem abrir o teto.

- `GET /checklists/current/shares` (lista metadados).
- Create / revoke / regenerate por `id`.
- UI “Meus links” (lista com 0–1 item no free).
- Upsell copy no 409.
- Remoção (ou read-only) das colunas legadas na checklist.

**Done when:** dono gerencia o link por id; contrato de lista estável para o app.

---

### F2 — Planos pagos (`maxShares` > 1)

**Objetivo:** quem contratou pode ter **vários links** sem destruir os anteriores.

- Billing / entitlement alimenta `IChecklistSharePlanLimitService`.
- Criar novo **não** revoga os existentes enquanto `count < max`.
- FE: criar link adicional (Label/Expires já em F2a).

**Done when:** conta paga com `maxShares = N` mantém N links ativos; free continua = 1 + replace.
---

### F3 — Aprofundamento

**Objetivo:** share alinhado ao histórico de preenchimentos e operação.

- Shares por `checklistId` (não só `/current`) quando existir histórico multi-checklist.
- Soft-delete / retenção / auditoria de revogação.
- Métricas agregadas de acesso (sem PII de visitante).
- Opcional: regeneração em massa, QR por link, expiração automática job.

**Done when:** cada preenchimento histórico pode ter seus próprios links dentro do teto do plano.

---

## Dependências com outras features

```mermaid
flowchart LR
  shareV1[Compartilhamento V1 token na checklist]
  sharesTable[F0 Tabela Shares + limite 1]
  historico[HistoricoChecklists F1+]
  billing[Billing / planos]
  multiLinks[F2 N links pagos]

  shareV1 --> sharesTable
  sharesTable --> multiLinks
  billing --> multiLinks
  historico --> F3[F3 share por checklist id]
  sharesTable --> F3
```

- **HistoricoChecklists:** F3 de shares depende de IDs estáveis de preenchimento.
- **ChecklistPlanLimit / SharePlanLimit:** stubs irmãos; unificar depois num `IPlanEntitlementService` se fizer sentido.
- **Compartilhamento V1:** permanece a UX pública; muda só a persistência.

---

## Não-objetivos do roadmap

- Links com senha, watermark ou E2E zero-knowledge (outro epic de segurança).
- Marketplace / links públicos indexáveis.
- Compartilhamento parcial (só alguns grupos) — pode ser epic separado.

---

## Indicadores de sucesso

| Fase | Sinal |
| :--- | :--- |
| F0 | Zero regressão nos links existentes pós-migração; free sempre substitui o link atual |
| F1 | Dono consegue listar/revogar sem suporte |
| F2 | Conversão free→pago correlacionada a “preciso de mais de 1 link” |
| F3 | Shares órfãos = 0 após start-new / delete checklist |
