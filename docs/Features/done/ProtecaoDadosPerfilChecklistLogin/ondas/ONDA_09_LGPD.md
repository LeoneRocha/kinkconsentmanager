# Onda 9 — LGPD

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** [Onda 4](./ONDA_04_NOME_PERFIL_E_LOGIN_CIFRADOS.md)  
**Migration (só adiciona):** `AddUserKinkAcceptedTerms` (`20261213005845_AddUserKinkAcceptedTerms`)  
**Status:** 🟨 Parcial *(aceite dos Termos de Uso O9-01 e fluxo FE concluídos em 12/12/2026)*  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Atender aos requisitos de LGPD para dados sensíveis ("vida sexual"): consentimento explícito e versionado, portabilidade/exportação completa dos dados, exclusão efetiva (incluindo snapshots e destruição das DEKs), política de retenção e documentação institucional. (Risco R-16.)

---

## 2. Escopo Backend

- **Aceite versionado dos Termos de Uso (0..1 por usuário):** entidade [`UserKinkAcceptedTerm`](../../../../backend/Core/KinkConsentManager.Core/Domain/Entities/UserKinkAcceptedTerm.cs) mapeada para `kink_consent."UserKinkAcceptedTerms"` com índice único em `UserKinkId`, colunas compactas `: short` (`TermsConsentType`, `TermsAcceptanceSource`, `TermsConsentVersion`), `AcceptedAtUtc`, `AcceptedIp`, e no cadastro por e-mail `LoginSnapshot` (texto claro para auditoria) + `EmailHashSnapshot` (apenas hash, sem e-mail legível ou cifrado reversível). Exigido no cadastro por e-mail e registrável via `POST /api/v1/account/terms/accept` após login externo (ou atualização de versão in-place), controlado globalmente por `TermsOfUse:Enabled`.
- **Portabilidade / Exportação:** ~~novo endpoint `GET /api/v1/account/export`~~ **⏭️ Pulada (D-13, 12/12/2026):** não existe exportação separada de conta porque o checklist já possui exportação própria.
- **Exclusão de conta (`DeleteAccountCommand` / `HardDeleteWithCascadeAsync`):** cobre todas as 7 tabelas do usuário (`UserKinks`, `UserKinkProfiles`, `UserKinkCheclists`, `UserKinkChecklistShares` incluindo `ProfileSnapshotProtected`, `UserKinkRefreshTokens`, `UserKinkExternalLogins` e `UserKinkAcceptedTerms`, além dos envelopes KCM1 com DEKs inline) + invalidação de cache e limpeza local no frontend; regra obrigatória `R-GOV-ACCOUNT-DELETION` formalizada em [`PROJECT_GUIDELINES.md`](../../../PROJECT_GUIDELINES.md).
- **Retenção:**
  - links revogados/expirados (`ChecklistSharing:RevokedRetentionDays`);
  - `UserKinkRefreshToken.CreatedByIp` (truncar ou hashear ao fim da retenção do `RefreshTokenCleanup*`);
  - logs e backups.
- **Governança (fora do código):** RIPD, encarregado (DPO) e canal publicados, plano de resposta a incidentes (ANPD) e revisão jurídica *(não é aconselhamento jurídico)*.

---

## 3. Escopo Frontend (`PLANO_IMPLEMENTACAO_FRONTEND.md` §7)

- **Aceite de Termos de Uso (reutilizável e extensível):**
  - Cadastro por e-mail (`auth-register-form` / `sign-up-page`): checkbox obrigatório e link *Ler termos de uso* abrindo dialog modal com [`TermsContentComponent`](../../../../frontend/src/app/shared/components/terms-content/terms-content.component.ts) reutilizável.
  - Login externo Google/Microsoft e rotas autenticadas: tela centralizada pós-login (`/terms/accept`) reutilizando [`TermsContentComponent`](../../../../frontend/src/app/shared/components/terms-content/terms-content.component.ts), persistindo via `POST /api/v1/account/terms/accept` (sem passar por ela nos logins seguintes quando já aceito); se ignorada ou acessada rota protegida sem aceite, o guard extensível `termsAcceptanceGuard` redireciona imediatamente para `/terms/accept` bloqueando `/dashboard`, `/checklist`, `/checklist/fill`, `/checklist/export`, `/profile` e futuras features.
  - Controle global via `environment.termsAcceptance` (`TERMS_ACCEPTANCE_CONFIG` no runtime do Angular).
- **Perfil:** aviso de que os dados são cifrados e de que o nome de exibição pode ser um apelido.
- **"Incluir perfil no link":** pré-visualização do que será exibido.
- **Conta:** ~~ação **Exportar meus dados** (`GET /api/v1/account/export`)~~ *(N/A por D-13: checklist já possui exportação)* e texto na **Excluir conta** explicando a exclusão definitiva dos dados, tokens, perfil, termos aceitos e links compartilhados.
- **`privacy-page`:** atualizar com criptografia por registro, hash dos identificadores, retenção, encarregado, contato e direitos do titular.

---

## 4. Migration (só adiciona) — `AddUserKinkAcceptedTerms`

- Tabela `kink_consent."UserKinkAcceptedTerms"` (`UserKinkId` único 0..1, `ConsentType` `smallint`, `ConsentVersion` `smallint`, `Accepted`, `AcceptedAtUtc`, `AcceptedIp`, `Source` `smallint`, `LoginSnapshot`, `EmailHashSnapshot`).

---

## 5. Testes

- Exportação completa sem segredos, exclusão total (incluindo snapshots/DEKs), consentimento obrigatório no cadastro e primeiro login externo, cobertura Jest dos componentes alterados.

---

## 6. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O9-01 | [x] | Migration `AddUserKinkAcceptedTerms` (`UserKinkAcceptedTerm` 0..1) e aceite versionado (cadastro e 1º login externo) | BE Onda 9 | ✅ | 12/12/2026 — tabela `UserKinkAcceptedTerms` com índice único `UserKinkId`, enums `: short`, `LoginSnapshot` + `EmailHashSnapshot`, `POST /api/v1/account/terms/accept` e `TermsOfUse:Enabled` |
| O9-02 | [ ] | Endpoint `GET /api/v1/account/export` | BE Onda 9 | ⏭️ | Não implementar (D-13, 12/12/2026): checklist já possui exportação |
| O9-03 | [x] | Exclusão de conta cobrindo snapshots e destruição das DEKs | BE Onda 9 | ✅ | 12/12/2026 — revisado: `HardDeleteWithCascadeAsync` apaga todas as 7 tabelas do usuário + cache + limpeza local FE; regra `R-GOV-ACCOUNT-DELETION` em `PROJECT_GUIDELINES.md` e testada em `UserKinkRepositoryTests` |
| O9-04 | [ ] | Retenção: links revogados/expirados, `CreatedByIp`, logs, backups | R-16 | ⬜ | |
| O9-05 | [ ] | FE: consentimento, exportar meus dados, textos do perfil e `privacy-page` | FE §7 | 🟨 | Termos + `termsAcceptanceGuard` + `environment.termsAcceptance` concluídos (12/12/2026); exportar dados N/A (`D-13`); textos de perfil e `privacy-page` pendentes |
| O9-06 | [ ] | RIPD, encarregado e canal publicados, plano de incidentes, revisão jurídica (não é aconselhamento jurídico) | BE Onda 9 | ⬜ | |
