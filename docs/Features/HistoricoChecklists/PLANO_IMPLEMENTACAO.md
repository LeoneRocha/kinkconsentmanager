# Plano de Implementação — Histórico de Checklists

**Projeto:** KinkConsentManager  
**Versão:** 1.1  
**Data:** 5 de Dezembro de 2026  
**Funcional:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [ROADMAP.md](./ROADMAP.md)

---

## Política de start-new (código — só no service)

```text
POST /api/v1/checklists  body: { schemaVersion?, language? }   // sem flag de replace

max = GetMaxChecklists(user)          // free stub = 1
count = CountActive(user)
eval = EvaluateStartNew(user, count)  // interno

se eval.RequiresReplace:              // count >= max
  Delete/replace excedentes → Add(novo IsCurrent)

senão:                                // count < max (plano pago com vaga)
  ClearCurrentFlags → Add(novo IsCurrent)
```

Orquestração: `ChecklistPlanLimitService.EvaluateStartNewAsync`  
Validação: `ChecklistPlanLimitValidator`  
Persistência: `UserKinkChecklistService.StartNewAsync`

---

## Fases

| Fase | Entrega |
| :--- | :--- |
| **F0** | Iniciar novo FE + `IsCurrent` + POST `/checklists` + stub max=1 (replace interno no free) |
| **F1** | `GET /checklists` + UI histórico + `PUT /{id}/current` |
| **F2** | Planos pagos `maxChecklists > 1` (create sem destruir, ainda sem flag no client) |
| **F3** | Soft-delete / retenção / share por id |

---

## Testes-chave F0

- Free com 1 checklist: start-new → substitui; GET current = vazio novo.
- Body **sem** `replaceIfAtLimit`.
- Pago mock `max=2` com 1 ativo: start-new → 2 linhas; só a nova `IsCurrent`.
