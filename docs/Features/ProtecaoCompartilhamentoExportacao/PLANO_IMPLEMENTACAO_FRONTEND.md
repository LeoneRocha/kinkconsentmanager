# Plano de Implementação Frontend — Proteção no Compartilhamento do Checklist

**Projeto:** KinkConsentManager · **Feature:** `ProtecaoCompartilhamentoExportacao`  
**Versão:** 0.2 · **Criado em:** 18/12/2026 · **Revisado em:** 24/12/2026  
**Status:** Implementado em 24/12/2026. Validação e fechamento no [progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md).  
**Documentos:** [Levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [Plano Backend](./PLANO_IMPLEMENTACAO_BACKEND.md) · [Progresso](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

> O frontend dá ao dono a opção por link e aplica o bloqueio na página compartilhada. Regras (RN), decisões (D) e critérios de aceite (CA) estão no [levantamento](./LEVANTAMENTO_FUNCIONAL_TECNICO.md#7-decisões) e não são repetidos aqui.

---

## 1. Diretrizes

1. **Ausente significa permitido.** Usar `?? true` ou `=== false`. **Nunca** `Boolean(valor)`, que transformaria "ausente" em "bloqueado"; é o que o código faz com `shareIncludeProfile`, cujo padrão é o oposto.
2. **Esconder e proteger.** Tirar os controles da tela e também impedir os métodos de exportação.
3. **Não montar o que não será usado.** Com bloqueio, a cópia fora da tela não existe no DOM.
4. **O dono não perde nada** em `/checklist/export`.
5. **Regras do projeto:** `OnPush`, Signals, componentes compartilhados sem estado global, textos só em i18n, cores do tema.

---

## 2. Ondas

```mermaid
flowchart LR
  F0["PCE-F0 Modelos e textos"] --> F1["PCE-F1 Serviços"]
  F1 --> F2["PCE-F2 Opção do dono"]
  F1 --> F3["PCE-F3 Página compartilhada"]
  F2 --> F4["PCE-F4 QA"]
  F3 --> F4
```

A PCE-F0 depende do contrato definido na PCE-B0. O teste com a API real depende da PCE-B3. Os testes Jest são escritos em cada onda.

---

## 3. Arquivos-alvo

Caminhos relativos a `frontend/src/`.

| Arquivo | Alteração |
|---|---|
| `app/core/models/cloud-checklist.model.ts` | `allowPartnerExport?: boolean` em `GenerateChecklistShareRequest`, `ChecklistShareDto` e `SharedChecklistPublicDto`; `shareAllowPartnerExport?: boolean` em `CloudChecklistDto` |
| `app/core/services/checklist-cloud-api.service.ts` | Enviar o campo em `generateShareToken`, só quando informado |
| `app/core/services/checklist-cloud-autosave.service.ts` | Signal `shareAllowPartnerExport` (*proposta*) |
| `app/core/services/checklist-autosave.service.ts` | Expor o signal e aceitar o campo em `generateShareToken` |
| `app/features/export/components/export-share-panel/*` | Opção na criação e no link ativo |
| `app/features/export/pages/export-page/*` | Ligar a opção do painel ao serviço |
| `app/features/checklist/pages/shared-checklist-page/*` | Aplicar o bloqueio |
| `app/shared/directives/content-protection.directive.ts` e `.spec.ts` | **Novos** (*proposta*) |
| `app/shared/directives/index.ts` | Exportar a diretiva |
| `assets/i18n/pages/export/*.json` | Textos do dono |
| `assets/i18n/pages/checklist/shared/*.json` | Textos de quem abre o link |
| `assets/i18n/pages/info/help/*.json` | Frase em `helpSecShareBody` |

`SharedChecklistApiService`, `ExportActionsToolbarComponent` e os serviços de exportação não mudam.

---

## 4. Detalhamento

### 4.1. PCE-F0: modelos e textos

Textos propostos; as chaves ficam dentro de `"ui"`.

**Tela do dono (`pages/export`)**

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `shareAllowPartnerExportLabel` | Permitir que quem abrir o link exporte ou imprima | Allow anyone with the link to export or print | Permitir que quien abra el enlace exporte o imprima |
| `shareAllowPartnerExportHint` | Se você desmarcar, as opções de baixar, imprimir e copiar o texto são desligadas. Isso dificulta a cópia, mas não impede uma captura de tela. | If you turn this off, downloading, printing, and copying text are disabled. This makes copying harder, but it does not prevent screenshots. | Si la desmarcas, se desactivan las opciones de descargar, imprimir y copiar el texto. Esto dificulta la copia, pero no impide una captura de pantalla. |
| `sharePartnerExportAllowedBadge` | Quem abrir este link pode exportar e imprimir | Anyone with this link can export and print | Quien abra este enlace puede exportar e imprimir |
| `sharePartnerExportBlockedBadge` | Este link é só para leitura na tela | This link is for on-screen reading only | Este enlace es solo para leer en pantalla |
| `sharePartnerExportUpdateError` | Não foi possível mudar esta opção. Tente novamente. | We could not change this option. Try again. | No se pudo cambiar esta opción. Inténtalo de nuevo. |

**Página compartilhada (`pages/checklist/shared`)**

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `sharedExportBlockedNotice` | Quem compartilhou este checklist escolheu não permitir exportar, imprimir ou copiar. | The person who shared this checklist chose not to allow exporting, printing, or copying. | Quien compartió este checklist eligió no permitir exportar, imprimir ni copiar. |
| `sharedPrintBlockedNotice` | A impressão deste checklist foi desligada por quem o compartilhou. | The person who shared this checklist turned off printing. | Quien compartió este checklist desactivó la impresión. |
| `sharedPageSubtitleReadOnly` | Escolha entre Visualização Moderna ou Clássica para ler as preferências compartilhadas. | Switch between Modern or Classic view to read the shared preferences. | Elige entre Vista Moderna o Clásica para leer las preferencias compartidas. |
| `sharedStyleStepTitleReadOnly` | Escolha o estilo de leitura | Choose a reading style | Elige el estilo de lectura |

**Ajuda (`helpSecShareBody`)**, frase a incluir depois da que explica quem vê o link:

| pt-BR | en-US | es-ES |
|---|---|---|
| Você pode desligar as opções de exportar e imprimir para quem abrir o link; isso dificulta a cópia, mas não a impede. | You can turn off exporting and printing for anyone who opens the link; this makes copying harder but does not prevent it. | Puedes desactivar las opciones de exportar e imprimir para quien abra el enlace; esto dificulta la copia, pero no la impide. |

### 4.2. PCE-F1: serviços

- `applyShareState`: `remote.shareAllowPartnerExport ?? true`.
- `applyShareDto`: `share.allowPartnerExport ?? true`.
- `clearShareState` e `revokeShareToken`: voltar para `true`, o padrão de link novo. Não copiar o `false` usado no perfil.
- `generateShareToken`: incluir o campo no `Pick` das opções nos três serviços e enviá-lo no corpo mesmo quando for `false`.

### 4.3. PCE-F2: opção do dono

**Onde fica.** Na etapa 4 de `/checklist/export`, dentro de `ExportSharePanelComponent`:

- sem link: depois da validade e antes de "Gerar link de compartilhamento";
- com link: depois do endereço e antes de "Rótulo e expiração", com o selo do estado atual.

Não reaproveitar o bloco `share-include-profile`, que hoje não aparece na tela (levantamento, seção 2.2). Pode-se reaproveitar o estilo `export-share__toggle-row`.

**Entradas e saídas do painel** (*proposta*): inputs `shareAllowPartnerExport` (padrão `true`), rótulo, dica e selos; output `updateAllowPartnerExport`; campo `allowPartnerExport` em `ShareGeneratePayload`.

**Comportamento**

| Momento | Ação |
|---|---|
| Criar link | Opção marcada por padrão (D2). O valor segue no payload de `generateShare` |
| Link ativo, mudar a opção | Envia na hora `generateShareToken(false, { allowPartnerExport })`, sem os outros campos (D13) |
| Durante o envio | Opção desabilitada por `isBusy` |
| Sucesso | Atualiza o selo e mostra seu texto como confirmação |
| Falha | A opção **volta ao valor salvo** e aparece `sharePartnerExportUpdateError` |
| Gerar novo link | Envia o valor atual nos **dois** ramos de `onRegenerateClick` (com e sem edição de metadados) |
| Excluir link | A opção volta para marcada |

`export-page` precisa repassar o campo em `onGenerateShare` e `onRegenerateShare`, que hoje montam o pedido campo a campo, e nos valores usados quando o payload não vem.

Na falha, o valor de entrada não muda, então o Angular não atualiza sozinho a caixa já clicada. Usar um signal de rascunho e restaurá-lo de forma explícita.

**Acessibilidade.** Rótulo ligado à caixa, dica ligada por `aria-describedby`, `title` vindo do i18n e foco mantido após a mudança.

### 4.4. PCE-F3: página compartilhada

**Estado**

```ts
protected readonly partnerExportBlocked = computed<boolean>(
  () => this.sharedMeta()?.allowPartnerExport === false,
);
```

**O que muda com bloqueio**

| Elemento | Comportamento |
|---|---|
| Etapa "Exporte seu checklist" | Não é renderizada |
| `.shared-page__offscreen-host` | Não é renderizado. Só servia ao PNG e à impressão |
| Etapa de estilo | Continua, sem o número "1" e com `sharedStyleStepTitleReadOnly` também no rótulo do grupo, no lugar de `exportStep1Hint` |
| Subtítulo | `sharedPageSubtitleReadOnly` |
| Aviso | `sharedExportBlockedNotice`, antes da pré-visualização, como texto comum com ícone decorativo |
| Aviso de impressão | Elemento oculto na tela e visível só no `@media print` |
| Pré-visualização | Recebe a diretiva e a classe de proteção |

O cabeçalho só deve trocar de texto quando os dados chegarem, sem piscar outro estado.

**Métodos.** `onExportPng`, `onExportPdf`, `onPrint`, `onExportCsv` e `onExportXlsx` retornam no início quando bloqueado.

**Impressão.** O `@media print` atual já esconde cabeçalho, etapas e pré-visualização. Sem a cópia fora da tela, falta apenas mostrar o aviso. Isso evita regras concorrentes com `!important`.

**Atalho.** Ouvir `keydown` no documento e cancelar `Ctrl+P` ou `Cmd+P` só quando bloqueado. Usar listener do próprio Angular, removido com o componente.

**Diretiva `appContentProtection`** (*proposta*): recebe um booleano e, quando ativo, cancela `copy`, `contextmenu` e `dragstart` no elemento. Segue o padrão das diretivas existentes, com `@HostListener`, e não conhece checklist nem link. Aplicar só em `.shared-page__preview-scroll`.

**CSS da proteção**, no mesmo elemento: `user-select: none`, `-webkit-user-select: none` e `-webkit-touch-callout: none`. Rolagem e zoom continuam funcionando.

### 4.5. PCE-F4: QA

Validação automática, em `frontend/`:

```powershell
npx.cmd tsc -p tsconfig.app.json --noEmit
npx.cmd tsc -p tsconfig.spec.json --noEmit
npx.cmd prettier --check "src/**/*.{ts,html,scss,json}"
npm.cmd run check:i18n
npm.cmd run test:ci
npm.cmd run build:prod
```

Roteiro manual, com um link bloqueado e um liberado:

| Ambiente | Conferir |
|---|---|
| Chrome, Edge e Firefox | `Ctrl+P`, imprimir pelo menu, selecionar, `Ctrl+A` e `Ctrl+C`, botão direito |
| Safari no Mac, se disponível | `Cmd+P` e impressão pelo menu |
| Chrome no Android | Toque longo, imprimir e compartilhar pelo menu |
| Safari no iPhone e PWA instalado | Toque longo e impressão pela folha de compartilhamento |
| Leitor de tela (NVDA ou VoiceOver) | Leitura do checklist e do aviso |
| 3 temas e 3 idiomas | Contraste do aviso, quebra de linha e textos |

---

## 5. Testes

Jest, padrão AAA, `fixture.componentRef.setInput(...)` e `HttpTestingController`.

| # | Caso | Esperado |
|---|---|---|
| FE-T01 | Painel sem link | Opção marcada |
| FE-T02 | Gerar link com a opção desmarcada | Pedido com `allowPartnerExport: false` |
| FE-T03 | Link ativo, mudar a opção | `POST` com `regenerate: false` e só esse campo de escolha; selo atualizado |
| FE-T04 | Página com `true` e com o campo ausente | Etapa de exportação e cópia fora da tela presentes |
| FE-T05 | Página com `false` | Sem etapa de exportação; aviso e textos de leitura presentes |
| FE-T06 | Bloqueado, chamar os 5 métodos | Nenhum serviço de exportação nem `window.print` chamado |
| FE-T07 | `Ctrl+P` e `Cmd+P` | Cancelados com bloqueio, livres sem bloqueio |
| FE-T08 | Bloqueado, `copy`, `contextmenu` e `dragstart` na pré-visualização | Cancelados |
| FE-T09 | Sem bloqueio, os mesmos eventos | Livres |
| FE-T10 | Sair da página | O atalho não é mais interceptado |
| FE-T11 | `/checklist/export` com link bloqueado | Dono exporta e imprime |
| FE-T12 | Textos | Chaves nos 3 idiomas (`check:i18n`) |
| FE-T13 | Página com `false` | `.shared-page__offscreen-host` ausente e aviso de impressão no DOM |
| FE-T14 | Mudar a opção e a API falhar | Caixa volta ao valor salvo e o erro aparece |
| FE-T15 | Estado remoto sem o campo; excluir link | Signal em `true` nos dois casos |
| FE-T16 | Gerar novo link com a opção desmarcada, plano gratuito e pago | Pedido com `false` nos dois |

O jsdom não aplica `@media print` nem `user-select`. O CA-09 e o CA-10 só fecham com a conferência manual ou E2E em navegador real.

---

## 6. Riscos

| Risco | Mitigação |
|---|---|
| `Boolean(undefined)` mostrar links antigos como bloqueados | Diretriz 1, FE-T04 e FE-T15 |
| Campo esquecido ao regenerar, liberando ou perdendo a escolha | FE-T16; a API também mantém o valor quando ausente |
| Proteção atrapalhar leitor de tela | Restringir à pré-visualização e testar com NVDA ou VoiceOver |
| Expectativa de sigilo absoluto | Dica do dono cita a captura de tela |
| Página aberta antes do bloqueio | Limite aceito e documentado no levantamento, seção 3.3 |
