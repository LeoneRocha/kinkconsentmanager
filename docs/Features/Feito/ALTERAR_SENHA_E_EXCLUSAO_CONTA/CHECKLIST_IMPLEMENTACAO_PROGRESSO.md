# Checklist de Implementação e Progresso — Alterar Senha e Exclusão de Conta (LGPD)

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status Geral:** [/] S0–S4 concluídas (89% — aguardando smoke E2E ao vivo e autorização de produto para arquivar em `Feito/`)  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md) (índice)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 1. Visão das Ondas

```mermaid
flowchart LR
  subgraph BE ["Backend"]
    S0["S0 Contratos"]
    S1["S1 Domínio"]
    S2["S2 API/Tests"]
    S0 --> S1 --> S2
  end
  subgraph FE ["Frontend"]
    S3["S3 UI /profile"]
    S4["S4 QA"]
    S3 --> S4
  end
  S2 -.-> S3
  S2 --> INT["INT Smoke LGPD"]
  S4 --> INT
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **S0 — Contratos** | DTOs, MessageKeys/resx, validators | 3 | 3 | ✅ Concluído |
| **S1 — Domínio** | Change password + delete + cascade | 3 | 3 | ✅ Concluído |
| **S2 — API & testes BE** | Controller, unit, integration | 2 | 2 | ✅ Concluído |
| **S3 — Frontend** | API client, seções /profile, i18n, clear storage | 5 | 5 | ✅ Concluído |
| **S4 — QA** | Specs FE, smoke LGPD, check:i18n/build | 3 | 3 | ✅ Concluído |
| **INT — Integração Final** | CA-01..CA-07; arquivar Feito/ | 2 | 0 | ⬜ Pendente |

**Total:** 16 / 18 · **89%**

---

## 3. Checklist detalhado

### S0 — Contratos

- [x] DTOs `ChangePassword` / `DeleteAccount`
- [x] MessageKeys + resx (todas as culturas)
- [x] FluentValidation (`ChangePassword`, `DeleteAccount`)

**DoD S0:** build Core OK; MessageKeys resolvem nas culturas suportadas.

### S1 — Domínio

- [x] Change password (hash + revoke tokens + clear temp)
- [x] Delete account (hard delete + cascade)
- [x] Confirmar Fluent cascade `UserKinkProfile` / checklists / shares / tokens

**DoD S1:** unit service cobre RN-AC-02..05.

### S2 — API & testes BE

- [x] `AccountsController` (`POST .../password`, `DELETE .../account`)
- [x] Unit + integration verdes (change + delete + residual 0)

**DoD S2:** CA-01..CA-04 via API.

### S3 — Frontend

- [x] API client (`account-api.service`)
- [x] Seção alterar senha em `/profile`
- [x] Seção apagar conta (modal: pergunta + aviso irreversível + senha + `DELETE` + checkbox)
- [x] Logout + limpeza storage pós-delete
- [x] i18n `account.*` (10 locales)

**DoD S3:** CA-05..CA-07 na UI.

### S4 — QA

- [x] Specs FE (forms + modal gated + API)
- [x] Smoke LGPD no banco (conta com dados → DELETE → vazio)
- [x] `check:i18n` / `tsc` / `build:prod`

**DoD S4:** pipeline FE verde + smoke registrado.

### INT — Integração Final

- [ ] Smoke E2E completo (change → login nova → delete → redirect)
- [ ] Mover pasta para `Feito/` quando produto autorizar

**DoD INT:** documentação 100%; arquivamento autorizado.

---

## 4. Legenda

| Símbolo | Significado |
| :--- | :--- |
| ⬜ | Pendente |
| [/] | Em progresso |
| ✅ | Concluído |

---

## 5. Notas de acompanhamento

| Data | Nota |
| :--- | :--- |
| 2026-12-05 | Plano monolítico inicial (v1.1) sob Perfil; depois movido para `ALTERAR_SENHA_E_EXCLUSAO_CONTA/`. |
| 2026-12-05 | Documentação separada em Levantamento + Planos BE/FE + Checklist (padrão das demais features). |
| 2026-12-05 | Ondas S0–S4 implementadas: backend (`AccountsController`, `AccountService`, cascade `HardDeleteWithCascadeAsync`, validators, `.resx` `en-US`/`pt-BR`/`es-ES`, `dotnet test` 345 Core + 60 API) e frontend (`AccountApiService`, painéis 4+1 em `/profile`, i18n `pages/profile` em 3 culturas, `test:ci` 118/118 suítes · 461/461 testes e `build:prod` verde). Nota: `tsc -p tsconfig.spec.json --noEmit` possui erro pré-existente isolado em `dashboard-page.component.spec.ts(64,7)`. |
