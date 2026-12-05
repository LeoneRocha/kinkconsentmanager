# Plano de Implementação Frontend — Alterar Senha e Exclusão de Conta (LGPD)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico Frontend — ondas S3–S4, arquivos-alvo e testes  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Backend Vinculado:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Índice:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## 1. Diretrizes

1. **UX na `/profile`** — seções abaixo do formulário de preferências (Conta / Segurança).
2. **Consentimento antes da API** — modal de exclusão pergunta e deixa claro que é **irreversível**; Cancelar nunca chama DELETE.
3. **Pós-delete** — logout, limpar tokens/rascunhos locais, redirect landing/signin.
4. **i18n completo** — `account.changePassword.*` / `account.delete.*` em todas as culturas; `check:i18n`.
5. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Frontend

```mermaid
flowchart TD
  S3["S3: Models + API + seções /profile"]
  S4["S4: Specs + QA + smoke"]

  S3 --> S4
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **S3** | Models, `account-api`, painéis senha/exclusão, i18n, clear storage | S2 BE + profile page F2 |
| **S4** | Specs Jest, check:i18n, tsc, build, smoke manual | S3 |

> Contratos TS podem ser preparados em paralelo a S0 (espelho §7 do levantamento), mas wiring HTTP só após S2.

---

## 3. Arquivos-alvo

| Área | Caminho sugerido |
| :--- | :--- |
| Models | `core/models/account.model.ts` (ou `change-password` / `delete-account`) + barrel |
| API | `core/services/account-api.service.ts` (+ specs) |
| UI | `features/profile/.../change-password-panel/`, `delete-account-panel/` **ou** seções na `profile-page` |
| Auth | Reutilizar `AuthService.logout()` + limpeza `ChecklistAutosaveService` / storage |
| i18n | `assets/i18n/pages/profile/*.json` — chaves `account.*` |
| Specs | panels + account-api + fluxos de modal |

---

## 4. Detalhamento por onda

### S3 — Models, API e UX

- Interfaces `ChangePasswordRequest` / `DeleteAccountRequest`.
- `AccountApiService`:
  - `changePassword(payload)` → `POST /api/v1/account/password`
  - `deleteAccount(payload)` → `DELETE /api/v1/account` (body JSON)
  - Unwrap envelope / erros MessageKey via feedback existente.
- **Alterar senha:** form reativo (atual, nova, confirmar); validação client alinhada à política; submit → toast sucesso; limpar campos.
- **Apagar conta:**
  1. Zona de perigo + botão abre modal.
  2. Copy irreversível + lista do que será apagado + pergunta direta.
  3. Senha atual + input `DELETE` + checkbox permanente.
  4. Botão destrutivo disabled até RN-AC-09; Cancelar sempre ativo.
  5. Só no confirm: chamar API → em sucesso: logout + clear storage + `navigate` landing/signin.
- i18n em 10 locales (`account.changePassword.*`, `account.delete.*`).

### S4 — QA

- Specs:
  - API unwrap / erro senha inválida.
  - Modal: Cancelar não chama HTTP; botão destrutivo gated; fluxo feliz chama delete + logout.
- `npm run check:i18n`, `npx tsc --noEmit`, `npm run build:prod`.
- Smoke: conta com dados → change password → login nova → delete → 401 e UI pública.

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| API FE | change 200; delete 200; erro 4xx propaga |
| Change form | validação mismatch; submit chama API |
| Delete modal | Cancelar sem HTTP; disabled sem checkbox/`DELETE`; confirm chama API |
| Pós-delete | logout + redirect |
| i18n | `check:i18n` |

---

## 6. Riscos e mitigações (Frontend)

| Risco | Mitigação |
| :--- | :--- |
| Delete acidental | Modal em camadas + gated button (RN-AC-08/09) |
| Storage residual | Checklist autosave cleanup no mesmo fluxo do logout |
| Copy fraca de irreversibilidade | Chaves i18n dedicadas; review de UX |
| DELETE+body | Alinhar com BE; se alias POST, encapsular no service |

---

## 7. Sequência sugerida

1. Models/i18n enquanto S2 fecha.
2. S3 após S2 + `/profile` base.
3. S4 + smoke → checklist.

---

## 8. Fora de escopo deste plano

- Soft-delete UI.
- Portabilidade / download de dados.
- Forgot-password (rotas já existentes).
- Implementação backend (ver [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)).
