# Plano de Implementação — Alterar Senha e Exclusão de Conta (LGPD)

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico BE/FE — troca de senha autenticada + apagar conta e todos os dados pessoais  
**Versão:** 1.1  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente (trilha paralela ao perfil) — confirmação irreversível na exclusão  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Planos irmãos:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md) · [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 1. Motivação

Na página `/profile`, além do cadastro de preferências, o usuário autenticado precisa:

1. **Alterar a senha** (com senha atual + nova + confirmação).
2. **Apagar a própria conta** — exclusão definitiva de **todos** os dados pessoais associados (conta, perfil, checklists, shares, refresh tokens), alinhado à LGPD (direito de eliminação / autodeterminação informativa).

Esta trilha é **separada** do CRUD de `UserKinkProfile`, mas a UX vive na mesma área de Perfil (seção “Conta / Segurança”).

---

## 2. Decisões fechadas

| Decisão | Escolha |
| :--- | :--- |
| **Onde na UI** | Seções na página `/profile` (abaixo do formulário de preferências): **Alterar senha** e **Apagar conta** |
| **Alterar senha** | Autenticado; exige senha atual; nova senha passa em `PasswordValidator`; confirmação obrigatória |
| **Pós-troca de senha** | Atualiza `PasswordHash`; limpa senha temporária se houver; **revoga todos os refresh tokens**; opcional: e-mail `kcm_PasswordChangedConfirmation` (já usado no reset) |
| **Apagar conta** | Hard delete da linha `UserKink` (não soft-delete); **procedimento irreversível** |
| **Consentimento do usuário** | Antes de qualquer chamada à API, a UI **pergunta se deseja continuar** e deixa explícito que **não há como desfazer**; só avança com aceite consciente |
| **Confirmação em camadas** | (1) aviso de irreversibilidade + lista do que será apagado; (2) pergunta “Deseja realmente apagar sua conta?”; (3) senha atual; (4) digitar `DELETE` (ou equivalente i18n); (5) botão destrutivo no modal — Cancelar sempre disponível |
| **Escopo do delete** | Cascade remove: refresh tokens, checklists, shares, `UserKinkProfile` (quando existir) — zero residual de dados pessoais do titular |
| **Pós-delete** | Invalidar sessão no cliente; limpar storage local (tokens/rascunhos); redirecionar para landing/login |
| **Não é** | Forgot-password público (já coberto por [AtivacaoContaERecuperacaoSenha](../AtivacaoContaERecuperacaoSenha/LEVANTAMENTO_FUNCIONAL_TECNICO.md)) |

```mermaid
flowchart TD
  profilePage["FE /profile"]
  changePwd["POST /api/v1/account/password"]
  deleteAcc["DELETE /api/v1/account"]
  userKink["UserKink"]
  profile["UserKinkProfile"]
  checklists["UserKinkCheclist"]
  shares["UserKinkChecklistShare"]
  tokens["UserKinkRefreshToken"]

  profilePage --> changePwd
  profilePage --> deleteAcc
  changePwd --> userKink
  deleteAcc --> userKink
  userKink -->|"cascade"| profile
  userKink -->|"cascade"| checklists
  userKink -->|"cascade"| tokens
  checklists -->|"cascade"| shares
```

---

## 3. Regras de negócio

| Código | Regra |
| :--- | :--- |
| **RN-AC-01** | Somente o dono autenticado altera senha / apaga a própria conta (sem `userId` na rota). |
| **RN-AC-02** | Troca de senha: `currentPassword` deve validar contra `PasswordHash`; `newPassword` ≠ `currentPassword`; `newPassword` == `confirmPassword`; política `PasswordValidator`. |
| **RN-AC-03** | Após troca bem-sucedida: atualizar hash; limpar `TemporaryPasswordHash` / `TemporaryPasswordExpiresAtUtc`; revogar refresh tokens ativos. |
| **RN-AC-04** | Apagar conta: `currentPassword` obrigatório e válido; falha → 401/400 sem deletar nada. |
| **RN-AC-05** | Apagar conta = **DELETE físico** de `UserKink`; FKs com `ON DELETE CASCADE` garantem remoção de profile, checklists, shares e tokens. **Irreversível** — não há restore. |
| **RN-AC-06** | Não logar senhas nem dumps de preferências/checklists no fluxo de exclusão. |
| **RN-AC-07** | Resposta de delete bem-sucedido: 204/200 + MessageKey; cliente encerra sessão imediatamente. |
| **RN-AC-08** | A UI **deve perguntar** se o usuário deseja prosseguir e exibir copy clara de que o procedimento **é irreversível** (perfil, checklists, shares e conta). Sem o aceite explícito no modal, **não** dispara o `DELETE`. |
| **RN-AC-09** | Botão primário do modal de exclusão só habilita após senha preenchida + confirmação textual (`DELETE`) + checkbox “Entendo que esta ação é permanente / irreversível”. |

---

## 4. Contratos de API (sugeridos)

| Método | Rota | Auth | Body | Sucesso |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/account/password` | Sim | `currentPassword`, `newPassword`, `confirmPassword` | 200 `Account.PasswordChanged` |
| `DELETE` | `/api/v1/account` | Sim | `currentPassword` (+ opcional `confirmation` = `"DELETE"`) | 204 / 200 `Account.Deleted` |

```csharp
public sealed record ChangePasswordRequestDto(
    string CurrentPassword,
    string NewPassword,
    string ConfirmPassword);

public sealed record DeleteAccountRequestDto(
    string CurrentPassword,
    string Confirmation); // esperado: "DELETE"
```

MessageKeys sugeridos: `Account.PasswordChanged`, `Account.PasswordChangeFailed`, `Account.CurrentPasswordInvalid`, `Account.Deleted`, `Account.DeleteFailed`, `Account.DeleteConfirmationInvalid`.

i18n FE (sugestão): `account.delete.irreversibleWarning`, `account.delete.confirmQuestion` (“Deseja realmente apagar sua conta? Esta ação é irreversível.”), `account.delete.whatWillBeRemoved`, `account.delete.understandPermanent`, `account.delete.typeDelete`, `account.delete.cancel`, `account.delete.confirm`.

---

## 5. Ondas de entrega

```mermaid
flowchart TD
  S0["S0: DTOs + MessageKeys/resx + validators"]
  S1["S1: Service change password + delete + cascade check"]
  S2["S2: AccountController + testes BE"]
  S3["S3: FE models + API + seções /profile"]
  S4["S4: QA + smoke LGPD"]

  S0 --> S1 --> S2
  S0 --> S3
  S2 --> S3
  S2 --> S4
  S3 --> S4
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **S0** | DTOs, MessageKeys/resx, FluentValidation (`ChangePassword`, `DeleteAccount`) | — |
| **S1** | `IAccountService` / métodos no auth service: change password + delete user; garantir cascade profile (EF) | S0 + profile entity (B1 do perfil) se profile já migrado |
| **S2** | `AccountsController` (ou endpoints em auth); unit + integration | S1 |
| **S3** | Seções FE em `/profile`: formulário senha + zona perigo com **modal perguntando se deseja continuar** e aviso de **irreversibilidade**; limpar storage pós-delete | S2 + página profile (F2) |
| **S4** | Testes FE; smoke: criar dados → delete → confirmar ausência no DB; i18n | S2 + S3 |

> **Ordem recomendada:** implementar após (ou junto ao final de) B1 do perfil, para o cascade de `UserKinkProfile` já existir. Troca de senha pode adiantar sem depender do profile.

---

## 6. Arquivos-alvo

### Backend

| Área | Caminho sugerido |
| :--- | :--- |
| DTOs | `Domain/DTOs/Account/ChangePasswordRequestDto.cs`, `DeleteAccountRequestDto.cs` |
| Validators | `Domain/Validators/Account/*` |
| MessageKeys / resx | `AccountMessageKeys` + `AccountMessages*.resx` (ou estender Auth/Profile) |
| Service | `IAccountService` / extensão de `IAuthenticationService` |
| Controller | `APIs/.../Controllers/V1/AccountsController.cs` |
| EF | Confirmar `ON DELETE CASCADE` UserKink → Profile, Checklist, Share, RefreshToken |
| Tests | Unit validator/service; integration change + delete + assert 0 rows relacionadas |

### Frontend

| Área | Caminho sugerido |
| :--- | :--- |
| Models | `change-password.model.ts`, `delete-account.model.ts` |
| API | `account-api.service.ts` (ou métodos em auth/profile api) |
| UI | Seções na `profile-page` (ou componentes `change-password-panel` / `delete-account-panel`) |
| Auth | Logout + clear tokens/local draft após delete |
| i18n | `pages/profile` — chaves `account.changePassword.*`, `account.delete.*` |

---

## 7. UX (página Perfil)

1. **Alterar senha** — campos: senha atual, nova, confirmar; CTA “Salvar nova senha”; feedback MessageKey.
2. **Apagar conta** — fluxo obrigatório de consentimento (ver §7.1).
3. Após delete: toast/mensagem → logout → redirect público.

### 7.1. Fluxo de exclusão — perguntar e deixar claro que é irreversível

```mermaid
flowchart TD
  zone["Zona de perigo: Apagar conta"]
  open["Abrir modal"]
  warn["Aviso: procedimento IRREVERSÍVEL + lista do que será apagado"]
  ask["Pergunta: Deseja realmente apagar sua conta?"]
  form["Senha atual + digitar DELETE + checkbox permanente"]
  cancel["Cancelar / fechar → nada acontece"]
  confirm["Confirmar exclusão (botão destrutivo)"]
  api["DELETE /api/v1/account"]

  zone --> open --> warn --> ask
  ask --> form
  ask --> cancel
  form --> cancel
  form -->|"só se tudo válido"| confirm --> api
```

Passos na UI:

1. Usuário aciona **Apagar conta** na zona de perigo.
2. Modal abre com título/copy explícitos: **“Esta ação é irreversível”** e lista (conta, perfil, checklists, links compartilhados, sessões).
3. Pergunta direta: **“Deseja realmente apagar sua conta e todos os dados associados?”**
4. Campos: senha atual; digitar `DELETE`; checkbox **“Entendo que não poderei recuperar estes dados”**.
5. CTA **Cancelar** (secundário, sempre habilitado) e **Apagar definitivamente** (destrutivo, desabilitado até cumprir § RN-AC-09).
6. Só então chama a API; se o usuário fechar/cancelar, **nenhuma** requisição de delete é enviada.

---

## 8. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| Validator | Senha atual vazia; nova fraca; confirmação divergente; confirmation ≠ `DELETE` |
| Service change | Hash atualizado; tokens revogados; temp password limpa |
| Service delete | User + profile + checklists + shares + tokens = 0; senha errada não apaga |
| Integration | Ciclo autenticado change + delete |
| FE | Forms; modal pergunta + aviso irreversível; Cancelar não chama API; botão destrutivo só após checkbox/`DELETE`; clear storage; redirect |
| LGPD smoke | Conta com checklist+share+profile → DELETE → queries por `UserKinkId` vazias |

---

## 9. Checklist desta trilha

### S0 — Contratos

- [ ] DTOs `ChangePassword` / `DeleteAccount`
- [ ] MessageKeys + resx (todas as culturas)
- [ ] FluentValidation

### S1 — Domínio

- [ ] Change password (hash + revoke tokens + clear temp)
- [ ] Delete account (hard delete + cascade)
- [ ] Confirmar Fluent cascade `UserKinkProfile`

### S2 — API & testes BE

- [ ] Controller endpoints
- [ ] Unit + integration verdes

### S3 — Frontend

- [ ] API client
- [ ] Seção alterar senha em `/profile`
- [ ] Seção apagar conta (modal: pergunta se deseja + aviso irreversível + senha + `DELETE` + checkbox)
- [ ] Logout + limpeza storage pós-delete
- [ ] i18n

### S4 — QA

- [ ] Specs FE
- [ ] Smoke LGPD no banco
- [ ] `check:i18n` / build

**Total trilha:** 0 / 14 · **0%**

---

## 10. Fora de escopo

- Soft-delete / “desativar conta” sem apagar dados.
- Exportação de dados (portabilidade) — onda futura dedicada.
- Apagar conta por admin / suporte.
- Forgot-password (já existente).
