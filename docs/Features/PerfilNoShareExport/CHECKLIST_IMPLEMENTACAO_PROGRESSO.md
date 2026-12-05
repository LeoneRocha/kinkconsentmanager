# Checklist de Implementação e Progresso — Perfil no Share e nos Exports

**Projeto:** KinkConsentManager  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status Geral:** ⬜ Pendente (0%)  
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
    B0["PX-B0 Contratos"]
    B1["PX-B1 Migration"]
    B2["PX-B2 Domínio"]
    B3["PX-B3 Tests"]
    B0 --> B1 --> B2 --> B3
  end
  subgraph FE ["Frontend"]
    F0["PX-F0 Models/i18n"]
    F1["PX-F1 API"]
    F2["PX-F2 Share UI"]
    F3["PX-F3 Exports"]
    F4["PX-F4 QA"]
    F0 --> F1 --> F2 --> F3 --> F4
  end
  B3 -.->|"HTTP estável"| F1
  B3 --> INT["INT Smoke + DoD"]
  F4 --> INT
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **PX-B0 — Contratos** | Snapshot model, DTOs, MessageKeys/resx | 5 | 0 | ⬜ Pendente |
| **PX-B1 — Persistência** | Colunas share + Fluent jsonb + migration | 3 | 0 | ⬜ Pendente |
| **PX-B2 — Domínio** | Snapshot generate/regenerate; GET público; cache | 4 | 0 | ⬜ Pendente |
| **PX-B3 — Testes BE** | Unit + integration | 3 | 0 | ⬜ Pendente |
| **PX-F0 — Models & i18n** | TS + dicionários export/shared | 3 | 0 | ⬜ Pendente |
| **PX-F1 — API FE** | includeProfile + profile no public DTO | 2 | 0 | ⬜ Pendente |
| **PX-F2 — Share UI** | Toggle painel + seção shared page | 4 | 0 | ⬜ Pendente |
| **PX-F3 — Exports** | Toggle autenticado + PDF/PNG/XLSX/CSV/Print | 5 | 0 | ⬜ Pendente |
| **PX-F4 — QA FE** | Specs, check:i18n, tsc, build | 4 | 0 | ⬜ Pendente |
| **INT — Integração Final** | Smoke E2E CA-01..CA-08; arquivar Feito/ | 3 | 0 | ⬜ Pendente |

**Total:** 0 / 36 · **0%**

---

## 3. Checklist detalhado

### PX-B0 — Contratos

- [ ] `SharedProfileSnapshot` (DisplayName + Metadata público + `CapturedAtUtc`)
- [ ] `SharedProfilePublicDto`
- [ ] Estender `GenerateChecklistShareRequestDto` / `ChecklistShareDto` / `SharedChecklistPublicDto`
- [ ] MessageKeys (`Profile.RequiredForShareInclude`, `Checklist.ShareProfileIncluded` / `Excluded`) + resx
- [ ] Mapper profile → snapshot/DTO **sem** AccountKind/PlanTier/Login

**DoD PX-B0:** build Core OK; contratos alinhados ao levantamento §5/§9.

### PX-B1 — Persistência

- [ ] `IncludeProfile` + `ProfileSnapshot` em `UserKinkChecklistShare` + Fluent jsonb conversion
- [ ] Migration Up/Down + default false / snapshot null
- [ ] Backfill shares existentes sem perfil

**DoD PX-B1:** migration aplica; round-trip snapshot tipado.

### PX-B2 — Domínio

- [ ] Generate/regenerate: include false limpa; include true exige profile ou 422
- [ ] Re-snapshot em regenerate com include true
- [ ] GET público mapeia `profile` ou null
- [ ] Invalidação de cache L2 do share

**DoD PX-B2:** RN-PX-01..05 e RN-PX-10 cobertos no service.

### PX-B3 — Testes BE

- [ ] Unit service (include / 422 / snapshot / Zero-PII)
- [ ] Integration: share com/sem profile + imutabilidade até regenerate
- [ ] Suite filtro share+profile verde

**DoD PX-B3:** CA-01..CA-04 e CA-08 via API.

### PX-F0 — Models & i18n

- [ ] Types TS (`SharedProfilePublicDto`, flags nos DTOs de share)
- [ ] i18n export + shared (todas as culturas)
- [ ] Reuso labels `profile.*` / `participantRoles`

**DoD PX-F0:** `check:i18n` OK após chaves novas.

### PX-F1 — API FE

- [ ] `includeProfile` no generate/share API
- [ ] Specs unwrap `profile` null vs objeto

**DoD PX-F1:** specs API verdes.

### PX-F2 — Share UI & shared page

- [ ] Toggle no `export-share-panel` (disabled sem profile + CTA)
- [ ] Envio da flag no generate/regenerate
- [ ] Seção interesses após grid na shared page
- [ ] Specs painel + shared section

**DoD PX-F2:** CA-01/CA-02 na UI shared.

### PX-F3 — Exports

- [ ] Toggle local na export autenticada
- [ ] Abort + feedback se toggle on e sem profile
- [ ] PDF / PNG: perfil após checklist
- [ ] XLSX (aba) / CSV (bloco) / Print
- [ ] Shared page exports usam `dto.profile`

**DoD PX-F3:** CA-05..CA-07.

### PX-F4 — QA Frontend

- [ ] Specs export com/sem profile (ordem)
- [ ] `npm run check:i18n`
- [ ] `npx tsc --noEmit`
- [ ] `npm run build:prod`

**DoD PX-F4:** pipeline FE verde.

### INT — Integração Final

- [ ] Smoke: profile → checklist complete → share include → shared UI → exports
- [ ] Smoke: editar profile sem regenerate → link antigo inalterado; regenerate → snapshot novo
- [ ] Atualizar status 100% e mover para `Feito/` quando produto autorizar

**DoD INT:** CA-01..CA-08 cobertos; documentação atualizada.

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
| 2026-12-05 | Levantamento v1.0 criado (opt-in share/export, snapshot, ordem checklist → perfil). |
| 2026-12-05 | Planos BE/FE + checklist de progresso gerados; implementação ainda não iniciada. |
