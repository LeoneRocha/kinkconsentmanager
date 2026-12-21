# Levantamento Funcional e Técnico — Revisão e Completude do Checklist (versões Mínima e Completa)

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist`  
**Data:** 20/12/2026 · **Versão do documento:** 1.0  
**Base entregue:** [`EnumeradoresChecklist`](../done/EnumeradoresChecklist/LEVANTAMENTO_E_PLANO.md) (catálogo `3.0`, enums congelados) · [`ChecklistDinamicoPreparacao`](../done/ChecklistDinamicoPreparacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (UIDs, respostas por `questionUid`, pré-preenchimento do perfil)  
**Feature relacionada:** [`EditorChecklist`](../EditorChecklist/LEVANTAMENTO_FUNCIONAL_TECNICO.md) (modelos no banco; precisa carregar o campo novo desta feature)

**Documentos irmãos (mesma pasta):**
- `PLANO_IMPLEMENTACAO.md` — o que muda no backend, no frontend e nos testes, etapa por etapa
- `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` — ondas `RC-W0` a `RC-W6` e itens `RC-01` em diante
- `MATRIZ_COBERTURA.md` — destino de cada item das fontes: Mínima, Completa, opção, perfil ou exclusão
- `ETAPA_FINAL_PAINEL_CHECKLISTS.md` — etapa final: seção "Checklists" no painel com a escolha Mínima/Completa e disponibilização
- `PERGUNTAS_FALTANTES.md` — as 140 perguntas faltantes, prontas para implementar, com rótulo e tooltip em pt-BR, en-US e es-ES
- `ITENS_EXCLUIDOS.md` — os 10 itens retirados, com os termos originais e o motivo
- `consolidada/` — consolidação das 51 perguntas atuais com as três fontes: [catálogo consolidado](./consolidada/CATALOGO_CONSOLIDADO.md) (191 perguntas em formato de implementação: IDs, valores de enum, rótulo, tooltip e opções nas 3 culturas) e [rastreabilidade](./consolidada/RASTREABILIDADE_FONTES.md) (os 710 itens das fontes, cada um com destino; só os 10 excluídos ficam fora)
- `fontes/` — perguntas extraídas de cada site, no idioma original
- `traducoes/` — traduções das extrações (en → pt-BR/es-ES e pt-BR → en-US/es-ES)

---

## 1. Visão geral e rastreabilidade com o pedido

Hoje o checklist tem **51 perguntas em 9 grupos** (catálogo `3.0`). Comparado às listas de referência da comunidade, faltam práticas comuns (atos sexuais básicos, exibicionismo, fotos e vídeos, protocolos D/s) e muitos nichos. Ao mesmo tempo, uma lista de 190 perguntas cansa quem quer só o essencial. O KinkList BR resolve isso com duas listas, "simples" e "completa"; esta feature traz a mesma ideia para o produto como **tipos de versão do checklist**.

| Pedido de negócio | Especificação adotada | Onde é garantido |
|---|---|---|
| Revisar o checklist e completar com as perguntas que faltam | Extração das três referências, tradução e matriz de cobertura item a item | `fontes/`, `traducoes/`, `MATRIZ_COBERTURA.md` |
| Consolidar as três fontes com o que existe hoje, sem perder nenhuma pergunta não excluída | Catálogo consolidado de 191 perguntas e rastreabilidade item a item dos 710 itens das fontes, conferidos por script: 0 sem destino | `consolidada/` |
| Um `.md` por site com as perguntas no idioma original | Três arquivos gerados por script a partir do HTML/MD de cada site, sem edição manual | `fontes/FONTE_*.md` |
| Outros arquivos com as traduções | Um arquivo por site, nas duas culturas que faltam ao original | `traducoes/TRADUCAO_*.md` |
| O checklist passa a ter tipos de versão, e isso é um enumerado | Enum congelado `ChecklistVersionType`: `Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3`, no campo único `versionType` (pergunta e checklist) | C# `Domain/Enums/` + TS `core/models/enums/` |
| A primeira etapa: as perguntas de hoje viram a versão mínima | As 51 perguntas recebem `versionType = 0` (`Minimal`); nada muda no texto, UID ou ordem | Etapa 1 (`RC-W1`) |
| "Ferramentas" vira a seção de checklists do painel, com a escolha entre Mínima e Completa | Seção "Checklists" no `/dashboard` com seletor "Versão do checklist"; versões oferecidas por configuração | Etapa 6 ([ETAPA_FINAL_PAINEL_CHECKLISTS.md](./ETAPA_FINAL_PAINEL_CHECKLISTS.md)) |
| Todas as perguntas novas formam a versão completa | As 140 perguntas faltantes entram com `versionType = 1` (`Complete`) | Etapas 3 e 5 |
| Os tipos `userCustom` e `templateCustom` | Valores 2 e 3 do mesmo enum, reservados para checklists e perguntas criados no `EditorChecklist` | `RC-D22` |
| Os checklists já salvos ficam na versão mínima | Checklist sem `versionType` (banco, rascunho local, JSON importado, link) é lido como `Minimal` | Migration com `DEFAULT 0` + leitura explícita de ausência |

## 2. Fontes analisadas

| Site | Arquivo lido | Idioma | Categorias | Itens | Escala do site | Extração |
|---|---|---|---|---|---|---|
| [KinkList (Goctionni) v1.0.2](https://goctionni.github.io/KinkList/v1.0.2.html) | `<textarea id="Kinks">` do HTML | en | 16 | 115 | Favorite, Like, Okay, Maybe, No | [fonte](./fontes/FONTE_KINKLIST_GOCTIONNI_EN.md) · [tradução](./traducoes/TRADUCAO_KINKLIST_GOCTIONNI.md) |
| [KinkSheet](https://kinksheet.com/) | `<textarea id="Kinks">` do HTML (descrições após `:::`) | en | 16 | 147 | Favorite, Like, Interested, No | [fonte](./fontes/FONTE_KINKSHEET_EN.md) · [tradução](./traducoes/TRADUCAO_KINKSHEET.md) |
| [KinkList BR (HerrKrieg)](https://herrkrieg.github.io/KinkListBR/) | `Listas/simples.md` e `Listas/completa.md` | pt-BR | 10 | 117 (simples) · 331 (completa) | Adoro, Aproveito, Aceito, Tolero, Limite Rígido | [fonte](./fontes/FONTE_KINKLIST_BR_PT.md) · [tradução](./traducoes/TRADUCAO_KINKLIST_BR.md) |

Observações das fontes:

- O KinkSheet é um fork do KinkList: as categorias se repetem, com mais itens e descrições curtas.
- O KinkList BR foi a base dos enums de perfil já entregues (`ProfileRelationshipTypeKindType`, `ProfileLocationKindType` e `ProfileInterestCategoryKindType` repetem suas categorias). Por isso as categorias "Tipo de Relacionamento" e "Locais" vão para o perfil, não para o checklist.
- As três escalas das fontes têm 4 ou 5 níveis. A escala do produto (6 níveis, com *Não se aplica*) não muda.
- Há itens que o produto não aceita (menores, crimes, ausência real de consentimento). A política está na [matriz, seção 3](./MATRIZ_COBERTURA.md#3-política-de-exclusão).

## 3. Conceito: versão do checklist

Há **um enum** (`ChecklistVersionType`) e **um nome de campo** (`versionType`), usado em dois lugares:

| Onde | Campo | O que responde |
|---|---|---|
| Pergunta do catálogo (e grupo, por derivação) | `versionType` | De que versão a pergunta faz parte |
| Checklist respondido (banco, rascunho, JSON, link) | `versionType` | Que versão a pessoa escolheu para esse checklist |

| Valor | Nome | Na pergunta | No checklist |
|---|---|---|---|
| 0 | `Minimal` | As 51 perguntas de hoje | Versão mínima; **todo checklist já salvo** |
| 1 | `Complete` | As 140 perguntas novas | Versão completa (Mínima + Completa) |
| 2 | `UserCustom` | Pergunta criada pela pessoa no editor | Checklist montado pela pessoa (modelo próprio) |
| 3 | `TemplateCustom` | Pergunta criada pelo Admin num modelo de prática | Checklist respondido a partir de um modelo de prática (ex.: Shibari) |

```mermaid
flowchart LR
    M["Minimal (0)<br/>51 perguntas de hoje"] --> C["Complete (1)<br/>51 + 140 = 191 perguntas"]
    U["UserCustom (2)<br/>modelo da pessoa"]
    T["TemplateCustom (3)<br/>modelo de prática"]
```

**Regra de visibilidade** (pergunta aparece no checklist):

| `versionType` do checklist | Perguntas que aparecem |
|---|---|
| `Minimal` | `versionType` da pergunta = `Minimal` |
| `Complete` | `versionType` da pergunta = `Minimal` ou `Complete` |
| `UserCustom` / `TemplateCustom` | Todas as perguntas do próprio modelo (`ChecklistTemplate.SchemaJson`), qualquer que seja o `versionType` delas (as copiadas do catálogo base mantêm `Minimal`/`Complete`) |

Como `UserCustom` e `TemplateCustom` não são "maiores" que `Complete`, a regra **nunca** compara valores com `<` ou `<=`: ela usa a tabela acima (helper único em BE e FE).

## 4. Decisões (`RC-D01` a `RC-D16`)

| ID | Decisão | Escopo |
|---|---|---|
| **RC-D01** | **Enum novo `ChecklistVersionType` congelado, base 0:** `Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3`. Mesmos valores em C# (`byte`) e TS (`enum` regular, não `const enum`). Valor novo só no fim. Regra do 0: ausência é testada com `null`/`undefined`, nunca com falsy. | BE + FE |
| **RC-D02** | **Um campo só: `versionType`.** O mesmo nome vale na pergunta e no checklist (decisão do PO, 20/12/2026). Ele não se confunde com `schemaVersion` (catálogo), `formatVersion` (respostas e rascunho) nem com `Version` (token de concorrência de `UserKinkCheclist`). Na tela, o texto é "versão do checklist", com os rótulos Mínima e Completa. | BE + FE |
| **RC-D03** | **Completa contém a Mínima.** Não existe pergunta "só da Mínima". Os tipos `UserCustom` e `TemplateCustom` não fazem parte dessa hierarquia (seção 3). | Catálogo |
| **RC-D04** | **Catálogo `3.1`.** `versionType` passa a ser gravado em toda pergunta. O leitor aceita `3.0` sem o campo e trata a ausência como `Minimal`. No catálogo base só são aceitos `Minimal` e `Complete`; `UserCustom`/`TemplateCustom` só em modelos do editor. O regex de versão (`^\d+\.\d+(\.\d+)?$`) já aceita `3.1`; `supersedes` passa a listar `3.0`. | BE + FE |
| **RC-D05** | **As 51 perguntas de hoje são a Mínima.** Recebem `versionType: 0` explícito. Nenhum UID, ID, `languageStringKey`, ordem ou texto muda na Etapa 1; o golden `id -> uid` não muda. As 140 perguntas novas entram com `versionType: 1`. | Catálogo |
| **RC-D06** | **Checklists já salvos ficam na Mínima.** Coluna `UserKinkCheclists.VersionType smallint NOT NULL DEFAULT 0`; rascunho local, JSON importado e cache de link sem o campo são lidos como `Minimal`. Não há backfill de dados: o `DEFAULT` da migration resolve o banco. No `PUT`, `versionType` ausente preserva o valor já salvo, para que um app antigo não rebaixe nem tenha o save recusado. | BE + FE |
| **RC-D07** | **Só subir de Mínima para Completa.** Mantém todas as respostas; as perguntas novas começam sem resposta. Completa → Mínima não é oferecido (Q1). Checklists `UserCustom`/`TemplateCustom` nunca trocam de tipo. | FE + BE |
| **RC-D08** | **Progresso e conclusão por versão.** Contagem de respondidas, barra de progresso, status `Completed` e validação de conclusão consideram só as perguntas da versão do checklist. Um checklist Mínimo já concluído continua concluído. Ao subir de versão, volta a `InProgress` se houver pergunta nova sem resposta. | FE + BE |
| **RC-D09** | **Exportação e link mostram a versão do checklist.** PNG, PDF, XLSX, CSV, impressão e `/checklist/shared/:token` listam só as perguntas da versão e mostram o rótulo da versão. O layout Classic não muda (`R-GOV-CLASSIC-LAYOUT`): só entra o rótulo, se aprovado. | FE + BE |
| **RC-D10** | **Versão padrão de um checklist novo: Mínima.** É a opção já marcada no seletor do painel quando não há preenchimento (Q2 decide se muda). | FE + BE |
| **RC-D11** | **Visitante também escolhe a versão.** A versão vale no modo local, sem conta, como o resto do checklist. | FE |
| **RC-D12** | **Pré-preenchimento do perfil não muda.** As 6 perguntas `profileEligible` são todas Mínimas e continuam valendo em qualquer versão. | FE + BE |
| **RC-D13** | **Conteúdo novo segue `R-GOV-SCHEMA`.** Pergunta nova entra com UID gerado por `npm.cmd run catalog:uids`, chaves i18n nas 3 culturas, revisão do `redator` e `schema-integrity.spec.ts` verde. O golden só cresce. | FE + BE |
| **RC-D14** | **Política de conteúdo.** Itens envolvendo menor, crime ou ausência real de consentimento não entram; itens ⚠️ dependem do PO ([matriz, seções 3 e 9](./MATRIZ_COBERTURA.md)). | Produto |
| **RC-D15** | **LGPD (`R-GOV-ACCOUNT-DELETION`).** Nenhuma tabela, cache ou chave local nova: a coluna fica na linha de `UserKinkCheclists`, que já é apagada na exclusão de conta. A regressão de `UserKinkRepositoryTests` ganha a asserção de que a coluna não sobrevive. | BE |
| **RC-D17** | **"Ferramentas" vira "Checklists"** no painel (só textos). | FE |
| **RC-D18** | **O painel oferece Mínima e Completa.** As versões oferecidas vêm de `checklistVersions.offered` em `ui-behavior.json` (padrão `[0, 1]`). `UserCustom` e `TemplateCustom` não aparecem no seletor: um checklist desses tipos nasce do editor. | FE |
| **RC-D19** | **Na tela é "versão", não "modo".** "Modo" já nomeia Rápido, Guiado, Clássico e Visão Completa. | FE |
| **RC-D20** | **O cartão do checklist deixa de ser todo clicável** (`role="link"`), para o seletor não ficar dentro de outro elemento interativo; o CTA vira `<button>`. | FE |
| **RC-D21** | **Trocar de versão no painel segue `RC-D07`:** subir mantém respostas; para usar uma versão menor, inicia-se um novo preenchimento já com a versão escolhida. | FE + BE |
| **RC-D22** | **`UserCustom` e `TemplateCustom` reservados agora, usados depois.** Entram no enum na Etapa 1 (valores congelados), mas a API recusa esses valores no `PUT`/`start-new` do checklist base até o `EditorChecklist` existir (`Validation.Checklist.VersionType.Invalid`). O tipo do checklist vem do modelo usado: `ChecklistTemplateType.UserCustom` → `UserCustom`; `PracticeTemplate` → `TemplateCustom`; `BaseTemplate` → `Minimal` ou `Complete`, escolhido pela pessoa. | BE + FE |
| **RC-D16** | **Compatibilidade com o `EditorChecklist`.** `ChecklistTemplate.SchemaJson` segue o catálogo e carrega `versionType` por pergunta: as copiadas do base mantêm `Minimal`/`Complete`, as criadas pela pessoa recebem `UserCustom`, as criadas pelo Admin num modelo de prática recebem `TemplateCustom`. | BE + FE |

## 5. Regras de negócio

| ID | Regra |
|---|---|
| RN-01 | Todo checklist tem uma versão. Checklist criado antes desta feature é Mínimo. |
| RN-02 | Trocar idioma, tema ou modo de preenchimento não muda a versão nem apaga respostas. |
| RN-03 | Subir de versão nunca apaga resposta. Perguntas novas ficam sem resposta e sem badge de pré-preenchimento. |
| RN-04 | O progresso mostrado é sempre da versão atual (ex.: "51 de 191" na Completa). |
| RN-05 | O link compartilhado e as exportações mostram a mesma versão salva; quem recebe o link não escolhe versão. |
| RN-06 | Importar um JSON de outra versão mantém a versão do arquivo. Se o arquivo não tiver o campo, é Mínimo. Se tiver um valor desconhecido (de uma versão futura do app), a importação é recusada com a mensagem de arquivo incompatível já existente. |
| RN-07 | No plano free, a versão não muda o limite de um checklist on-line: Iniciar novo continua substituindo o atual (Q3 trata de cobrar versões maiores). |

## 6. Impacto técnico

### 6.1 Backend (`backend/`)

| Área | Arquivo / símbolo | Mudança |
|---|---|---|
| Enum | `Domain/Enums/ChecklistVersionType.cs` (novo) | `Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3` |
| Entidade | `Domain/Entities/UserKinkCheclist.cs` | `public ChecklistVersionType VersionType { get; set; } = ChecklistVersionType.Minimal;` |
| EF | `Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs` | `HasConversion<short>()`, `HasDefaultValue(ChecklistVersionType.Minimal)`, `IsRequired()` |
| Migration | `Infrastructure/Migrations/PostgreSql/` | `AddChecklistVersionType`: coluna `VersionType smallint NOT NULL DEFAULT 0` no schema `kink_consent` |
| DTOs | `Domain/DTOs/Checklists/UserKinkChecklistDtos.cs` | `versionType` em `UpsertUserKinkChecklistRequestDto`, `StartNewUserKinkChecklistRequestDto`, `UserKinkChecklistDto` e `SharedChecklistPublicDto`. Ausente no `PUT` preserva o valor salvo (app antigo não conhece o campo); ausente no primeiro save ou no `start-new` = `Minimal` |
| Validação | `Domain/Validators/Checklists/` | Valor fora do enum é rejeitado (chave nova `Validation.Checklist.VersionType.Invalid` nos 4 `.resx`); descer de versão é rejeitado (`Validation.Checklist.VersionType.Downgrade`) |
| Conclusão | `IChecklistCompletionService` / `ChecklistCompletionValidator` | Conta só as perguntas visíveis pela regra da seção 3 (`ChecklistVersionVisibility.IsVisible`) |
| Catálogo | `Infrastructure/Schemas/checklist-v1.json` + `ChecklistSchemaCatalog.cs` | Lê `versionType` da pergunta; ausência = `Minimal`; recusa `UserCustom`/`TemplateCustom` no catálogo base |
| Cache de link | `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Guarda `VersionType`; entrada antiga sem o campo = `Minimal` |
| Exclusão de conta | `UserKinkRepositoryTests` | Asserção de regressão (RC-D15) |

### 6.2 Frontend (`frontend/`)

| Área | Arquivo / símbolo | Mudança |
|---|---|---|
| Enum | `core/models/enums/checklist-version-type.ts` (novo) + `index.ts` | Mesmo enum do backend |
| Catálogo | `core/models/checklist-schema.model.ts` (`ItemDefinition`) | `readonly versionType: ChecklistVersionType` |
| Leitura do catálogo | `core/services/checklist-catalog.service.ts` + adapters | Ausência = `Minimal`; helper puro `isItemVisibleInChecklist(item, checklistVersionType)` em `core/utils/`, com a tabela da seção 3 |
| Respostas e rascunho | `core/models/checklist-answer.model.ts` (`ChecklistDraft`) | `readonly versionType?: ChecklistVersionType` (opcional na leitura, sempre gravado na escrita) |
| Estado | `core/services/checklist-state.service.ts` | Signal `versionType`; `computed` de perguntas visíveis e progresso por versão |
| Persistência | `checklist-local-autosave`, `checklist-cloud-autosave`, `checklist-cloud-api`, `checklist-answers-payload` | Ler e gravar `versionType` |
| Importação/exportação JSON | `features/export/services/json-draft.service.ts` | Aceita ausência (= Mínima), recusa valor desconhecido |
| Link público | `shared-checklist-api.service.ts` + `shared-checklist-page` | Usa a versão do DTO para filtrar |
| UI (Etapa 4) | Modos de preenchimento, prévia de exportação, link | Filtro e progresso por versão, rótulo da versão |
| Painel (Etapa 6) | `features/dashboard/pages/dashboard-page` + componente novo `checklist-version-selector` | Seção "Checklists", seletor Mínima/Completa, subida com confirmação |
| Configuração (Etapa 6) | `core/config/ui-behavior.json` | `checklistVersions.offered` (padrão `[0, 1]`: Mínima e Completa) |
| i18n (Etapas 4 e 6) | `assets/i18n/pages/dashboard/*`, `common/ui/*` | Textos listados em [ETAPA_FINAL_PAINEL_CHECKLISTS.md](./ETAPA_FINAL_PAINEL_CHECKLISTS.md#6-textos-i18n-pagesdashboard), nas 3 culturas |

## 7. Etapas

| Etapa | Onda | Tema | Entrega visível |
|---|---|---|---|
| 0 | RC-W0 | Levantamento, extração das fontes, traduções e matriz | Esta pasta |
| **1** | **RC-W1** | **Versão Mínima: enum, `versionType: 0` nas 51 perguntas e nos checklists salvos** | Nenhuma mudança de tela; contrato pronto |
| 2 | RC-W2 | Revisão das 51 perguntas atuais (texto, tooltip, opções 🔀 da matriz, seção 5) | Textos e opções revisados nas 3 culturas |
| 3 | RC-W3 | Conteúdo da Completa, lote 1: 37 práticas comuns + grupos novos (`versionType: 1`) | Catálogo com parte da Completa, ainda sem escolha na tela |
| 4 | RC-W4 | Preenchimento, progresso, exportação e link respeitando a versão; serviço de subida | Nada visível enquanto tudo é Mínimo |
| 5 | RC-W5 | Conteúdo da Completa, lote 2: 103 nichos (`versionType: 1`; ⚠️ aprovados) | Catálogo completo, ainda sem escolha na tela |
| **6** | **RC-W6** | **Etapa final: seção "Checklists" no painel com a escolha Mínima/Completa** ([detalhe](./ETAPA_FINAL_PAINEL_CHECKLISTS.md)) | **A pessoa escolhe a versão** |
| 7 | RC-W7 | QA, documentação viva (README, ARCHITECTURE, PROJECT_GUIDELINES) | Feature fechada |

As Etapas 1 a 5 podem ir para produção uma a uma: nenhuma delas oferece versão nova na tela, e todo checklist continua Mínimo. A Etapa 6 é a disponibilização: só ela mostra a escolha Mínima/Completa.

## 8. Perguntas em aberto para o PO

| ID | Pergunta | Proposta |
|---|---|---|
| Q1 | Permitir descer de versão? Se sim, as respostas das perguntas que somem ficam guardadas (escondidas) ou são apagadas? | Não nesta feature. Se entrar depois, guardar escondidas |
| Q2 | Depois da Etapa 6, qual versão um checklist novo usa por padrão? | Mínima, com a Completa a um clique |
| Q3 | A versão Completa é paga? | Não; o plano continua limitando quantidade de checklists e links, não perguntas |
| Q4 | Itens ⚠️ da matriz (seção 9) | ✅ Decidido em 20/12/2026: os 15 seguem com redação de segurança; os 10 ⛔ saem em definitivo |
| Q5 | Gênero das pessoas parceiras e Stag/Vixen/FLR/24-7: perfil ou fora do produto? | Perfil, em feature própria |
| Q6 | Os grupos novos (`grp_sexual_acts`, `grp_group_exhibition`, `grp_roleplay_scenes`, `grp_body_fluids`, `grp_attraction_fantasy`) entram depois dos 9 de hoje, ou intercalados por tema? | Intercalados por tema (só `order` muda; UID e ID não) |

## 9. Riscos

| Risco | Mitigação |
|---|---|
| Valor 0 (`Minimal`) tratado como ausente em algum `if (value)` | Testes com `Minimal` explícito em todo caminho; revisão do `revisor` busca checagens falsy |
| App antigo (cache do navegador) salvando um checklist Completo | O app antigo não envia `versionType`; o servidor preserva o valor salvo (RC-D06). Se o `PUT` substitui o conteúdo inteiro das respostas, as respostas de perguntas que o app antigo não conhece se perdem: verificar na Etapa 1 e, se for o caso, mesclar por `questionUid` no servidor |
| Checklist Completo longo demais | Avaliar na Etapa 5 converter 🟪 em opções; modos Rápido e Guiado já paginam |
| Texto de prática sensível mal escrito | Revisão do `redator` e do PO em todo item novo; política de exclusão |
| Exportação Classic quebrar com muitas perguntas | Testes de `pdf-classic-layout.builder.spec.ts` com catálogo Completo; layout não muda sem aprovação |
