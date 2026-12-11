# Onda 6 — Snapshots imutáveis e revogação

**Projeto:** KinkConsentManager · **Tema:** Proteção de dados do perfil, do checklist e do login  
**Dependências:** [Onda 2](./ONDA_02_CRIPTOGRAFIA_CHECKLIST.md) (envelope `KCM1`); alinhada com a [Onda 5](./ONDA_05_EXPIRACAO_E_COMPARTILHAMENTO_POR_PLANO.md) (regra Free/Paid)  
**Migration (só adiciona):** `AddChecklistSnapshots`  
**Expurgo do legado:** [Onda 11](./ONDA_11_EXPURGO_FINAL_LEGADOS.md)  
**Status:** ⏭️ **Pulada** — decisão de produto 11/12/2026: **não implementar** snapshots imutáveis das respostas do checklist no compartilhamento (ver D-12 no [checklist](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)). Não confundir com `ProfileSnapshotProtected` (Onda 3).  
**Documentos de referência:** [Checklist Geral](../CHECKLIST_IMPLEMENTACAO_PROGRESSO.md) · [Plano Backend](../PLANO_IMPLEMENTACAO_BACKEND.md) · [Plano Frontend](../PLANO_IMPLEMENTACAO_FRONTEND.md)

> [!CAUTION]
> **REGRA PARA AGENTE DE IA — CONFIRMAÇÃO EXPLÍCITA OBRIGATÓRIA:**
> Esta onda é **OPCIONAL / APLICAÇÃO FUTURA** e **NÃO deve ser implementada** no ciclo atual.
> Antes de escrever código, criar migration ou alterar qualquer arquivo referente à Onda 6 (snapshots imutáveis), o agente de IA **DEVE parar e solicitar confirmação explícita do usuário** perguntando se deve prosseguir com a implementação desta onda.

---

## 1. Objetivo

Garantir que o link compartilhado represente uma **foto imutável do momento** em que foi gerado (`UserKinkChecklistSnapshots`), preservando `ShareToken` em texto (decisão D-07) e aplicando revogação por soft revoke (`RevokedAtUtc`) sem apagar a linha. (Riscos R-07 e R-08.)

---

## 2. Escopo Backend

- **Tabela nova `UserKinkChecklistSnapshots`:** payload cifrado com envelope `KCM1`, AAD próprio e DEK própria; FK nullable `UserKinkChecklistShares.UserKinkChecklistSnapshotId`.
- **Geração e leitura:**
  - `GenerateShareTokenAsync` cria o snapshot (`Status == Completed` passa a valer na criação do snapshot);
  - `GetSharedChecklistByTokenAsync` lê o snapshot (links legados sem snapshot continuam lendo o checklist ao vivo como hoje);
  - `ShareToken` continua em texto (Guid, D-07) em `GetActiveWithChecklistByTokenAsync`.
- **Regras Free vs. Paid (D-09):**
  - **Free:** gerar novo link (que atualiza a mesma linha de share) cria um novo snapshot e atualiza a FK da share; o snapshot anterior deixa de ser referenciado (definir se pode ser apagado depois ou mantido).
  - **Paid:** cada novo link cria sua própria share e seu próprio snapshot; expirados e revogados ficam no histórico com o snapshot daquele momento.
- **Imutabilidade:** sem método de update, interceptor de `SaveChanges` (+ trigger opcional no banco).
- **Soft revoke:** `RevokedAtUtc` preenchido sem apagar a linha (Free reaproveita o registro ao gerar novo link; log de auditoria opcional).
- **Backfill:** criar snapshots para as shares ativas existentes.
- **Exclusão de conta (LGPD):** cascata `OnDelete(Cascade)` de `UserKink` cobre os snapshots.

---

## 3. Escopo Frontend (`PLANO_IMPLEMENTACAO_FRONTEND.md` §5)

- Aviso na criação: *"Este link é uma **foto do momento**. Alterações futuras no checklist não aparecem nele. Para compartilhar a versão nova, gere um novo link."* + data da captura.
- **Free:** cartão único com aviso de foto do momento e revogação.
- **Paid:** lista de links (rótulo, criado em, expira em, data da captura, último acesso `LastAccessedAtUtc`, estado) e botão **Revogar** com confirmação (revogar não apaga do histórico).

---

## 4. Migration (só adiciona) — `AddChecklistSnapshots`

- Tabela nova `UserKinkChecklistSnapshots` + FK nullable `UserKinkChecklistSnapshotId` em `UserKinkChecklistShares`.

---

## 5. Testes e Critérios de Pronto

- **Backend:** editar o checklist não altera o snapshot; update de snapshot é rejeitado; Free troca o snapshot da mesma share; Paid cria um snapshot por link; link legado continua abrindo.
- **Frontend:** revogar chama a API e atualiza a lista; Free mantém cartão único; Paid lista expirados e revogados.

---

## 6. Checklist de Progresso

| ID | Feito | Item | Ref. | Status | Obs. |
|---|---|---|---|---|---|
| O6-01 | [ ] | Migration `AddChecklistSnapshots` (tabela e FK nullable em `UserKinkChecklistShares`) | BE Onda 6 | ⬜ | |
| O6-02 | [ ] | `GenerateShareTokenAsync` cria o snapshot; leitura pública usa o snapshot (links legados usam o checklist ao vivo). Free: gerar novo link cria snapshot novo e a mesma share passa a apontar para ele; Paid: cada link tem seu snapshot | BE Onda 6 | ⬜ | |
| O6-03 | [ ] | Backfill de snapshots das shares ativas | BE Onda 6 | ⬜ | |
| O6-04 | [ ] | Imutabilidade: sem update, interceptor de `SaveChanges`, trigger opcional | BE Onda 6 | ⬜ | |
| O6-05 | [ ] | Soft revoke com `RevokedAtUtc` (sem apagar a linha); Free reaproveita o registro ao gerar novo link; log de auditoria opcional | BE Onda 6 | ⬜ | |
| O6-06 | [ ] | FE: Free cartão único e Paid lista/histórico, com aviso de "foto do momento" e revogação | FE §5 | ⬜ | |
| O6-07 | [ ] | Testes: editar o checklist não altera o snapshot; update é rejeitado | BE Onda 6 | ⬜ | |
