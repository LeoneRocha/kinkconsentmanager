# Etapa final — Seção "Checklists" no painel e disponibilização das versões

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist` · **Onda:** `RC-W6`  
**Data:** 20/12/2026 · **Versão do documento:** 1.0  
**Pedido do PO (20/12/2026):** "Ferramentas" vira a seção de checklists do painel; dentro dela, a pessoa escolhe a versão Mínima ou Completa.  
**Referências:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) (`RC-D17` a `RC-D21`) · [PLANO_IMPLEMENTACAO.md](./PLANO_IMPLEMENTACAO.md#etapa-6--painel-checklists-e-disponibilização-rc-w6) · [PERGUNTAS_FALTANTES.md](./PERGUNTAS_FALTANTES.md)

Esta é a etapa que **coloca as versões na mão da pessoa**. Ela só começa quando as perguntas da Completa estiverem no catálogo (Etapa 5) e quando preenchimento, exportação e link já respeitarem a versão (Etapa 4).

---


> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. O campo aparece uma vez na raiz do arquivo e uma vez no checklist respondido, nunca repetido por pergunta.

## 1. Antes e depois

**Hoje** (`/dashboard`, seção "Ferramentas"): um cartão "Checklist de Limites e Consentimento", inteiro clicável (`role="link"`), com o selo "Disponível", o progresso `51 / 51 (100%)` e os botões "Iniciar novo" e "Continuar Checklist".

**Depois:**

```text
CHECKLISTS                                                    [🔊]
┌───────────────────────────────────────────────────────────────────┐
│ [📋]                                          [🔊] [Disponível]   │
│                                          [⟲ 51 / 191 (27%)]       │
│ Checklist de Limites e Consentimento                              │
│ Marque suas práticas, seus limites e suas preferências...         │
│                                                                   │
│ Versão do checklist                                               │
│ ┌──────────────────────────┐ ┌──────────────────────────┐         │
│ │ ○ Mínima                 │ │ ● Completa               │         │
│ │   51 perguntas essenciais│ │   191 perguntas, com     │         │
│ │                          │ │   práticas de nicho      │         │
│ └──────────────────────────┘ └──────────────────────────┘         │
│                                                                   │
│ [Iniciar novo]  [Continuar Checklist →]                           │
└───────────────────────────────────────────────────────────────────┘
```

No celular (até `600px`), as duas opções ficam uma embaixo da outra, cada uma com área de toque de pelo menos `44 × 44 px`.

## 2. Decisões desta etapa

| ID | Decisão |
|---|---|
| **RC-D17** | **"Ferramentas" passa a ser "Checklists".** Só mudam os textos (`dashboardSectionTitle` e `dashboardSubtitle`), nas 3 culturas. A seção continua sendo a lista de cartões (`featureCards`), pronta para receber outros checklists no futuro (por exemplo, modelos do `EditorChecklist`). |
| **RC-D18** | **O painel oferece Mínima e Completa.** Quais versões aparecem é configuração: `checklistVersions.offered` em `core/config/ui-behavior.json`, padrão `[0, 1]`. `UserCustom` (2) e `TemplateCustom` (3) nunca entram no seletor: esses checklists nascem do `EditorChecklist`, e o validador do config recusa esses valores em `offered`. |
| **RC-D19** | **Na tela, a palavra é "versão", não "modo".** "Modo" já é o jeito de preencher (Rápido, Guiado, Clássico e Visão Completa). Como existe o modo "Visão Completa", usar "modo completo" para a quantidade de perguntas confundiria. O seletor se chama "Versão do checklist". |
| **RC-D20** | **O cartão deixa de ser todo clicável.** Hoje o `<article>` tem `role="link"` e abre o checklist no clique. Com um seletor dentro, isso vira elemento interativo dentro de outro (problema de acessibilidade e cliques acidentais). O `<article>` perde `role`, `tabindex` e os eventos; "Abrir/Continuar Checklist" vira um `<button>` de verdade. |
| **RC-D21** | **Trocar de versão no painel segue as regras de versão:** subir mantém as respostas; descer não é oferecido (`RC-D07`). Para usar uma versão menor, a pessoa inicia um novo preenchimento já escolhendo a versão. |

## 3. Comportamento do seletor

| Situação | Versão salva | O que o seletor mostra | Ao escolher a outra opção |
|---|---|---|---|
| Sem preenchimento (nenhuma resposta) | — | A versão padrão marcada (`RC-D10`: Mínima) | Só troca a escolha. "Abrir Checklist" cria o checklist nessa versão |
| Preenchimento na Mínima | Mínima | Mínima marcada | Completa: confirmação de subida (seção 3.1). Se confirmar, grava a versão e o progresso passa a contar sobre 191 |
| Preenchimento na Completa | Completa | Completa marcada; Mínima desabilitada com a dica "Para voltar à Mínima, inicie um novo preenchimento." | — |
| Checklist on-line de outro aparelho | a do servidor | A versão do servidor | Mesmas regras acima |
| Checklist `UserCustom`/`TemplateCustom` (futuro, editor) | o tipo do modelo | Sem seletor; selo com o nome do modelo | — |
| Visitante (sem conta) | rascunho local | Igual ao logado | A subida grava só no aparelho |

O selo de progresso sempre usa o total da versão salva: `51 / 51 (100%)` na Mínima vira `51 / 191 (27%)` depois de subir para a Completa.

### 3.1 Confirmação de subida

Usa `UiFeedbackHostService.confirm(...)`, como o "Iniciar novo" já faz:

- **Título:** "Passar para a versão Completa?"
- **Mensagem:** "Suas 51 respostas continuam. 140 perguntas novas vão aparecer sem resposta."
- **Botões:** "Sim, passar para Completa" / "Cancelar".
- **Sucesso:** aviso "Versão Completa ativada. Suas respostas foram mantidas." e anúncio para leitor de tela (`accessibility.announce`).
- **Erro** (falha no `PUT`): aviso "Não foi possível mudar a versão. Tente novamente." e o seletor volta para a versão anterior.

### 3.2 Iniciar novo

O fluxo de hoje continua (confirmação → `checklistSession.startNew()` → `/checklist`). O que muda:

- `startNew` recebe a versão marcada no seletor e a envia no `start-new` (`versionType`).
- Mensagem de sucesso: "Novo preenchimento iniciado na versão {{version}}. Escolha um modo para começar."
- Ao iniciar novo a partir da Completa, o seletor libera a Mínima de novo (ainda não há respostas).

## 4. Acessibilidade

- O seletor é um `radiogroup` com `aria-labelledby` apontando para "Versão do checklist"; cada opção é um `radio` com o rótulo e a contagem de perguntas como descrição (`aria-describedby`).
- Teclado: setas mudam a opção dentro do grupo; `Tab` sai do grupo. A subida só acontece depois da confirmação, nunca só por mover a seta.
- Opção desabilitada mantém `aria-disabled="true"` e `title` com a dica de como usar a versão menor.
- O botão de leitura em voz alta do cartão (`speechForFeatureCard`) passa a ler também a versão atual e o total de perguntas.
- Todo texto, `aria-label` e `title` vem de i18n (seção 6).

## 5. Arquivos

| Arquivo | Mudança |
|---|---|
| `features/dashboard/pages/dashboard-page/dashboard-page.component.{ts,html,scss}` | Textos da seção; `<article>` sem `role="link"`; CTA como `<button>`; seletor; selo de progresso pela versão; `onStartNewChecklist` com versão; nova ação de subida |
| `features/dashboard/components/checklist-version-selector/` (novo, 4+1) | Componente burro (`input()` com versões oferecidas, versão atual, contagens e se há respostas; `output()` com a versão pedida). `OnPush`, `templateUrl`, `styleUrl`, spec e `index.ts` |
| `core/services/checklist-session.service.ts` | `startNew(versionType)` e `upgradeVersion(versionType)` |
| `core/services/checklist-state.service.ts` | Contagem de perguntas por versão (`totalItemsCountFor(version)`) para as descrições do seletor |
| `core/config/ui-behavior.json` + `ui-behavior.schema.json` + `scripts/ui-behavior-config-updater.js` | Bloco `checklistVersions.offered` (padrão `[0, 1]`), aceitando só `Minimal` e `Complete` |
| `assets/i18n/pages/dashboard/{pt-BR,en-US,es-ES}.json` | Chaves da seção 6 |
| `core/telemetry` (uso existente) | Evento `dashboard_checklist_version_changed` com `{ from, to }` numéricos. Nenhuma resposta ou contagem de respostas vai para a telemetria |

## 6. Textos (i18n, `pages/dashboard`)

Chaves alteradas:

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `dashboardSectionTitle` | Checklists | Checklists | Checklists |
| `dashboardSubtitle` | Escolha a versão do checklist e comece quando quiser. | Choose your checklist version and start whenever you like. | Elige la versión del checklist y empieza cuando quieras. |
| `dashboardChecklistStartNewSuccess` | Novo preenchimento iniciado na versão {{version}}. Escolha um modo para começar. | New checklist started in the {{version}} version. Choose a mode to begin. | Nuevo checklist iniciado en la versión {{version}}. Elige un modo para empezar. |

Chaves novas:

| Chave | pt-BR | en-US | es-ES |
|---|---|---|---|
| `dashboardChecklistVersionLabel` | Versão do checklist | Checklist version | Versión del checklist |
| `dashboardChecklistVersionMinimal` | Mínima | Minimal | Mínima |
| `dashboardChecklistVersionComplete` | Completa | Complete | Completa |
| `dashboardChecklistVersionMinimalHint` | {{count}} perguntas essenciais | {{count}} essential questions | {{count}} preguntas esenciales |
| `dashboardChecklistVersionCompleteHint` | {{count}} perguntas, com práticas de nicho | {{count}} questions, including niche practices | {{count}} preguntas, con prácticas de nicho |
| `dashboardChecklistVersionDowngradeHint` | Para voltar à {{version}}, inicie um novo preenchimento. | To go back to {{version}}, start a new checklist. | Para volver a la {{version}}, inicia un nuevo checklist. |
| `dashboardChecklistUpgradeConfirmTitle` | Passar para a versão {{version}}? | Switch to the {{version}} version? | ¿Pasar a la versión {{version}}? |
| `dashboardChecklistUpgradeConfirmMessage` | Suas {{answered}} respostas continuam. {{newCount}} perguntas novas vão aparecer sem resposta. | Your {{answered}} answers stay. {{newCount}} new questions will appear unanswered. | Tus {{answered}} respuestas se mantienen. Aparecerán {{newCount}} preguntas nuevas sin responder. |
| `dashboardChecklistUpgradeConfirmYes` | Sim, passar para {{version}} | Yes, switch to {{version}} | Sí, pasar a {{version}} |
| `dashboardChecklistUpgradeSuccess` | Versão {{version}} ativada. Suas respostas foram mantidas. | {{version}} version enabled. Your answers were kept. | Versión {{version}} activada. Tus respuestas se han mantenido. |
| `dashboardChecklistUpgradeError` | Não foi possível mudar a versão. Tente novamente. | We couldn't change the version. Please try again. | No se pudo cambiar la versión. Inténtalo de nuevo. |
| `dashboardChecklistCurrentVersion` | Versão atual: {{version}} | Current version: {{version}} | Versión actual: {{version}} |

`{{count}}` e `{{newCount}}` vêm do catálogo carregado (nunca fixos no texto), para continuarem certos se a quantidade de perguntas mudar. `{{version}}` recebe o rótulo traduzido da versão. Rótulos para `UserCustom` e `TemplateCustom` (selo do cartão de um checklist do editor) ficam para o `EditorChecklist`.

Revisar com o `redator` também `dashboardTitle`/`dashboardSubtitle` da landing e textos de ajuda (`pages/info/help`) que falem em "ferramentas".

## 7. Testes

| Arquivo | Cenários |
|---|---|
| `checklist-version-selector.component.spec.ts` | Renderiza só as versões oferecidas; marca a atual; `Minimal` (0) marcada corretamente (Regra do 0); opção menor desabilitada com dica quando há respostas numa versão maior; emite a versão pedida; navegação por setas; `aria-*` e `title` vindos de i18n |
| `dashboard-page.component.spec.ts` | Título "Checklists"; cartão sem `role="link"`; CTA é `<button>`; subida com confirmação aceita e recusada; erro no `PUT` restaura o seletor; selo `51 / 191 (27%)` após subir; "Iniciar novo" envia a versão marcada; leitura em voz alta inclui a versão |
| `checklist-session.service.spec.ts` | `startNew(versionType)` e `upgradeVersion` (local e nuvem), recusando descida |
| `ui-behavior` (spec do config) | `offered` padrão `[0, 1]`; `UserCustom`, `TemplateCustom` ou valor fora do enum são rejeitados no build |
| E2E (`qa`) | Visitante: escolhe Completa, responde, exporta PDF com 191 perguntas. Logado: checklist Mínimo concluído, sobe para Completa, progresso 51/191, link compartilhado mostra a Completa. Celular 360 px e iPhone (PWA) |

## 8. Critério de aceite

- O painel mostra a seção "Checklists" com o seletor Mínima/Completa nas 3 culturas.
- Quem já tinha checklist continua na Mínima, com as mesmas respostas e o mesmo progresso, até escolher subir.
- Subir para a Completa mantém todas as respostas e mostra as 140 perguntas novas sem resposta em todos os modos, na exportação e no link.
- Nenhuma tela oferece descer de versão sem iniciar novo.
- `check:i18n`, `test:ci`, `build:prod` e os testes do backend verdes; `ux` (se o PO aprovar) e `qa` aprovados.
