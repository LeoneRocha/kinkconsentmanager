# Plano de Implementação Frontend — Proteção no Compartilhamento do Checklist (Exportação, Impressão e Seleção)

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Documento:** Plano técnico Frontend — ondas PCE-F0 a PCE-F4, arquivos-alvo e testes  
**Versão:** 0.1 (inicial)  
**Data:** 18/12/2026  
**Status:** Planejado — **nada implementado**; este documento é somente documentação  
**Documento Funcional Vinculado:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md)  
**Plano Backend Vinculado:** [PLANO_IMPLEMENTACAO_BACKEND.md](./PLANO_IMPLEMENTACAO_BACKEND.md)  
**Checklist:** [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

---

## 0. Padrões assumidos (decisões D1–D12 ainda não respondidas)

As decisões em aberto D1–D12 do levantamento ainda não foram respondidas pelo usuário. **Todos os padrões abaixo podem ser revistos antes da implementação.**

| Decisão | Padrão assumido | Marca |
|---|---|---|
| **D1** Links antigos | Exibidos como permitidos (`allowPartnerExport` ausente ou `true` = comportamento atual) | [Padrão assumido — revisável antes da implementação] |
| **D2** Padrão em links novos | Opção "Permitir que o parceiro exporte" marcada por padrão | [Padrão assumido — revisável antes da implementação] |
| **D3** Escopo | Restrição só na página pública `/checklist/shared/:token`; a página do dono `/checklist/export` continua exportando e imprimindo normalmente | [Padrão assumido — revisável antes da implementação] |
| **D4 / D5** Impressão, seleção e botão Imprimir | Quando `allowPartnerExport === false`: esconder e bloquear **PNG, PDF, CSV, Excel e Imprimir**, e ativar na área de dados `@media print` ocultando o conteúdo, interceptação de `Ctrl+P`/`Cmd+P` e bloqueio de seleção/menu de contexto/cópia | [Padrão assumido — revisável antes da implementação] |
| **D6** Alterar depois de ativar | Pelo `POST /api/v1/checklists/current/share` com `regenerate: false`, igual ao que já é feito para `includeProfile` (não pelo `PATCH`, que é pago) | [Padrão assumido — revisável antes da implementação] |
| **D7** Planos | Opção disponível para todos os planos | [Padrão assumido — revisável antes da implementação] |
| **D8** Aviso ao parceiro | Aviso discreto na página compartilhada quando bloqueado | [Padrão assumido — revisável antes da implementação] |
| **D9** Marca d'água | Fora desta entrega | [Padrão assumido — revisável antes da implementação] |
| **D10** Captura de tela no celular | Fase futura / roadmap (seção 9) | [Padrão assumido — revisável antes da implementação] |
| **D11** Criptografia ponta a ponta | Fase futura / roadmap (seção 9) | [Padrão assumido — revisável antes da implementação] |
| **D12** Idiomas | Somente `pt-BR`, `en-US` e `es-ES` | [Padrão assumido — revisável antes da implementação] |

---

## 1. Diretrizes

1. **Espelhar o contrato do backend** — `allowPartnerExport` em `GenerateChecklistShareRequest`, `ChecklistShareDto`, `CloudChecklistDto` e `SharedChecklistPublicDto`.
2. **Defesa em camadas na UI** — esconder os controles **e** colocar guarda no início de cada método de exportação/impressão.
3. **Não quebrar compatibilidade** — se a API antiga não devolver `allowPartnerExport`, tratar como `true`.
4. **Não afetar o dono** — nenhuma mudança de comportamento em `/checklist/export`, exceto a nova opção no painel de compartilhamento.
5. **Acessibilidade** — bloqueio de seleção só na área de dados e só quando a proteção estiver ativa; manter leitura por leitor de tela.
6. **Honestidade** — textos não prometem "impossível copiar"; é dissuasão.
7. **Governança git** — não fazer commit/push autônomo.

---

## 2. Ondas Frontend

```mermaid
flowchart TD
  F0["PCE-F0: Models + i18n"]
  F1["PCE-F1: API FE + estado do link"]
  F2["PCE-F2: Opção do dono no painel de compartilhamento"]
  F3["PCE-F3: Página compartilhada (ocultar/bloquear exportação, impressão e seleção)"]
  F4["PCE-F4: QA"]
  F0 --> F1 --> F2 --> F3 --> F4
```

| Onda | Trabalho | Dependência |
| :--- | :--- | :--- |
| **PCE-F0** | Models e chaves i18n nos 3 idiomas | Contrato backend PCE-B0 |
| **PCE-F1** | Envio/leitura de `allowPartnerExport` nos serviços | PCE-B3 |
| **PCE-F2** | Checkbox do dono (criar link e link ativo) | F1 |
| **PCE-F3** | Ocultar/bloquear exportação e impressão; proteção de impressão e seleção; aviso | F1 |
| **PCE-F4** | QA desktop + mobile Android/iPhone, 3 idiomas | F2, F3 |

---

## 3. Arquivos-alvo

### 3.1. Arquivos existentes a alterar

| Arquivo | Alteração |
| :--- | :--- |
| `frontend/src/app/core/models/cloud-checklist.model.ts` | `GenerateChecklistShareRequest.allowPartnerExport?: boolean`; `ChecklistShareDto.allowPartnerExport?: boolean`; `CloudChecklistDto.shareAllowPartnerExport?: boolean` (espelha `shareIncludeProfile`; no backend, `UserKinkChecklistDto.ShareAllowPartnerExport`); `SharedChecklistPublicDto.allowPartnerExport?: boolean` |
| `frontend/src/app/core/services/checklist-cloud-api.service.ts` | `generateShareToken(...)` envia `allowPartnerExport` no corpo do `POST .../share` |
| `frontend/src/app/core/services/checklist-cloud-autosave.service.ts` | Novo signal de estado (ex.: `shareAllowPartnerExportSignal`, *proposta*), preenchido a partir do checklist remoto e da resposta do share, zerado ao revogar — mesmo padrão de `shareIncludeProfileSignal` |
| `frontend/src/app/core/services/checklist-autosave.service.ts` | Expor o novo estado e repassar a opção em `generateShareToken(...)` (hoje aceita `'expiresPreset' \| 'expiresAtUtc' \| 'includeProfile'`) |
| `frontend/src/app/features/export/components/export-share-panel/export-share-panel.component.ts` | `ShareGeneratePayload` + `allowPartnerExport`; inputs/outputs da nova opção; rascunho e botão de salvar alteração no link ativo |
| `frontend/src/app/features/export/components/export-share-panel/export-share-panel.component.html` | Checkbox da nova opção nos blocos de criação e de link ativo (ao lado de `share-include-profile-toggle`) |
| `frontend/src/app/features/export/components/export-share-panel/export-share-panel.component.scss` | Estilo, se necessário, reaproveitando `export-share__toggle-row` |
| `frontend/src/app/features/export/pages/export-page/export-page.component.ts` | Repassar a opção em `onGenerateShare`, `onRegenerateShare` e no salvamento da alteração do link ativo (como `onUpdateShareIncludeProfile`) |
| `frontend/src/app/features/export/pages/export-page/export-page.component.html` | Bindings da nova opção em `<app-export-share-panel>` |
| `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.ts` | `computed` `partnerExportBlocked`; guardas em `onExportPng`, `onExportPdf`, `onPrint`, `onExportCsv`, `onExportXlsx`; interceptação de atalho de impressão quando bloqueado |
| `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.html` | `@if (!partnerExportBlocked())` na etapa de exportação (`data-testid="shared-export-step-toggle"`) e no `<app-export-actions-toolbar>`; aviso discreto; classe de proteção na área de dados |
| `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.scss` | Classe de proteção: `user-select: none` e `@media print` que esconde a área de dados e o `__offscreen-host`/`__capture-surface` e mostra o aviso de impressão bloqueada |
| `frontend/src/app/shared/directives/index.ts` | Exportar a nova diretiva, se ela for criada |
| `frontend/src/assets/i18n/pages/export/{pt-BR,en-US,es-ES}.json` | Textos da opção do dono |
| `frontend/src/assets/i18n/pages/checklist/shared/{pt-BR,en-US,es-ES}.json` | Aviso ao parceiro e aviso de impressão bloqueada (chaves dentro de `"ui"`) |

### 3.2. Arquivos novos (proposta)

| Arquivo | Conteúdo |
| :--- | :--- |
| `frontend/src/app/shared/directives/content-protection.directive.ts` (*proposta*) | Diretiva standalone com `input` booleano; quando ativa, registra `contextmenu`, `copy`, `cut` e `selectstart` no elemento e chama `preventDefault()`; remove os listeners ao desativar/destruir |
| `frontend/src/app/shared/directives/content-protection.directive.spec.ts` (*proposta*) | Testes da diretiva |

---

## 4. Detalhamento por onda

### PCE-F0 — Models & i18n

Chaves novas propostas para o **painel do dono** (`pages/export`, mesmo nível de `shareIncludeProfileLabel`):

| Chave (*proposta*) | pt-BR | en-US | es-ES |
|---|---|---|---|
| `shareAllowPartnerExportLabel` | Permitir que o parceiro exporte ou imprima o checklist | Allow the partner to export or print the checklist | Permitir que el socio exporte o imprima el checklist |
| `shareAllowPartnerExportHint` | Se desmarcado, as opções de exportação e impressão ficam ocultas para quem abrir o link. Isso dificulta a cópia, mas não a impede totalmente. | If unchecked, export and print options are hidden for anyone opening the link. This makes copying harder, but does not fully prevent it. | Si se desmarca, las opciones de exportación e impresión se ocultan para quien abra el enlace. Esto dificulta la copia, pero no la impide por completo. |
| `sharePartnerExportAllowedBadge` | Exportação pelo parceiro permitida neste link | Partner export allowed for this link | Exportación por el socio permitida en este enlace |
| `sharePartnerExportBlockedBadge` | Exportação pelo parceiro bloqueada neste link | Partner export blocked for this link | Exportación por el socio bloqueada en este enlace |
| `shareUpdatePartnerExportButton` | Salvar alteração no link | Save change to the link | Guardar cambio en el enlace |

Chaves novas propostas para a **página compartilhada** (`pages/checklist/shared`, dentro de `"ui"`):

| Chave (*proposta*) | pt-BR | en-US | es-ES |
|---|---|---|---|
| `sharedExportBlockedNotice` | Quem compartilhou este checklist não permitiu exportar ou imprimir. | The person who shared this checklist did not allow exporting or printing. | La persona que compartió este checklist no permitió exportarlo ni imprimirlo. |
| `sharedPrintBlockedNotice` | A impressão deste checklist foi desativada por quem o compartilhou. | Printing this checklist was disabled by the person who shared it. | La impresión de este checklist fue desactivada por quien lo compartió. |

- Rodar `npm run check:i18n` para garantir as mesmas chaves nos três idiomas.

### PCE-F1 — API FE e estado

- `ChecklistCloudApiService.generateShareToken` inclui `allowPartnerExport` quando informado.
- Estado do link no `ChecklistCloudAutosaveService` / `ChecklistAutosaveService` para o painel refletir o valor salvo.
- `SharedChecklistApiService.getSharedChecklist(token)` não muda de assinatura; o campo chega em `SharedChecklistPublicDto`.

### PCE-F2 — Opção do dono

- Checkbox "Permitir que o parceiro exporte ou imprima o checklist", **marcado por padrão** (D2), no bloco de criação do link e no bloco de link ativo.
- No link ativo, se o rascunho for diferente do valor salvo, mostrar botão para salvar a alteração, que chama `generateShareToken(false, { allowPartnerExport })` (D6).
- Badge mostrando o estado atual do link.
- Disponível para free e pago (D7).

### PCE-F3 — Página compartilhada

**Estado**

- `partnerExportBlocked = computed(() => sharedMeta()?.allowPartnerExport === false)` — ausente ou `true` mantém o comportamento atual.

**Requisito 1 — exportação**

- Não renderizar a etapa de exportação (toggle `shared-export-step-toggle` + painel com `<app-export-actions-toolbar>`) quando bloqueado.
- Guarda no início de `onExportPng`, `onExportPdf`, `onPrint`, `onExportCsv` e `onExportXlsx`: se bloqueado, retornar sem gerar arquivo.
- Mostrar `sharedExportBlockedNotice` (D8).
- A etapa de escolha de layout (moderna/clássica) continua disponível, pois serve só para leitura.

**Requisito 2 — impressão e seleção (quando bloqueado)**

- `@media print`: na classe de proteção, esconder `.shared-page__preview`, `.shared-page__offscreen-host` e `.shared-page__capture-surface`, e exibir `sharedPrintBlockedNotice`. Isso substitui, só nesse estado, o comportamento atual do `@media print` da página, que prepara a impressão.
- Atalho: listener de `keydown` em `document` (registrado só quando bloqueado e removido ao sair da página) que intercepta `Ctrl+P` / `Cmd+P` com `preventDefault()`.
- Seleção: `user-select: none` (e `-webkit-user-select: none`, `-webkit-touch-callout: none`) na área de dados: `.shared-page__preview` e `.shared-page__offscreen-host`.
- Menu de contexto/cópia: diretiva `content-protection` (*proposta*) aplicada nesses mesmos elementos.
- Não aplicar na página do dono `/checklist/export` (D3).

### PCE-F4 — QA

- `npm run check:i18n`, `npx tsc --noEmit` (ou build), `npm run test:ci`, `npm run build:prod`.
- Teste manual em desktop (Chrome/Edge/Firefox) e mobile (Android Chrome, iPhone Safari), nos três idiomas.

---

## 5. Testes mínimos

Arquivos de teste existentes para tomar como base:
- `frontend/src/app/features/export/components/export-share-panel/export-share-panel.component.spec.ts`
- `frontend/src/app/features/export/pages/export-page/export-page.component.spec.ts`
- `frontend/src/app/features/checklist/pages/shared-checklist-page/shared-checklist-page.component.spec.ts`
- `frontend/src/app/core/services/checklist-cloud-api.service.spec.ts`

| # | Caso | Esperado |
|---|---|---|
| FE-T01 | Painel do dono renderiza a opção marcada por padrão | Checkbox marcado |
| FE-T02 | Gerar link com a opção desmarcada | Payload com `allowPartnerExport: false` |
| FE-T03 | Link ativo: alterar a opção e salvar | `POST` com `regenerate: false` e novo valor; estado atualizado |
| FE-T04 | Página compartilhada com `allowPartnerExport: true` ou ausente | Etapa de exportação e toolbar visíveis; comportamento atual |
| FE-T05 | Página compartilhada com `allowPartnerExport: false` | Etapa de exportação e toolbar ausentes; aviso visível |
| FE-T06 | Bloqueado: chamar `onExportPng/Pdf/Csv/Xlsx` e `onPrint` diretamente | Nenhum arquivo gerado; `window.print()` não chamado |
| FE-T07 | Bloqueado: `Ctrl+P` / `Cmd+P` | `preventDefault()` chamado |
| FE-T08 | Bloqueado: `contextmenu`, `copy`, `selectstart` na área de dados | Eventos cancelados |
| FE-T09 | Não bloqueado: mesmos eventos | Não cancelados |
| FE-T10 | Sair da página | Listeners removidos |
| FE-T11 | Dono em `/checklist/export` | Exportação e impressão inalteradas |
| FE-T12 | i18n | Chaves novas presentes em `pt-BR`, `en-US`, `es-ES` |

---

## 6. Riscos e mitigações (Frontend)

| Risco | Mitigação |
|---|---|
| API antiga sem o campo | Tratar ausente como `true` |
| Proteção contornável por DevTools/menu do navegador | Comunicar como dissuasão; não prometer bloqueio absoluto |
| Bloqueio de seleção prejudicar acessibilidade | Aplicar só na área de dados e só quando bloqueado; validar com leitor de tela |
| `@media print` atual conflitar com o bloqueio | Regra de bloqueio com seletor da classe de proteção e `!important`, ativa só quando bloqueado |
| Listeners globais vazando entre rotas | Registrar/remover no ciclo de vida do componente |

---

## 7. Sequência sugerida

1. PCE-F0 → 2. PCE-F1 (após PCE-B3) → 3. PCE-F2 e PCE-F3 → 4. PCE-F4.

---

## 8. Fora de escopo deste plano

- Mudanças no backend.
- Marca d'água (D9).
- Alterações na exportação do próprio dono.

---

## 9. Fase futura / roadmap (fora da implementação imediata)

| Item | Situação |
|---|---|
| **Requisito 3 — bloqueio de captura de tela no celular** | Não implementável em navegador web/PWA. Só app nativo ou wrapper (ex.: Capacitor) com `FLAG_SECURE` no Android; no iOS apenas detecção/ocultação. Ver levantamento, seção 5 |
| **Requisito 4 — criptografia ponta a ponta** | Futuro; depende da escolha do modelo de ameaça. O `CryptoService` atual (AES-GCM local/sessão) poderia ser base para operações no cliente, mas não participa hoje do link compartilhado. Ver levantamento, seção 6 |
