# Plano de Implementação Frontend — Perfil no Share e nos Exports

**Projeto:** KinkConsentManager  
**Documento:** Plano técnico Frontend — ondas PX-F0–PX-F4, arquivos-alvo e testes  
**Versão:** 1.0  
**Data:** 5 de Dezembro de 2026  
**Status:** PX-F0..PX-F4 implementados e verificados (`check:i18n`, `tsc`, `test:ci`, `build:prod`)  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Backend Vinculado:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)  
**Índice:** [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md)

---

## 1. Diretrizes

1. **Espelhar contrato HTTP do levantamento §9** — `includeProfile` no generate; `profile` opcional no DTO público.
2. **Opt-in na UI** — toggles off por padrão; visitante da shared page **não** controla include.
3. **Ordem checklist → perfil** — preview shared e todos os exports (PDF, PNG, XLSX, CSV, Print).
4. **Reusar i18n de perfil** — `profile.*` para labels de enums/kinds; novas chaves só para copy de share/export.
5. **Governança git** — não commit/push autônomo.

---

## 2. Ondas Frontend

```mermaid
flowchart TD
  F0["PX-F0: Models + i18n"]
  F1["PX-F1: API FE"]
  F2["PX-F2: Share panel + shared section"]
  F3["PX-F3: Exports autenticado + público"]
  F4["PX-F4: QA"]

  F0 --> F1 --> F2 --> F3 --> F4
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **PX-F0** | `SharedProfilePublicDto` TS; i18n export/shared | PX-B0 |
| **PX-F1** | API: `includeProfile` no generate; parse `profile` no GET público | PX-F0 + PX-B3 |
| **PX-F2** | Toggle `export-share-panel` + seção na `shared-checklist-page` | PX-F1 |
| **PX-F3** | Toggle export autenticado + PDF/PNG/XLSX/CSV/Print com bloco perfil | PX-F2 |
| **PX-F4** | Specs, check:i18n, tsc, build:prod, smoke | PX-F3 + PX-B3 |

---

## 3. Arquivos-alvo

| Área | Caminho sugerido |
| :--- | :--- |
| Models | `core/models/user-profile.model.ts` (+ `SharedProfilePublicDto`) e/ou `cloud-checklist.model.ts` (`includeProfile`, `profile?`) |
| API cloud | `checklist-cloud-api.service.ts` — `generateShareToken` / metadata com `includeProfile` |
| API shared | `shared-checklist-api.service.ts` — tipar `profile` no unwrap |
| Profile API | Reutilizar `profile-api.service.ts` (existência do profile + export autenticado) |
| Share panel | `features/export/components/export-share-panel/*` |
| Shared page | `features/checklist/pages/shared-checklist-page/*` |
| Preview perfil | Novo componente shared (ex.: `shared/components/profile-interests-preview/` ou sob export) |
| Export page | `features/export/pages/export-page/*` — toggle local |
| Export services | `pdf-export.service`, CSV/XLSX/PNG/print — aceitar profile opcional **após** checklist |
| i18n | `pages/export/*`, `pages/checklist/shared/*` (+ reuso `pages/profile`) |
| Specs | share panel, shared page section, export services com profile |

---

## 4. Detalhamento por onda

### PX-F0 — Models & i18n

- `SharedProfilePublicDto` espelhando levantamento §5.
- Estender `GenerateChecklistShareRequest` / `ChecklistShareDto` / `SharedChecklistPublicDto`.
- Chaves UI (todas as culturas), exemplos:
  - `exportIncludeProfile`, `exportIncludeProfileHint`, `exportIncludeProfileDisabledNoProfile`
  - `sharedProfileSectionTitle`, `sharedProfileCapturedAt`
  - `exportProfileSheetName` (XLSX), `exportProfileCsvHeader` (CSV)
- Reusar `profile.painTolerance.*`, `experienceLevels.*`, `relationshipTypes.*`, `locations.*`, `interestCategories.*` e `participantRoles`.

### PX-F1 — API FE

- `generateShareToken(regenerate, { includeProfile, expires... })` envia flag.
- Reflect `includeProfile` ao ler share do checklist current.
- `getSharedChecklist(token)` tipa e propaga `data.profile`.
- Specs Jest: body com/sem flag; unwrap com `profile` null vs objeto.

### PX-F2 — Share UI + shared page

- **Painel share:**
  - Toggle off por default.
  - Ao montar: `getProfile()` → se null, toggle disabled + CTA `/profile`.
  - Ao gerar/regenerar: enviar `includeProfile`.
  - Exibir estado atual do link (`includeProfile` do DTO).
- **Shared page:**
  - Se `profile`: após `<app-full-grid-preview>`, renderizar preview de interesses (heading + campos).
  - Sem `profile`: layout atual inalterado.
  - Visitante **sem** toggle.
- Specs: toggle disabled sem profile; seção visível só com `profile`.

### PX-F3 — Exports

- **Export autenticado (`/checklist/export`):**
  - Toggle local “Incluir interesses do perfil” (não persiste no servidor nesta onda).
  - Se on e profile 404 → feedback + **abort** do export (levantamento §10.3).
  - Se on e profile ok → passar profile aos serviços **depois** do checklist.
- **Shared page exports:** passar `dto.profile` (ou null) para a mesma pipeline.
- Formatos (RN-PX-06):
  - **PDF:** seção/página após checklist.
  - **PNG:** composição checklist → perfil.
  - **XLSX:** nova aba após as do checklist (nome i18n).
  - **CSV:** bloco após linhas do checklist.
  - **Print:** mesma ordem da preview.
- Specs: mocks garantem ordem e ausência de perfil quando flag off / `profile` null.

### PX-F4 — QA

- Specs painel + shared + export.
- `npm run check:i18n`, `npx tsc --noEmit`, `npm run build:prod`.
- Smoke: profile save → checklist complete → share com include → abrir link → ver seção → export PDF/CSV; editar profile sem regenerate → link antigo inalterado; export autenticado toggle on/off.

---

## 5. Testes mínimos

| Camada | Caso |
| :--- | :--- |
| API FE | `includeProfile` no body; unwrap `profile` |
| Share panel | disabled sem profile; envia true/false |
| Shared page | render seção só com `profile` |
| Export | com profile → bloco após checklist; sem → só checklist |
| i18n | `check:i18n` |

---

## 6. Riscos e mitigações (Frontend)

| Risco | Mitigação |
| :--- | :--- |
| Duplicar labels de kinds | Sempre `translateProfile` / `schemaTranslate: 'profile'` |
| Export quebrar layouts longos | Seção perfil compacta; PDF page-break controlado |
| Toggle autenticado vs share confundir usuário | Copy distinta: share = “no link”; export = “neste arquivo” |
| Contrato HTTP mudar | PX-F1 só após PX-B3 |

---

## 7. Sequência sugerida

1. PX-F0 após PX-B0 (pode paralelizar com PX-B1–B2).
2. PX-F1 após PX-B3.
3. PX-F2 → PX-F3 → PX-F4 + smoke → marcar checklist.

---

## 8. Fora de escopo deste plano

- Persistência server-side da preferência de toggle do export autenticado.
- Edição de perfil na shared page.
- Share isolado de perfil.
- Implementação backend (ver [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)).
