# Levantamento Funcional e Técnico — Alterar Senha e Exclusão de Conta (LGPD)

**Projeto:** KinkConsentManager — Plataforma de Checklists de Limites, Consentimento e Práticas Consensuais  
**Documento:** Especificação da troca de senha autenticada e exclusão definitiva da conta (direito de eliminação)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** Documentação pronta; implementação pendente  
**Planos:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) ([Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Frontend](./PLANO_IMPLEMENTACAO_FRONTEND.md)) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Dependências / irmãos:**  
- [Perfil do Usuário](../PerfilUsuario/LEVANTAMENTO_FUNCIONAL_TECNICO.md) — UX na página `/profile`  
- [Ativação e recuperação de senha](../Feito/AtivacaoContaERecuperacaoSenha/LEVANTAMENTO_FUNCIONAL_TECNICO.md) — forgot/reset públicos (fora deste escopo)

---

## Sumário

1. [Visão Geral e Motivação](#1-visão-geral-e-motivação)
2. [Estado Atual](#2-estado-atual)
3. [Decisões de Produto](#3-decisões-de-produto)
4. [Regras de Negócio](#4-regras-de-negócio)
5. [Requisitos Funcionais](#5-requisitos-funcionais)
6. [Requisitos Não-Funcionais e LGPD](#6-requisitos-não-funcionais-e-lgpd)
7. [Contratos de API](#7-contratos-de-api)
8. [Frontend / UX](#8-frontend--ux)
9. [Critérios de Aceite](#9-critérios-de-aceite)
10. [Fora de Escopo](#10-fora-de-escopo)

---

## 1. Visão Geral e Motivação

Na página `/profile`, além do cadastro de preferências kink, o usuário autenticado precisa:

1. **Alterar a senha** — senha atual + nova + confirmação.
2. **Apagar a própria conta** — exclusão definitiva de **todos** os dados pessoais associados (conta, perfil, checklists, shares, refresh tokens), alinhado à LGPD (direito de eliminação / autodeterminação informativa).

Esta trilha é **separada** do CRUD de `UserKinkProfile`, mas a UX vive na mesma área de Perfil (seção **Conta / Segurança**).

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

## 2. Estado Atual

| Peça | Situação |
| :--- | :--- |
| Login / register / activate | Entregues |
| Forgot / reset com senha temporária | Entregues ([AtivacaoContaERecuperacaoSenha](../Feito/AtivacaoContaERecuperacaoSenha/)) |
| Página `/profile` (preferências) | Entregue / em curso na trilha Perfil |
| Troca de senha **logado** | Inexistente |
| Apagar conta + cascade LGPD | Inexistente (cascade de profile já preparado no perfil B1) |

---

## 3. Decisões de Produto

| Decisão | Escolha fechada |
| :--- | :--- |
| **Onde na UI** | Seções em `/profile` (abaixo do formulário de preferências): **Alterar senha** e **Apagar conta** |
| **Alterar senha** | Autenticado; exige senha atual; nova senha passa em `PasswordValidator`; confirmação obrigatória |
| **Pós-troca de senha** | Atualiza `PasswordHash`; limpa senha temporária se houver; **revoga todos os refresh tokens**; opcional: e-mail `kcm_PasswordChangedConfirmation` |
| **Apagar conta** | Hard delete da linha `UserKink` (não soft-delete); **procedimento irreversível** |
| **Consentimento do usuário** | Antes de qualquer chamada à API, a UI **pergunta se deseja continuar** e deixa explícito que **não há como desfazer**; só avança com aceite consciente |
| **Confirmação em camadas** | (1) aviso de irreversibilidade + lista do que será apagado; (2) pergunta “Deseja realmente apagar sua conta?”; (3) senha atual; (4) digitar `DELETE` (ou equivalente i18n); (5) botão destrutivo no modal — Cancelar sempre disponível |
| **Escopo do delete** | Cascade remove: refresh tokens, checklists, shares, `UserKinkProfile` (quando existir) — zero residual de dados pessoais do titular |
| **Pós-delete** | Invalidar sessão no cliente; limpar storage local (tokens/rascunhos); redirecionar para landing/login |
| **Não é** | Forgot-password público (já coberto pela feature de recuperação) |

---

## 4. Regras de Negócio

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

## 5. Requisitos Funcionais

| Código | Requisito | Prioridade |
| :--- | :--- | :--- |
| **RF-AC-01** | `POST /api/v1/account/password` autenticado com validação Fluent + política de senha. | Alta |
| **RF-AC-02** | Após change password: hash atualizado, tokens revogados, temp password limpa; MessageKey de sucesso. | Alta |
| **RF-AC-03** | `DELETE /api/v1/account` autenticado com senha + confirmation `DELETE`. | Alta |
| **RF-AC-04** | Hard delete `UserKink` com cascade completo (zero residual). | Alta |
| **RF-AC-05** | Seção **Alterar senha** em `/profile`. | Alta |
| **RF-AC-06** | Seção **Apagar conta** com modal de consentimento em camadas (RN-AC-08/09). | Alta |
| **RF-AC-07** | Pós-delete: logout, limpar storage, redirect público. | Alta |
| **RF-AC-08** | i18n completa (BE resx + FE pages/profile account.*). | Alta |

---

## 6. Requisitos Não-Funcionais e LGPD

| Código | Requisito |
| :--- | :--- |
| **RNF-AC-01** | Eliminação efetiva: após delete, queries por `UserKinkId` em profile/checklists/shares/tokens retornam vazio. |
| **RNF-AC-02** | Sem soft-delete disfarçado nesta onda (sem “conta desativada” que preserve dados pessoais). |
| **RNF-AC-03** | Senhas nunca em logs; corpo de delete sem ecoar a senha em MessageKey/descrição. |
| **RNF-AC-04** | Rate limiting / auth já existentes aplicam-se aos novos endpoints. |
| **RNF-AC-05** | Acessibilidade: modal com foco preso, Escape = cancelar, labels claros no botão destrutivo. |

---

## 7. Contratos de API

| Método | Rota | Auth | Body | Sucesso |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/account/password` | Sim | `currentPassword`, `newPassword`, `confirmPassword` | 200 `Account.PasswordChanged` |
| `DELETE` | `/api/v1/account` | Sim | `currentPassword` (+ `confirmation` = `"DELETE"`) | 204 / 200 `Account.Deleted` |

```csharp
public sealed record ChangePasswordRequestDto(
    string CurrentPassword,
    string NewPassword,
    string ConfirmPassword);

public sealed record DeleteAccountRequestDto(
    string CurrentPassword,
    string Confirmation); // esperado: "DELETE"
```

### MessageKeys sugeridos

| Key | Uso |
| :--- | :--- |
| `Account.PasswordChanged` | Troca OK |
| `Account.PasswordChangeFailed` | Falha genérica |
| `Account.CurrentPasswordInvalid` | Senha atual incorreta |
| `Account.Deleted` | Conta apagada |
| `Account.DeleteFailed` | Falha genérica delete |
| `Account.DeleteConfirmationInvalid` | `confirmation` ≠ `DELETE` |

### TypeScript (espelho)

```ts
export interface ChangePasswordRequest {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly confirmPassword: string;
}

export interface DeleteAccountRequest {
  readonly currentPassword: string;
  readonly confirmation: string; // 'DELETE'
}
```

---

## 8. Frontend / UX

### 8.1. Seções em `/profile`

1. **Alterar senha** — campos: senha atual, nova, confirmar; CTA “Salvar nova senha”; feedback MessageKey.
2. **Apagar conta** — zona de perigo + fluxo de consentimento (§8.2).
3. Após delete: toast/mensagem → logout → redirect público.

### 8.2. Fluxo de exclusão — perguntar e deixar claro que é irreversível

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
2. Modal abre com título/copy: **“Esta ação é irreversível”** e lista (conta, perfil, checklists, links compartilhados, sessões).
3. Pergunta: **“Deseja realmente apagar sua conta e todos os dados associados?”**
4. Campos: senha atual; digitar `DELETE`; checkbox **“Entendo que não poderei recuperar estes dados”**.
5. CTA **Cancelar** (sempre habilitado) e **Apagar definitivamente** (destrutivo, desabilitado até RN-AC-09).
6. Só então chama a API; fechar/cancelar → **nenhuma** requisição de delete.

### 8.3. i18n FE (sugestão)

`account.changePassword.*`, `account.delete.irreversibleWarning`, `account.delete.confirmQuestion`, `account.delete.whatWillBeRemoved`, `account.delete.understandPermanent`, `account.delete.typeDelete`, `account.delete.cancel`, `account.delete.confirm` — em `pages/profile` (todas as culturas).

---

## 9. Critérios de Aceite

| # | Given / When / Then |
| :--- | :--- |
| **CA-01** | Given senha atual correta e nova válida, When POST password, Then 200, hash muda, refresh tokens revogados. |
| **CA-02** | Given senha atual errada, When POST password, Then erro sem alterar hash. |
| **CA-03** | Given confirmação ≠ `DELETE` ou senha errada, When DELETE account, Then erro e linhas do usuário intactas. |
| **CA-04** | Given conta com profile+checklist+share+tokens, When DELETE válido, Then 0 residual por `UserKinkId`. |
| **CA-05** | Given modal de exclusão, When Cancelar, Then nenhuma chamada HTTP de delete. |
| **CA-06** | Given botão destrutivo, When faltam checkbox ou `DELETE`, Then permanece disabled. |
| **CA-07** | Given delete OK, When FE processa, Then logout + storage limpo + redirect público. |

---

## 10. Fora de Escopo

- Soft-delete / “desativar conta” sem apagar dados.
- Exportação / portabilidade de dados (onda futura).
- Apagar conta por admin / suporte.
- Forgot-password / reset com senha temporária (já existente).
- Preferências do perfil (trilha Perfil) e perfil no share/export.
