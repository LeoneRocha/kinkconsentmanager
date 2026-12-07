# Plano de Implementação — Perfil no Share e nos Exports

**Projeto:** KinkConsentManager  
**Documento:** Índice dos planos técnicos (Backend / Frontend)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** PX-B0..PX-F4 implementados; INT (smoke E2E + arquivar `Feito/`) pendente  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## Planos por camada

| Camada | Documento | Ondas |
| :--- | :--- | :--- |
| **Backend** | [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md) | PX-B0 → PX-B3 |
| **Frontend** | [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md) | PX-F0 → PX-F4 |

**Pré-requisito de produto:** Perfil do Usuário (`UserKinkProfile` + `/profile`) e share de checklist (`UserKinkChecklistShares` + `/checklist/shared/:token`) já entregues — ver [../PerfilUsuario/](../PerfilUsuario/) e [../Feito/LinksCompartilhamento/](../Feito/LinksCompartilhamento/).

---

## Visão das dependências

```mermaid
flowchart TD
  B0["PX-B0 Contratos"]
  B1["PX-B1 Migration"]
  B2["PX-B2 Domínio share"]
  B3["PX-B3 Testes BE"]
  F0["PX-F0 Models/i18n"]
  F1["PX-F1 API FE"]
  F2["PX-F2 Share UI + shared page"]
  F3["PX-F3 Exports"]
  F4["PX-F4 QA"]

  B0 --> B1 --> B2 --> B3
  B0 --> F0 --> F1 --> F2 --> F3 --> F4
  B3 --> F1
  B3 --> F4
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **PX-B0** | `SharedProfileSnapshot`, DTOs, MessageKeys/resx | Perfil + share existentes |
| **PX-B1** | Colunas `IncludeProfile` + `ProfileSnapshotJson` + Fluent | PX-B0 |
| **PX-B2** | Snapshot no generate/regenerate/update; GET público com `profile` | PX-B1 |
| **PX-B3** | Unit + integration share+profile | PX-B2 |
| **PX-F0** | Models TS + i18n export/shared | PX-B0 |
| **PX-F1** | `includeProfile` no API FE; `profile` no public DTO | PX-F0 + PX-B3 |
| **PX-F2** | Toggle painel share + seção na shared page | PX-F1 |
| **PX-F3** | Toggle export autenticado + PDF/PNG/XLSX/CSV/Print | PX-F2 |
| **PX-F4** | check:i18n, tsc, build, smoke | PX-F3 + PX-B3 |

---

## Sequência sugerida

1. Backend PX-B0 → PX-B1 (migration Dev).
2. Backend PX-B2 → PX-B3 (API pública com `profile` opcional verde).
3. Frontend PX-F0 em paralelo após PX-B0; PX-F1+ após PX-B3.
4. PX-F2 (share UI) → PX-F3 (exports) → PX-F4 + smoke → atualizar checklist → arquivar em `Feito/` quando 100%.

---

## Fora de escopo (comum)

- Share somente de perfil (sem checklist).
- Profile público isolado / SEO / matching.
- Live sync do snapshot a cada PUT `/profile`.
- Expor `AccountKind` / `PlanTier` / login / e-mail.
- Alterar senha / apagar conta (trilha S do Perfil).
- Billing / gate pago para incluir perfil.
