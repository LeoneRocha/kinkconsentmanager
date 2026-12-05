# Plano de Implementação Frontend — Perfil do Usuário (`UserKinkProfile`)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico Frontend — ondas F0–F3, arquivos-alvo e testes  
**Versão:** 2.1  
**Data:** 5 de Dezembro de 2026  
**Status:** ✅ Implementado (F0–F3) — área Conta reservada (senha/exclusão na trilha S)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Backend Vinculado:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
**Plano Conta (senha + exclusão LGPD):** [../ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO.md](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Índice:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## 1. Diretrizes

1. **Espelhar contrato HTTP do levantamento §9** — DTOs TS alinhados ao BE (listas multi = `{ kind, customText }`).
2. **Profile opcional na UX** — GET 404 → formulário vazio; primeiro save cria.
3. **i18n completo** — labels de kinds e copy de formulário em todas as culturas; `check:i18n`.
4. **Privacidade** — rota autenticada; sem exposição pública de preferências.
5. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Frontend

```mermaid
flowchart TD
  F0["F0: Models + rotas + i18n"]
  F1["F1: ProfileApiService"]
  F2["F2: Página /profile + formulário"]
  F3["F3: QA FE + integração"]

  F0 --> F1 --> F2 --> F3
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **F0** | TS models, `APP_ROUTE_URLS.profile`, dicionários i18n | B0 (contratos) do [plano BE](./PLANO_IMPLEMENTACAO_BACKEND.md) |
| **F1** | `profile-api.service.ts` GET/PUT + specs | F0 + B3 (rotas HTTP estáveis) |
| **F2** | Feature `profile` page + form sections + nav link | F1 |
| **F3** | Jest, `check:i18n`, `tsc`, `build:prod`; smoke E2E manual | F2 + B3 |

---

## 3. Arquivos-alvo

| Área | Caminho sugerido |
| :--- | :--- |
| Models | `core/models/user-profile.model.ts` |
| Rotas | `core/routes` — `profile` |
| API | `core/services/profile-api.service.ts` |
| Feature | `features/profile/pages/profile-page/` + componentes de seção se necessário |
| Nav | Header / shell autenticado — link Perfil |
| i18n | `assets/i18n/pages/profile/*.json` (`painTolerance.*`, `experienceLevels.*`, `relationshipTypes.*`, `locations.*`, `interestCategories.*` + form/nav) |
| Specs | page + api service |

---

## 4. Detalhamento por onda

### F0 — Models, rotas & i18n

- Types/constantes: `PROFILE_PAIN_TOLERANCES`, `PROFILE_EXPERIENCE_LEVELS`, `PROFILE_*_KINDS`.
- Interfaces: `ProfileRelationshipType` / `ProfileLocation` / `ProfileInterestCategory` (`kind` + `customText`), `UserProfileDto`, `UpsertUserProfileRequest`.
- Rota `/profile` + guard autenticado.
- Dicionários `pages/profile` em todas as culturas + label de nav.

### F1 — Profile API Service

- `GET /api/v1/profile` / `PUT /api/v1/profile` com unwrap do envelope.
- Specs Jest: sucesso, 404 (sem profile), erros de validação.

### F2 — Página & UX

- Formulário com `signal`/`forms` alinhado ao design system existente (página utilitária — padrões de auth forms / settings).
- Select de tolerância à dor: `PROFILE_PAIN_TOLERANCES` + `profile.painTolerance.{id}`.
- Selects de experiência: `PROFILE_EXPERIENCE_LEVELS` + `profile.experienceLevels.{id}`; se `custom`, input de anos.
- Multi-selects montam arrays de `{ kind, customText }`; kinds via `PROFILE_*_KINDS` + i18n; seção locais = **Interesses em locais**; `not_informed` exclusivo; input de texto no item `custom` (relacionamento / locais / interesses).
- Load: GET 404 → form vazio; Save PUT; feedback + atualizar estado local.
- Link **Perfil** no shell autenticado.
- **Reservar área na página** para seções **Alterar senha** e **Apagar conta** (implementação detalhada na trilha S3 do [plano FE de conta](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/PLANO_IMPLEMENTACAO_FRONTEND.md)).

### F3 — QA

- Specs page/form críticos.
- `npm run check:i18n`, `npx tsc --noEmit`, `npm run build:prod`.
- Smoke E2E manual com API (register → login → `/profile` → save → reload).

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| FE API | unwrap; erros; 404 sem profile |
| FE page | render seções; submit chama PUT; custom mostra input texto/anos |
| i18n | `npm run check:i18n` |

---

## 6. Riscos e mitigações (Frontend)

| Risco | Mitigação |
| :--- | :--- |
| Catálogos divergirem FE/BE | Espelhar levantamento §5/§9; validator BE como source of truth |
| Confusão Login vs DisplayName | UI deixa claro: Login = conta; Nick = perfil |
| Contrato HTTP mudar durante FE | F0 só após B0; F1 após B3 estável |

---

## 7. Sequência sugerida

1. F0 após contratos B0 estáveis (pode paralelizar com B1–B2).
2. F1 após B3 (API verde).
3. F2 → F3 + smoke → marcar checklist.

---

## 8. Fora de escopo deste plano

- Billing / alteração de `PlanTier` na UI.
- Painel admin / gates por `AccountKind`.
- Avatar, profile público, matching social.
- Implementação backend de perfil (ver [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)).
- Lógica/API de alterar senha e apagar conta (ver [../ALTERAR_SENHA_E_EXCLUSAO_CONTA/](../ALTERAR_SENHA_E_EXCLUSAO_CONTA/); só o encaixe de layout em F2).
