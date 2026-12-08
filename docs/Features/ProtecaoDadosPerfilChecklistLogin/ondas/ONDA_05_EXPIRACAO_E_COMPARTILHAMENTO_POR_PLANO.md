# Onda 5 — Expiração do compartilhamento e regra Free (um link) / Paid (vários, histórico)

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** Nenhuma (pode ser executada em paralelo às ondas 1 a 4)  
**Migration:** Nenhuma obrigatória (opcional: índice `(UserKinkId, CreatedAt)` para lista do Paid; **sem** índice único por usuário)  
**Status:** ⬜ Pendente  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Objetivo

Liberar a escolha de expiração para **todos os planos** (decisões D-01 e D-09) e consolidar a regra de negócio de compartilhamento:
- **Free:** um único registro de share (gerar novo link atualiza a mesma linha com novo token e expiração);
- **Paid:** vários links e histórico completo (expirados e revogados permanecem no histórico via soft revoke).

*(Corresponde à "sexta onda" do pedido original.)*

---

## 2. Escopo Backend

- **Expiração para todos (D-01):** remover bloqueio por plano (`canEditMetadata`) para escolha de expiração; flag `ChecklistSharing:Expiration:AllowOnFreePlan` deixa de ser necessária.
- **Presets e limites:** adicionar `Days1` (`"1"`) e `Days7` (`"7"`) em `ChecklistShareExpiresPresets`, `ResolveExpiresAtUtc` e validators; `custom` entre mínimo de 1 hora e máximo `ChecklistSharing:Expiration:MaxDays` (padrão 365); `"none"` = `ExpiresAtUtc NULL`.
- **Free (um único registro, D-09):** `GenerateShareTokenAsync` usa `GetLatestByUserKinkIdAsync` (incluindo expiradas/revogadas) dentro de transação e **atualiza a mesma linha** (`ShareToken = Guid.NewGuid()`, `ExpiresAtUtc`, `RevokedAtUtc = NULL`, `IsActive = true`, invalida cache do token antigo). Unicidade garantida no serviço, sem índice único no banco.
- **Paid (vários links e histórico, D-09):** `GetMaxActiveSharesAsync` lê `UserKink.PlanTier` + `ChecklistSharing:Paid:MaxActiveShares`; cada geração cria nova linha; revogação usa `RevokedAtUtc` (soft revoke); novo endpoint paginado `GET /checklists/current/shares` com filtro por status.
- **DTOs:** `UserKinkChecklistDto` recebe `ShareStatus` (`none` | `active` | `expiring` | `expired` | `revoked`), `ShareExpiredAtUtc` e `ServerUtcNow`.
- **Downgrade Paid → Free (D-11, a confirmar):** histórico somente leitura; apenas o link ativo mais recente continua ativo; demais links ativos recebem `RevokedAtUtc`.

### Flags e rollback
`ChecklistSharing:Expiration:MaxDays`, `ChecklistSharing:Paid:MaxActiveShares`, `ChecklistSharing:Free:ReuseSingleShare` (padrão `true`) e `ShareExpirationUiV2`. Rollback: desligar flags; nenhuma coluna é alterada.

---

## 3. Escopo Frontend (`PLANO_IMPLEMENTACAO_FRONTEND.md` §4)

- **Seletor de validade:** opções na ordem `1 dia`, `7 dias`, `30 dias`, `60 dias`, `90 dias`, `Data personalizada` (fuso local → UTC ISO, `min` = +1h, `max` = `MaxDays`), `Sem expiração` (com aviso "o link vale até você revogá-lo"). Atualizar `ChecklistShareExpiresPreset` e i18n (`pt-BR`, `en-US`, `es-ES`: `shareExpires1`, `shareExpires7`, `shareExpiresNoneWarning`).
- **Estado e contagem regressiva:** distintivo **Ativo**, **Expira em breve** (< 24h), **Expirado**, **Revogado**; contagem por `signal` usando `ServerUtcNow` quando disponível.
- **Alterar e remover expiração:** na `shareMetadataSection`, botão Salvar e ação **Remover expiração** com confirmação; aviso quando diminuir a validade.
- **Regras por plano na tela (via `maxActiveShares` do servidor):**
  - **Free:** cartão único com **Gerar novo link** (confirmação: "O link anterior deixará de funcionar"), **Alterar validade** e **Revogar**.
  - **Paid:** lista com histórico, filtros (**Ativos**, **Expirados**, **Revogados**, todos) e ação **Revogar** por linha.
- **Página pública:** mesma mensagem única para link expirado, revogado ou inexistente.
- **Acessibilidade e feature flag:** `label`, `aria-live="polite"`, foco após salvar, flag `ShareExpirationUiV2`.

---

## 4. Testes e Critérios de Pronto

- **Backend:** validators (`1`, `7`, `custom`, Free), Free atualizando a mesma linha + 404 no token anterior + concorrência, Paid criando novas linhas e histórico, downgrade D-11, `ChecklistsApiIntegrationTests`.
- **Frontend (Jest):** 7 opções na ordem, `custom` local → UTC, planos Free/Paid, confirmação ao diminuir/remover/regenerar, contagem regressiva com fake timers, página pública 404, i18n nos 3 idiomas.
- **Pronto quando:** todos os planos escolhem expiração; Free reutiliza registro único; Paid exibe histórico com status; testes verdes.

---

## 5. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O5-01 | [ ] | Backend: presets `1` e `7` em `ChecklistShareExpiresPresets`, `ResolveExpiresAtUtc` e validators | BE Onda 5.2 | ⬜ | |
| O5-02 | [ ] | Backend: `custom` com mínimo de 1 hora e máximo `ChecklistSharing:Expiration:MaxDays`; "sem expiração" = `ExpiresAtUtc NULL` | BE Onda 5.2 | ⬜ | |
| O5-03 | [ ] | Backend: liberar a escolha de expiração para todos os planos (remover o bloqueio `canEditMetadata`; D-01/D-09) | BE Onda 5.2 | ⬜ | |
| O5-04 | [ ] | Backend: `ShareStatus` (inclui `revoked`), `ShareExpiredAtUtc` e `ServerUtcNow` no DTO | BE Onda 5.2 | ⬜ | |
| O5-05 | [ ] | Backend: testes de validators, serviço e `ChecklistsApiIntegrationTests` | BE Onda 5.7 | ⬜ | |
| O5-13 | [ ] | Backend Free: `GenerateShareTokenAsync` procura a share incluindo expiradas/revogadas e **atualiza a mesma linha** (token novo, expiração escolhida ou `NULL`); garantia no serviço, sem índice único por usuário | BE Onda 5.2 | ⬜ | |
| O5-14 | [ ] | Backend Paid: `GetMaxActiveSharesAsync` por plano (`ChecklistSharing:Paid:MaxActiveShares`); novo link = linha nova; expirados/revogados ficam no histórico (soft revoke) | BE Onda 5.2 | ⬜ | |
| O5-15 | [ ] | Backend Paid: `GET /checklists/current/shares` (lista paginada com filtro por status) | BE Onda 5.2 | ⬜ | |
| O5-16 | [ ] | Backend: downgrade Paid → Free conforme D-11 (a confirmar) | BE §1.2, Onda 5.2 | ⬜ | |
| O5-06 | [ ] | FE: `ChecklistShareExpiresPreset` com `'1'` e `'7'`; i18n pt-BR/en-US/es-ES (`shareExpires1`, `shareExpires7`, `shareExpiresNoneWarning`…) | FE §4.1 | ⬜ | |
| O5-07 | [ ] | FE: seletor com as 7 opções (inclui "Sem expiração"), data personalizada no fuso local → UTC, `min`/`max` | FE §4.1 | ⬜ | |
| O5-08 | [ ] | FE: estado (Ativo/Expira em breve/Expirado/Revogado) e contagem regressiva | FE §4.2 | ⬜ | |
| O5-09 | [ ] | FE: alterar e remover expiração com confirmação; aviso ao diminuir a validade | FE §4.3 | ⬜ | |
| O5-10 | [ ] | FE Free: cartão único com **Gerar novo link** e confirmação "o link anterior deixará de funcionar" | FE §4.4 | ⬜ | |
| O5-17 | [ ] | FE Paid: lista com histórico, filtros por status e revogar | FE §4.4 | ⬜ | |
| O5-11 | [ ] | FE: mensagem única para link indisponível na página pública | FE §4.5 | ⬜ | |
| O5-12 | [ ] | FE: acessibilidade, flag `ShareExpirationUiV2` e testes Jest | FE §4.6–4.8 | ⬜ | |
