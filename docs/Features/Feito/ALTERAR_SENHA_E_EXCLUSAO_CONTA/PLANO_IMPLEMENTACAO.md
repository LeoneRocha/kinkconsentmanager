# Plano de Implementação — Alterar Senha e Exclusão de Conta (LGPD)

**Projeto:** KinkConsentManager  
**Documento:** Índice dos planos técnicos (Backend / Frontend)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## Planos por camada

| Camada | Documento | Ondas |
| :--- | :--- | :--- |
| **Backend** | [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md) | S0 → S2 |
| **Frontend** | [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md) | S3 → S4 |

**Pré-requisitos:** cascade `UserKink` → profile/checklists/shares/tokens (perfil B1); página `/profile` (perfil F2) para encaixe da UX.

---

## Visão das dependências

```mermaid
flowchart TD
  S0["S0 Contratos"]
  S1["S1 Domínio"]
  S2["S2 API/Tests"]
  S3["S3 FE /profile"]
  S4["S4 QA + smoke LGPD"]

  S0 --> S1 --> S2
  S0 --> S3
  S2 --> S3
  S2 --> S4
  S3 --> S4
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **S0** | DTOs, MessageKeys/resx, FluentValidation | — |
| **S1** | Change password + delete account + cascade | S0 (+ profile entity se já migrado) |
| **S2** | `AccountsController` + unit/integration | S1 |
| **S3** | API client + seções senha/exclusão em `/profile` | S2 + profile page F2 |
| **S4** | Specs FE, smoke LGPD, check:i18n/build | S2 + S3 |

---

## Sequência sugerida

1. S0 → S1 (change password pode adiantar; delete exige cascade profile).
2. S2 (API verde).
3. S3 após página `/profile` existir.
4. S4 + smoke → checklist 100% → arquivar em `Feito/` quando produto autorizar.

---

## Fora de escopo (comum)

- Soft-delete / desativar sem apagar.
- Portabilidade (export de dados).
- Delete por admin.
- Forgot-password público (feature já entregue).
