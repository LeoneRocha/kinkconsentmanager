# Plano de Implementação Backend — Alterar Senha e Exclusão de Conta (LGPD)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico Backend — ondas S0–S2, arquivos-alvo e testes  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Frontend Vinculado:** [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Índice:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## 1. Diretrizes

1. **Dono-only** — endpoints autenticados; `UserClaimsHelper.TryGetUserId`; sem `userId` na rota.
2. **Senha** — validar atual com hasher existente; nova via `PasswordValidator` / política já usada no register/reset.
3. **Pós-change** — atualizar `PasswordHash`; limpar temp password; revogar refresh tokens; e-mail de confirmação opcional (`kcm_PasswordChangedConfirmation`).
4. **Delete** — hard delete de `UserKink`; cascade EF garante profile/checklists/shares/tokens; **irreversível**.
5. **Privacidade** — nunca logar senhas nem dumps de preferências/checklists.
6. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Backend

```mermaid
flowchart TD
  S0["S0: DTOs + MessageKeys + validators"]
  S1["S1: Service change + delete"]
  S2["S2: Controller + testes"]

  S0 --> S1 --> S2
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **S0** | DTOs, `AccountMessageKeys` + resx, FluentValidation | — |
| **S1** | `IAccountService` (ou extensão auth): change password + delete | S0 |
| **S2** | `AccountsController` + unit/integration | S1 |

> FE S3 depende de S2. Cascade de `UserKinkProfile` deve existir (perfil B1).

---

## 3. Arquivos-alvo

| Área | Caminho sugerido |
| :--- | :--- |
| DTOs | `Domain/DTOs/Account/ChangePasswordRequestDto.cs`, `DeleteAccountRequestDto.cs` |
| Validators | `Domain/Validators/Account/ChangePasswordRequestValidator.cs`, `DeleteAccountRequestValidator.cs` |
| MessageKeys | `Domain/Localization/MessageKeys/AccountMessageKeys.cs` |
| Resx | `Infrastructure/Localization/Resources/AccountMessages*.resx` (todas as culturas) |
| Service | `IAccountService` / `AccountService` **ou** métodos em `IAuthenticationService` |
| CQRS | `Service/Cqrs/Account/Commands/*` (ChangePassword, DeleteAccount) |
| Controller | `APIs/.../Controllers/V1/AccountsController.cs` — `[Authorize]`, rotas `/api/v1/account/...` |
| EF | Auditoria: `ON DELETE CASCADE` UserKink → Profile, Checklist, Share, RefreshToken |
| DI | `WebApplicationBuilderServicesConfigure.cs` |
| Tests | Unit validators/service; Integration change + delete + assert 0 residual |

---

## 4. Detalhamento por onda

### S0 — Contratos

- Records `ChangePasswordRequestDto` / `DeleteAccountRequestDto` (levantamento §7).
- FluentValidation:
  - Change: campos required; `NewPassword` == `ConfirmPassword`; `NewPassword` ≠ `CurrentPassword`; política de senha.
  - Delete: `CurrentPassword` required; `Confirmation` equals `"DELETE"` (Ordinal).
- MessageKeys + resx: `Account.PasswordChanged`, `Account.PasswordChangeFailed`, `Account.CurrentPasswordInvalid`, `Account.Deleted`, `Account.DeleteFailed`, `Account.DeleteConfirmationInvalid`.
- Registrar validators via assembly scan existente.

### S1 — Domínio

- **ChangePasswordAsync(userKinkId, request):**
  1. Validate Fluent.
  2. Load user; se null/inativo → fail.
  3. Verify `CurrentPassword` → senão `Account.CurrentPasswordInvalid`.
  4. Hash `NewPassword`; persist; clear temp password fields.
  5. Revoke all refresh tokens do usuário.
  6. Opcional: enqueue e-mail `kcm_PasswordChangedConfirmation` (mesmo padrão do reset).
  7. Return 200 + `Account.PasswordChanged`.
- **DeleteAccountAsync(userKinkId, request):**
  1. Validate Fluent.
  2. Verify current password → senão fail **sem** delete.
  3. Hard delete `UserKink` (repo/`Remove` + SaveChanges); cascade remove filhos.
  4. Não logar conteúdo.
  5. Return 200/204 + `Account.Deleted`.
- Confirmar em testes de integração que Profile/Checklist/Share/Token somem.

### S2 — API & testes

- `AccountsController`:
  - `POST /api/v1/account/password`
  - `DELETE /api/v1/account` (body JSON — se DELETE+body for problemático em algum client, aceitar `POST /api/v1/account/delete` como alias documentado; **preferência:** DELETE com body como no levantamento).
- CQRS handlers finos → service.
- Unit: validators; service change (tokens revogados); service delete (senha errada não apaga).
- Integration: register → activate → login → change password → login com nova → criar profile/checklist/share → delete → GET autenticado 401 e DB sem residual.

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| Validator | Senha atual vazia; nova fraca; confirmação divergente; confirmation ≠ `DELETE` |
| Service change | Hash atualizado; tokens revogados; temp password limpa |
| Service delete | User + profile + checklists + shares + tokens = 0; senha errada não apaga |
| Integration | Ciclo autenticado change + delete (CA-01..CA-04) |

---

## 6. Riscos e mitigações (Backend)

| Risco | Mitigação |
| :--- | :--- |
| Cascade incompleto | Teste integration conta com dados; revisar Fluent FKs |
| DELETE HTTP sem body em proxies | Documentar; fallback `POST .../delete` se necessário |
| Sessões órfãs após change | Revogar refresh tokens obrigatório (RN-AC-03) |
| E-mail pós-change falhar | Não falhar a troca; logar erro de despacho |

---

## 7. Sequência sugerida

1. S0 → S1 (Dev).
2. S2 verde → liberar FE S3.

---

## 8. Fora de escopo deste plano

- Soft-delete / desativar conta.
- Portabilidade de dados.
- Delete admin.
- Forgot-password (já entregue).
- Implementação frontend (ver [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)).
