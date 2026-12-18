# Checklist de Implementação e Progresso — Proteção no Compartilhamento do Checklist

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Documento:** Orquestração por Ondas, Rastreamento de Tarefas, Testes e Critérios de Pronto (DoD)  
**Versão:** 0.1 (inicial)  
**Data:** 18/12/2026  
**Status Geral:** ⬜ Não iniciado (0%) — somente documentação; **nenhum código implementado**  
**Documentos Relacionados:**  
- [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
- [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
- [PLANO_IMPLEMENTACAO_FRONTEND.md](./PLANO_IMPLEMENTACAO_FRONTEND.md)

---

## 0. Padrões assumidos (decisões D1–D12 ainda não respondidas)

**Confirmar com o usuário antes de iniciar a implementação.** Todos os itens abaixo estão marcados como [Padrão assumido — revisável antes da implementação].

| Decisão | Padrão assumido | Confirmado? |
|---|---|:--:|
| **D1** Links antigos | `AllowPartnerExport = true` (retrocompatível) | ⬜ |
| **D2** Padrão em links novos | Permitido (`true`); dono escolhe na ativação | ⬜ |
| **D3** Escopo | Só a visão do parceiro (`/checklist/shared/:token`); nunca o checklist do dono | ⬜ |
| **D4 / D5** Impressão, seleção e botão Imprimir | Com `false`: esconder/bloquear PNG, PDF, CSV, Excel e Imprimir + `@media print` ocultando, interceptar `Ctrl+P`/`Cmd+P`, `user-select: none`, bloquear menu de contexto/cópia | ⬜ |
| **D6** Alterar depois de ativar | `POST /api/v1/checklists/current/share` com `regenerate: false` (mesmo mecanismo de `IncludeProfile`); não usar o `PATCH` (pago) | ⬜ |
| **D7** Planos | Todos os planos | ⬜ |
| **D8** Aviso ao parceiro | Aviso discreto quando bloqueado | ⬜ |
| **D9** Marca d'água | Fora desta entrega | ⬜ |
| **D10** Captura de tela no celular | Fase futura / roadmap | ⬜ |
| **D11** Criptografia ponta a ponta | Fase futura / roadmap | ⬜ |
| **D12** Idiomas | `pt-BR`, `en-US`, `es-ES` | ⬜ |

---

## 1. Visão das Ondas

```mermaid
flowchart LR
  W0["PCE-W0 Levantamento e Planos"]
  subgraph BE ["Backend"]
    B0["PCE-B0 Contratos"]
    B1["PCE-B1 Persistência"]
    B2["PCE-B2 Domínio"]
    B3["PCE-B3 Testes BE"]
    B0 --> B1 --> B2 --> B3
  end
  subgraph FE ["Frontend"]
    F0["PCE-F0 Models/i18n"]
    F1["PCE-F1 API FE"]
    F2["PCE-F2 Opção do dono"]
    F3["PCE-F3 Página compartilhada"]
    F4["PCE-F4 QA"]
    F0 --> F1 --> F2 --> F3 --> F4
  end
  W0 --> B0
  W0 --> F0
  B3 -.->|"contrato HTTP estável"| F1
  B3 --> INT["INT Integração + DoD"]
  F4 --> INT
```

---

## 2. Painel de Progresso por Trilha

| Trilha | Escopo | Tarefas | Concluídas | Status Geral |
| :--- | :--- | :---: | :---: | :---: |
| **PCE-W0 — Documentação** | Levantamento, planos BE/FE, este checklist | 4 | 4 | ✅ Concluído |
| **PCE-B0 — Contratos** | Entidade, DTOs, MessageKeys, `.resx` | 5 | 0 | ⬜ |
| **PCE-B1 — Persistência** | Configuração EF + migration | 3 | 0 | ⬜ |
| **PCE-B2 — Domínio** | Generate/toggle/regenerate, GET público, cache | 6 | 0 | ⬜ |
| **PCE-B3 — Testes BE** | Unitários e integração | 4 | 0 | ⬜ |
| **PCE-F0 — Models & i18n** | Models TS e chaves nos 3 idiomas | 3 | 0 | ⬜ |
| **PCE-F1 — API FE** | Serviços de share e estado | 3 | 0 | ⬜ |
| **PCE-F2 — Opção do dono** | Painel de compartilhamento | 4 | 0 | ⬜ |
| **PCE-F3 — Página compartilhada** | Ocultar/bloquear exportação, impressão e seleção | 6 | 0 | ⬜ |
| **PCE-F4 — QA Frontend** | Testes, i18n, mobile | 4 | 0 | ⬜ |
| **INT — Integração Final** | Smoke ponta a ponta e DoD | 4 | 0 | ⬜ |

---

## 3. Checklist detalhado

### PCE-W0 — Documentação

- [x] `PCE-01` Levantamento funcional e técnico (`LEVANTAMENTO_FUNCIONAL_TECNICO.md`)
- [x] `PCE-02` Plano de implementação backend
- [x] `PCE-03` Plano de implementação frontend
- [x] `PCE-04` Checklist de progresso (este arquivo)

### PCE-B0 — Contratos

- [ ] `PCE-05` `UserKinkChecklistShare.AllowPartnerExport` (padrão `true`)
- [ ] `PCE-06` `GenerateChecklistShareRequestDto.AllowPartnerExport` (`bool?`, no fim)
- [ ] `PCE-07` `ChecklistShareDto.AllowPartnerExport` e `SharedChecklistPublicDto.AllowPartnerExport`
- [ ] `PCE-08` `ChecklistMessageKeys`: `Checklist.SharePartnerExportAllowed` / `Checklist.SharePartnerExportBlocked` (*proposta*)
- [ ] `PCE-09` `ChecklistMessages.resx` (en-US), `ChecklistMessages.pt-BR.resx`, `ChecklistMessages.es-ES.resx`

### PCE-B1 — Persistência

- [ ] `PCE-10` `UserKinkChecklistShareConfiguration`: `HasDefaultValue(true)`
- [ ] `PCE-11` Migration `AddShareAllowPartnerExport` (PostgreSQL, `defaultValue: true`) + snapshot
- [ ] `PCE-12` Conferir que links existentes ficam `true` após a migration

### PCE-B2 — Domínio

- [ ] `PCE-13` Criação de link: aplicar valor enviado ou `true`
- [ ] `PCE-14` Link ativo sem regenerar: alternar valor sem trocar token (como `UpdateExistingShareIncludeProfileAsync`)
- [ ] `PCE-15` Regenerar: manter valor anterior se ausente; aplicar se enviado
- [ ] `PCE-16` `GetSharedByTokenAsync`: devolver `AllowPartnerExport`
- [ ] `PCE-17` Cache: `SharedChecklistCacheEntry` + `SharedChecklistCacheService` (gravar/ler) e invalidação ao alterar
- [ ] `PCE-18` `MapShareDto` e DTO do checklist atual devolvem o valor ao dono

### PCE-B3 — Testes BE

- [ ] `PCE-19` Casos BE-T01 a BE-T06 e BE-T09 a BE-T10 (serviço)
- [ ] `PCE-20` Casos BE-T07 e BE-T08 (cache)
- [ ] `PCE-21` Integração da API (criar, alternar, ler público) e BE-T11 (migration)
- [ ] `PCE-22` `dotnet test` verde em `KinkConsentManager.Core.Tests` e `KinkConsentManager.API.Tests`; BE-T12 (`.resx`)

### PCE-F0 — Models & i18n

- [ ] `PCE-23` `cloud-checklist.model.ts`: `allowPartnerExport` nos contratos
- [ ] `PCE-24` `pages/export/{pt-BR,en-US,es-ES}.json`: textos da opção do dono
- [ ] `PCE-25` `pages/checklist/shared/{pt-BR,en-US,es-ES}.json`: avisos ao parceiro

### PCE-F1 — API FE

- [ ] `PCE-26` `checklist-cloud-api.service.ts`: enviar `allowPartnerExport`
- [ ] `PCE-27` `checklist-cloud-autosave.service.ts`: estado do valor do link
- [ ] `PCE-28` `checklist-autosave.service.ts`: expor estado e repassar opção

### PCE-F2 — Opção do dono

- [ ] `PCE-29` `export-share-panel`: checkbox no bloco de criação (marcado por padrão)
- [ ] `PCE-30` `export-share-panel`: checkbox + salvar alteração no link ativo
- [ ] `PCE-31` `export-page`: repassar em gerar, regenerar e salvar alteração
- [ ] `PCE-32` Badge do estado atual do link

### PCE-F3 — Página compartilhada

- [ ] `PCE-33` `partnerExportBlocked` a partir de `SharedChecklistPublicDto.allowPartnerExport`
- [ ] `PCE-34` Esconder etapa de exportação e `app-export-actions-toolbar` quando bloqueado
- [ ] `PCE-35` Guardas em `onExportPng`, `onExportPdf`, `onPrint`, `onExportCsv`, `onExportXlsx`
- [ ] `PCE-36` `@media print` de bloqueio + interceptação de `Ctrl+P`/`Cmd+P`
- [ ] `PCE-37` `user-select: none` + diretiva de proteção (menu de contexto/cópia/seleção) na área de dados
- [ ] `PCE-38` Aviso discreto ao parceiro

### PCE-F4 — QA Frontend

- [ ] `PCE-39` Testes FE-T01 a FE-T12
- [ ] `PCE-40` `npm run check:i18n`, `npm run test:ci`, `npm run build:prod`
- [ ] `PCE-41` Manual desktop (Chrome/Edge/Firefox) nos 3 idiomas
- [ ] `PCE-42` Manual mobile Android Chrome e iPhone Safari

### INT — Integração Final

- [ ] `PCE-43` Smoke: dono bloqueia → parceiro abre link → sem exportação/impressão, seleção bloqueada
- [ ] `PCE-44` Smoke: dono libera sem regenerar → parceiro volta a ver exportação (cache invalidado)
- [ ] `PCE-45` Smoke: link antigo continua permitindo exportação
- [ ] `PCE-46` Dono em `/checklist/export` sem regressão; DoD atendido

---

## 4. Legenda

- ⬜ Não iniciado · [/] Em andamento · ✅ Concluído · ⛔ Bloqueado

---

## 5. Notas de acompanhamento

- 18/12/2026 — Documentação inicial e planos criados. Nenhuma alteração de código. Aguardando confirmação dos padrões assumidos (D1–D12).

---

## 6. Fase futura / roadmap (fora da implementação imediata)

| Item | Situação |
|---|---|
| **Requisito 3 — bloqueio de captura de tela no celular** | Não implementável na web/PWA; só app nativo/wrapper com `FLAG_SECURE` (Android); iOS apenas detecção. Sem tarefas nesta entrega |
| **Requisito 4 — criptografia ponta a ponta** | Futuro; depende de escolher o modelo de ameaça (levantamento, seção 6.3). Sem tarefas nesta entrega |
| **Marca d'água (D9)** | Ideia futura de mitigação |
