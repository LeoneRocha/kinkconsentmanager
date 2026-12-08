# Onda 9 — LGPD

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** [Onda 4](./ONDA_04_NOME_PERFIL_E_LOGIN_CIFRADOS.md)  
**Migration (só adiciona):** `AddUserConsents`  
**Status:** ⬜ Pendente  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Atender aos requisitos de LGPD para dados sensíveis ("vida sexual"): consentimento explícito e versionado, portabilidade/exportação completa dos dados, exclusão efetiva (incluindo snapshots e destruição das DEKs), política de retenção e documentação institucional. (Risco R-16.)

---

## 2. Escopo Backend

- **Consentimento versionado:** tabela nova `UserKinkConsents` (`UserKinkId`, `ConsentVersion`, `AcceptedAtUtc`), exigido no cadastro e no primeiro login externo.
- **Portabilidade / Exportação:** novo endpoint `GET /api/v1/account/export` retornando perfil, checklist, metadados de links e provedores vinculados (**sem** segredos).
- **Exclusão de conta (`DeleteAccountCommand`):** garantir cobertura dos snapshots e destruição das DEKs.
- **Retenção:**
  - links revogados/expirados (`ChecklistSharing:RevokedRetentionDays`);
  - `UserKinkRefreshToken.CreatedByIp` (truncar ou hashear ao fim da retenção do `RefreshTokenCleanup*`);
  - logs e backups.
- **Governança (fora do código):** RIPD, encarregado (DPO) e canal publicados, plano de resposta a incidentes (ANPD) e revisão jurídica *(não é aconselhamento jurídico)*.

---

## 3. Escopo Frontend (`PLANO_IMPLEMENTACAO_FRONTEND.md` §7)

- Consentimento **específico e destacado** (dados sensíveis) em `auth-register-form` e no primeiro login externo (`auth-external-section`), com link para a política e envio de `consentVersion`.
- **Perfil:** aviso de que os dados são cifrados e de que o nome de exibição pode ser um apelido.
- **"Incluir perfil no link":** pré-visualização do que será exibido.
- **Conta:** ação **Exportar meus dados** (`GET /api/v1/account/export`) e texto na **Excluir conta** explicando o que é apagado (links e snapshots).
- **`privacy-page`:** atualizar com criptografia por registro, hash dos identificadores, retenção, encarregado, contato e direitos do titular.

---

## 4. Migration (só adiciona) — `AddUserConsents`

- Tabela `UserKinkConsents` (`UserKinkId`, `ConsentVersion`, `AcceptedAtUtc`).

---

## 5. Testes

- Exportação completa sem segredos, exclusão total (incluindo snapshots/DEKs), consentimento obrigatório no cadastro e primeiro login externo, cobertura Jest dos componentes alterados.

---

## 6. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O9-01 | [ ] | Migration `AddUserConsents` e consentimento versionado (cadastro e 1º login externo) | BE Onda 9 | ⬜ | |
| O9-02 | [ ] | Endpoint `GET /api/v1/account/export` | BE Onda 9 | ⬜ | |
| O9-03 | [ ] | Exclusão de conta cobrindo snapshots e destruição das DEKs | BE Onda 9 | ⬜ | |
| O9-04 | [ ] | Retenção: links revogados/expirados, `CreatedByIp`, logs, backups | R-16 | ⬜ | |
| O9-05 | [ ] | FE: consentimento, exportar meus dados, textos do perfil e `privacy-page` | FE §7 | ⬜ | |
| O9-06 | [ ] | RIPD, encarregado e canal publicados, plano de incidentes, revisão jurídica (não é aconselhamento jurídico) | BE Onda 9 | ⬜ | |
