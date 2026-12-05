# Plano de Implementação — Perfil do Usuário (`UserKinkProfile`)

**Projeto:** KinkConsentManager  
**Documento:** Índice dos planos técnicos (Backend / Frontend)  
**Versão:** 2.1  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente — Metadata JSON tipado; multi-selects como objetos (Kind + CustomText)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## Planos por camada / trilha

| Camada / trilha | Documento | Ondas |
| :--- | :--- | :--- |
| **Backend (perfil)** | [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md) | B0 → B1 → B2 → B3 |
| **Frontend (perfil)** | [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md) | F0 → F1 → F2 → F3 |
| **Conta: senha + exclusão LGPD** | [PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md](./PLANO_IMPLEMENTACAO_ALTERAR_SENHA_E_EXCLUSAO_CONTA.md) | S0 → S4 |

---

## Visão das dependências

```mermaid
flowchart TD
  B0["B0 Contratos BE"]
  B1["B1 Migration"]
  B2["B2 Domínio"]
  B3["B3 API/Tests"]
  F0["F0 Models/i18n"]
  F1["F1 API FE"]
  F2["F2 Página"]
  F3["F3 QA FE"]

  B0 --> B1 --> B2 --> B3
  B0 --> F0 --> F1 --> F2 --> F3
  B3 --> F1
  B3 --> F3
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **B0** | Enums + objetos multi; Metadata; DTOs; resx; catálogos | — |
| **B1** | Entity + migration + backfill | B0 |
| **B2** | Repo, service, validators, CQRS | B1 |
| **B3** | Controller + testes BE | B2 |
| **F0** | TS models, rotas, i18n | B0 (contratos) |
| **F1** | `profile-api.service` | F0 + B3 |
| **F2** | Página `/profile` + form + nav | F1 |
| **F3** | QA FE + smoke | F2 + B3 |

---

## Sequência sugerida

1. Backend B0 → B1 (migration Dev; cascade profile preparado para exclusão de conta).
2. Backend B2 → B3 (API profile verde).
3. Frontend F0 em paralelo após B0; F1+ após B3.
4. Trilha S0–S4 (alterar senha + apagar conta) após B1; UI S3 após F2.
5. F3 + S4 + smoke → atualizar checklist → arquivar em `Feito/` quando 100%.

---

## Fora de escopo (comum)

- Billing / alteração de `PlanTier`.
- UI admin / `AccountKind`.
- Avatar, profile público, matching social.
- Ligar automaticamente `PlanTier` aos plan-limit services.
- Detalhe de senha/exclusão: ver plano dedicado acima (não misturar com B0–F3 de preferências).
