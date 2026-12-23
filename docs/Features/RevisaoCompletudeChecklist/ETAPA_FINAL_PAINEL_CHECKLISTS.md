# Etapa final — Seção "Checklists" no painel e disponibilização das versões

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist` · **Onda:** `RC-W6`  
**Data:** 20/12/2026 · **Versão do documento:** 1.1 (cartões separados por edição, decisão do PO)  
**Pedido do PO (20/12/2026):** "Ferramentas" vira a seção de checklists do painel; cada edição (Mínima e Completa) é um **cartão separado**, mais intuitivo e menos poluído que um seletor dentro de um cartão só (na tela, "edição": `RC-D19`).  
**Referências:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) (`RC-D17` a `RC-D21`) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md#etapa-6--painel-checklists-e-disponibilização-rc-w6) · [PERGUNTAS_FALTANTES.md](./PERGUNTAS_FALTANTES.md)

Esta é a etapa que **coloca as versões na mão da pessoa**. Ela só começa quando as perguntas da Completa estiverem no catálogo (Etapa 5) e quando preenchimento, exportação e link já respeitarem a versão (Etapa 4).

---


> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. O campo aparece uma vez na raiz do arquivo e uma vez no checklist respondido, nunca repetido por pergunta.

## 1. Antes e depois

**Hoje** (`/dashboard`, seção "Ferramentas"): um cartão "Checklist de Limites e Consentimento", inteiro clicável (`role="link"`), com o selo "Disponível", o progresso `51 / 51 (100%)` e os botões "Iniciar novo" e "Continuar Checklist".

**Depois:** um cartão por edição, lado a lado. Não há seletor; cada cartão tem os seus próprios botões.

```text
CHECKLISTS                                                          [🔊]
┌────────────────────────────────┐  ┌────────────────────────────────┐
│ [📋]            [🔊] [Em uso]  │  │ [📚]                     [🔊]  │
│ Checklist Mínimo               │  │ Checklist Completo             │
│ 51 perguntas essenciais        │  │ 186 perguntas, com práticas    │
│                                │  │ de nicho                       │
│ [⟲ 30 / 51 (59%)]              │  │                                │
│                                │  │ Suas respostas continuam ao    │
│                                │  │ passar para esta edição.       │
│ [Iniciar novo] [Continuar →]   │  │ [Continuar e migrar →]         │
└────────────────────────────────┘  └────────────────────────────────┘
```

No celular (até `600px`), os cartões ficam um embaixo do outro, e cada botão tem área de toque de pelo menos `44 × 44 px`.

## 2. Decisões desta etapa

| ID | Decisão |
|---|---|
| **RC-D17** | **"Ferramentas" passa a ser "Checklists".** Só mudam os textos (`dashboardSectionTitle` e `dashboardSubtitle`), nas 3 culturas. A seção continua sendo uma lista de cartões, pronta para os modelos futuros: cada modelo novo é mais um cartão. |
| **RC-D18** | **Um cartão por edição oferecida** (decisão do PO, 20/12/2026): Mínima e Completa. Quais cartões aparecem é configuração: `checklistVersions.offered` em `core/config/ui-behavior.json`, padrão `[0, 1]`. `UserCustom` (2) e `TemplateCustom` (3) não entram nessa lista; os checklists deles nascem do `EditorChecklist` e terão cartões próprios. O validador do config recusa esses valores em `offered`. |
| **RC-D19** | **Na tela, a palavra é "edição", nem "modo" nem "versão"** (decisão do PO, 20/12/2026). "Modo" já é o jeito de preencher (Rápido, Guiado, Clássico e Visão Completa), e "modo completo" se confundiria com "Visão Completa". "Versão" se confunde com a versão do app e do catálogo (`schemaVersion`). Os cartões se chamam "Checklist Mínimo" e "Checklist Completo" (en-US *Minimal/Complete checklist*; es-ES *Checklist Mínimo/Completo*). No código, o campo continua `versionType`: a troca é só de texto de tela e de nome de chave i18n. |
| **RC-D20** | **O cartão deixa de ser todo clicável.** Hoje o `<article>` tem `role="link"` e abre o checklist no clique, mas tem botões dentro ("ouvir", "Iniciar novo"). Botão dentro de link é elemento interativo dentro de outro: problema de acessibilidade e de cliques acidentais. O `<article>` perde `role`, `tabindex` e os eventos; cada ação vira um `<button>` de verdade. |
| **RC-D21** | **Trocar de edição segue as regras de versão:** subir mantém as respostas; descer não é oferecido como troca (`RC-D07`). Para usar a Mínima depois da Completa, a pessoa inicia um novo preenchimento no cartão da Mínima. |

## 3. Comportamento dos cartões

A pessoa tem **um preenchimento em uso** por vez, como hoje. O cartão da edição dele mostra o selo "Em uso" e o progresso. O outro cartão mostra a ação possível:

| Situação | Cartão Mínimo | Cartão Completo |
|---|---|---|
| Sem respostas ainda | **[Começar]**: abre o checklist na Mínima | **[Começar]**: abre o checklist na Completa |
| Em uso: Mínima, com respostas | Selo "Em uso", progresso, **[Continuar]** e [Iniciar novo] | **[Continuar e migrar]** (decisão do PO, 22/12/2026: um botão só, no lugar do "Continuar" deste cartão): confirmação de subida (3.1) com o aviso de que não dá para voltar à Mínima; as respostas continuam. Também **[Iniciar novo]**: confirmação de que o progresso da Mínima será perdido (Q2) |
| Em uso: Completa | **[Iniciar novo na Mínima]**: confirmação de início (3.2); o preenchimento atual é substituído, como no "Iniciar novo" de hoje | Selo "Em uso", progresso, **[Continuar]** e [Iniciar novo] |
| On-line, vindo de outro aparelho | Igual, pela edição salva no servidor | Igual |
| Visitante (sem conta) | Igual ao logado, gravando só no aparelho | Igual |

"Começar" sem respostas apenas define a edição e abre o checklist: com nada respondido, não há o que perder. O selo de progresso sempre usa o total da edição em uso: `51 / 51 (100%)` na Mínima vira `51 / 186 (27%)` depois de subir para a Completa.

### 3.1 Confirmação de subida

Usa `UiFeedbackHostService.confirm(...)`, como o "Iniciar novo" já faz:

- **Título:** "Passar para a edição Completa?"
- **Mensagem:** "Suas 51 respostas continuam. 135 perguntas novas vão aparecer sem resposta."
- **Botões:** "Sim, passar para Completa" / "Cancelar".
- **Sucesso:** aviso "Edição Completa ativada. Suas respostas foram mantidas.", anúncio para leitor de tela (`accessibility.announce`) e o selo "Em uso" muda de cartão.
- **Erro** (falha no `PUT`): aviso "Não foi possível mudar a edição. Tente novamente." Nada muda nos cartões.

### 3.2 Iniciar novo

O fluxo de hoje continua (confirmação → `checklistSession.startNew()` → `/checklist`). O que muda:

- `startNew` recebe a edição do cartão clicado e a envia no `start-new` (`versionType`).
- No cartão de outra edição, o botão diz a edição ("Iniciar novo na Mínima") e a confirmação avisa que o preenchimento em uso será substituído.
- Mensagem de sucesso: "Novo preenchimento iniciado na edição {{edition}}. Escolha um modo para começar."

## 4. Acessibilidade

- Cada cartão é um `<article>` com `aria-labelledby` no título; as ações são `<button>`.
- O cartão em uso traz o selo "Em uso" como texto visível, não só cor.
- Botões com o mesmo texto em cartões diferentes ("Continuar", "Iniciar novo") ganham `aria-label` com a edição, por exemplo "Iniciar novo Checklist Mínimo".
- O botão de leitura em voz alta de cada cartão (`speechForFeatureCard`) lê título, número de perguntas, se está em uso e o progresso.
- Todo texto, `aria-label` e `title` vem de i18n (seção 6).

## 5. Arquivos

| Arquivo | Mudança |
|---|---|
| `features/dashboard/pages/dashboard-page/dashboard-page.component.{ts,html,scss}` | Textos da seção; um cartão por edição de `checklistVersions.offered`; ações por cartão; `onStartNewChecklist(edition)`; ação de subida |
| `features/dashboard/components/checklist-edition-card/` (novo, 4+1) | Cartão burro de uma edição: `input()` com a edição, contagem de perguntas, se está em uso, progresso e ação disponível; `output()` com a ação pedida (`start`, `continue`, `startNew`, `upgrade`). `OnPush`, `templateUrl`, `styleUrl`, spec e `index.ts` |
| `core/services/checklist-session.service.ts` | `startNew(versionType)` e `upgradeVersion(versionType)` |
| `core/services/checklist-state.service.ts` | Contagem de perguntas por edição (`totalItemsCountFor(versionType)`, pelo catálogo da edição) para a descrição dos cartões |
| `core/config/ui-behavior.json` + `ui-behavior.schema.json` + `scripts/ui-behavior-config-updater.js` | Bloco `checklistVersions.offered` (padrão `[0, 1]`), aceitando só `Minimal` e `Complete` |
| `assets/i18n/pages/dashboard/{pt-BR,en-US,es-ES}.json` | Chaves da seção 6 |
| `core/telemetry` (uso existente) | Eventos `dashboard_checklist_edition_started` `{ edition }` e `dashboard_checklist_edition_upgraded` `{ from, to }`, só números. Nenhuma resposta ou contagem de respostas vai para a telemetria |

## 6. Textos (i18n, `pages/dashboard`)

Na tela a palavra é **"edição"** (`RC-D19`). As chaves usam `Edition` no nome, para não se confundirem com versão do app ou do catálogo. O valor gravado continua sendo o `versionType`.

Chaves alteradas:

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `dashboardSectionTitle` | Checklists | Checklists | Checklists |
| `dashboardSubtitle` | Escolha a edição do checklist e comece quando quiser. | Choose your checklist edition and start whenever you like. | Elige la edición del checklist y empieza cuando quieras. |
| `dashboardChecklistStartNewSuccess` | Novo preenchimento iniciado na edição {{edition}}. Escolha um modo para começar. | New checklist started in the {{edition}} edition. Choose a mode to begin. | Nuevo checklist iniciado en la edición {{edition}}. Elige un modo para empezar. |

Chaves novas:

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `dashboardChecklistEditionMinimalTitle` | Checklist Mínimo | Minimal checklist | Checklist Mínimo |
| `dashboardChecklistEditionCompleteTitle` | Checklist Completo | Complete checklist | Checklist Completo |
| `dashboardChecklistEditionMinimalHint` | {{count}} perguntas essenciais | {{count}} essential questions | {{count}} preguntas esenciales |
| `dashboardChecklistEditionCompleteHint` | {{count}} perguntas, com práticas de nicho | {{count}} questions, including niche practices | {{count}} preguntas, con prácticas de nicho |
| `dashboardChecklistEditionInUse` | Em uso | In use | En uso |
| `dashboardChecklistEditionStart` | Começar | Start | Empezar |
| `dashboardChecklistEditionStartNewIn` | Iniciar novo na {{edition}} | Start new in {{edition}} | Iniciar nuevo en {{edition}} |
| `dashboardChecklistEditionStartNewReplaceMessage` | O preenchimento em uso será substituído por um novo na edição {{edition}}. | Your current checklist will be replaced by a new one in the {{edition}} edition. | El checklist en uso se sustituirá por uno nuevo en la edición {{edition}}. |
| `dashboardChecklistEditionUpgradeCta` | Passar para a {{edition}} | Switch to {{edition}} | Pasar a {{edition}} |
| `dashboardChecklistEditionUpgradeHint` | Suas respostas continuam ao passar para esta edição. | Your answers stay when you switch to this edition. | Tus respuestas se mantienen al pasar a esta edición. |
| `dashboardChecklistEditionMinimal` | Mínima | Minimal | Mínima |
| `dashboardChecklistEditionComplete` | Completa | Complete | Completa |
| `dashboardChecklistEditionActionAria` | {{action}}: {{title}} | {{action}}: {{title}} | {{action}}: {{title}} |
| `dashboardChecklistUpgradeConfirmTitle` | Passar para a edição {{edition}}? | Switch to the {{edition}} edition? | ¿Pasar a la edición {{edition}}? |
| `dashboardChecklistUpgradeConfirmMessage` | Suas {{answered}} respostas continuam. {{newCount}} perguntas novas vão aparecer sem resposta. | Your {{answered}} answers stay. {{newCount}} new questions will appear unanswered. | Tus {{answered}} respuestas se mantienen. Aparecerán {{newCount}} preguntas nuevas sin responder. |
| `dashboardChecklistUpgradeConfirmYes` | Sim, passar para {{edition}} | Yes, switch to {{edition}} | Sí, pasar a {{edition}} |
| `dashboardChecklistUpgradeSuccess` | Edição {{edition}} ativada. Suas respostas foram mantidas. | {{edition}} edition enabled. Your answers were kept. | Edición {{edition}} activada. Tus respuestas se han mantenido. |
| `dashboardChecklistUpgradeError` | Não foi possível mudar a edição. Tente novamente. | We couldn't change the edition. Please try again. | No se pudo cambiar la edición. Inténtalo de nuevo. |

"Continuar" e "Iniciar novo" reaproveitam as chaves que o cartão já usa hoje.

`{{count}}` e `{{newCount}}` vêm do catálogo carregado (nunca fixos no texto), para continuarem certos se a quantidade de perguntas mudar. `{{edition}}` recebe o rótulo traduzido da edição (Mínima ou Completa). Os cartões e textos de `UserCustom` e `TemplateCustom` ficam para o `EditorChecklist`.

Revisar com o `redator` também `dashboardTitle`/`dashboardSubtitle` da landing e textos de ajuda (`pages/info/help`) que falem em "ferramentas".

## 7. Testes

| Arquivo | Cenários |
|---|---|
| `checklist-edition-card.component.spec.ts` | Título, contagem e selo "Em uso" por edição; `Minimal` (0) tratada como valor (Regra do 0); cada estado mostra só a ação certa (Começar, Continuar + Iniciar novo, Passar para a Completa, Iniciar novo na Mínima); emite a ação pedida; `aria-label` com a edição e textos vindos de i18n |
| `dashboard-page.component.spec.ts` | Título "Checklists"; um cartão por edição de `offered`; cartão sem `role="link"`; ações são `<button>`; subida com confirmação aceita e recusada; erro no `PUT` não muda os cartões; selo `51 / 186 (27%)` após subir; "Iniciar novo na Mínima" confirma e envia `versionType: 0`; leitura em voz alta inclui edição e progresso |
| `checklist-session.service.spec.ts` | `startNew(versionType)` e `upgradeVersion` (local e nuvem), recusando descida |
| `ui-behavior` (spec do config) | `offered` padrão `[0, 1]`; `UserCustom`, `TemplateCustom` ou valor fora do enum são rejeitados no build |
| E2E (`qa`) | Visitante: começa pelo cartão Completo, responde, exporta PDF com 186 perguntas. Logado: checklist Mínimo concluído, passa para a Completa, progresso 51/191, link compartilhado mostra a Completa. Celular 360 px e iPhone (PWA) |

## 8. Critério de aceite

- O painel mostra a seção "Checklists" com um cartão Mínimo e um Completo, nas 3 culturas.
- Quem já tinha checklist continua na Mínima, com o selo "Em uso", as mesmas respostas e o mesmo progresso, até escolher passar para a Completa.
- Passar para a Completa mantém todas as respostas e mostra as 135 perguntas novas sem resposta em todos os modos, na exportação e no link.
- Nenhuma tela oferece descer de edição sem iniciar novo.
- `check:i18n`, `test:ci`, `build:prod` e os testes do backend verdes; `ux` (se o PO aprovar) e `qa` aprovados.
