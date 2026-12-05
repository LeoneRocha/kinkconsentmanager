# Levantamento Funcional e Técnico — Histórico de Checklists (Current + Limite por Plano)

**Projeto:** KinkConsentManager  
**Documento:** Regras de “Iniciar novo”, current vs histórico e limite free vs plano pago  
**Versão:** 1.1  
**Data:** 5 de Dezembro de 2026  
**Status:** Em implementação (F0)  
**Docs irmãos:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) · [ROADMAP.md](./ROADMAP.md)

---

## 1. Regra de produto (fechada)

| Situação | Comportamento |
| :--- | :--- |
| **Plano free** (`maxChecklists = 1`) | Um preenchimento só. **Iniciar novo sempre substitui o atual** (após confirm no FE + recomenda exportar). |
| **Plano pago com vaga** (`activeCount < max`) | **Iniciar novo cria um checklist novo** como `IsCurrent`; o anterior permanece no histórico. |
| **No teto do plano** (`activeCount >= max`) | A API **sempre substitui** o atual (política interna). |

### Quem decide create vs replace?

**Somente o backend** (`ChecklistPlanLimitService` + FluentValidator + `UserKinkChecklistService.StartNewAsync`).

O request `POST /api/v1/checklists` **não** contém flag `replaceIfAtLimit` (nem equivalente). O cliente só dispara “iniciar novo”; o service consulta o teto do plano e aplica:

- `count < max` → criar adicional  
- `count >= max` → substituir  

---

## 2. Fluxo “Iniciar novo”

```mermaid
flowchart TD
  confirm[Confirm_FE_exportar_antes]
  confirm --> api[POST_checklists]
  api --> eval{Service_count_vs_max}
  eval -->|vaga| createNew[Cria_novo_mantem_historico]
  eval -->|no_teto| replace[Substitui_atual]
  createNew --> pickMode[Escolhe_modo]
  replace --> pickMode
```

---

## 3. Modelo e orquestração

- `UserKinkCheclists.IsCurrent` + índice único filtrado.
- `IChecklistPlanLimitService.EvaluateStartNewAsync(userId, activeCount)` — sem parâmetro de replace do cliente.
- `ChecklistPlanLimitValidator` valida teto/`ActiveCount`; a decisão RequiresReplace é do service.

---

## 4. Analogia com links

Mesmo princípio para shares: cliente não escolhe replace; o service decide conforme o plano. Ver [../LinksCompartilhamento/](../LinksCompartilhamento/).
