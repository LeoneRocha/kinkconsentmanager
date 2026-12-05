# Roadmap — Histórico de Checklists

**Projeto:** KinkConsentManager  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Docs:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## Norte

| Plano | Iniciar novo |
| :--- | :--- |
| **Free** | Sempre **substitui** o preenchimento atual (1 só). |
| **Pago com vaga** | **Cria** um novo; o anterior fica no histórico. |
| **No teto** | A API **substitui** o atual automaticamente (cliente não escolhe). |

---

## Fases

- **F0:** Iniciar novo + `IsCurrent` + limite stub 1 (replace automático no free).
- **F1:** Lista de preenchimentos + trocar current.
- **F2:** `maxChecklists > 1` real via plano pago (criar sem destruir).
- **F3:** Retenção, arquivamento, integração com [LinksCompartilhamento](../LinksCompartilhamento/ROADMAP.md) por checklist id.
