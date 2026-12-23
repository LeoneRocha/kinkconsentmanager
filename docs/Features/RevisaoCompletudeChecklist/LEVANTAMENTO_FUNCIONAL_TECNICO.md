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
- `PERGUNTAS_FALTANTES.md` — as 135 perguntas faltantes (depois das fusões), prontas para implementar, com rótulo e tooltip em pt-BR, en-US e es-ES
- `ITENS_EXCLUIDOS.md` — os 10 itens retirados, com os termos originais e o motivo
- `consolidada/` — consolidação das 51 perguntas atuais com as três fontes: [catálogo consolidado](./consolidada/CATALOGO_CONSOLIDADO.md) (186 perguntas em formato de implementação: IDs, valores de enum, rótulo, tooltip e opções nas 3 culturas) e [rastreabilidade](./consolidada/RASTREABILIDADE_FONTES.md) (os 710 itens das fontes, cada um com destino; só os 10 excluídos ficam fora)
- `fontes/` — perguntas extraídas de cada site, no idioma original
- `traducoes/` — traduções das extrações (en → pt-BR/es-ES e pt-BR → en-US/es-ES)

---

## 1. Visão geral e rastreabilidade com o pedido

Hoje o checklist tem **51 perguntas em 9 grupos** (catálogo `3.0`). Comparado às listas de referência da comunidade, faltam práticas comuns (atos sexuais básicos, exibicionismo, fotos e vídeos, protocolos D/s) e muitos nichos. Ao mesmo tempo, uma lista de 190 perguntas cansa quem quer só o essencial. O KinkList BR resolve isso com duas listas, "simples" e "completa"; esta feature traz a mesma ideia para o produto como **tipos de versão do checklist**.

| Pedido de negócio | Especificação adotada | Onde é garantido |
|---|---|---|
| Revisar o checklist e completar com as perguntas que faltam | Extração das três referências, tradução e matriz de cobertura item a item | `fontes/`, `traducoes/`, `MATRIZ_COBERTURA.md` |
| Consolidar as três fontes com o que existe hoje, sem perder nenhuma pergunta não excluída | Catálogo consolidado de 186 perguntas e rastreabilidade item a item dos 710 itens das fontes, conferidos por script: 0 sem destino | `consolidada/` |
| Um `.md` por site com as perguntas no idioma original | Três arquivos gerados por script a partir do HTML/MD de cada site, sem edição manual | `fontes/FONTE_*.md` |
| Outros arquivos com as traduções | Um arquivo por site, nas duas culturas que faltam ao original | `traducoes/TRADUCAO_*.md` |
| O checklist passa a ter tipos de versão, e isso é um enumerado | Enum congelado `ChecklistVersionType`: `Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3`, no campo único `versionType`, gravado **uma vez por arquivo de catálogo** e uma vez por checklist; as perguntas não têm o campo | C# `Domain/Enums/` + TS `core/models/enums/` |
| A primeira etapa: as perguntas de hoje viram a versão mínima | `checklist-v1.json` passa a ser o catálogo da Mínima, com `versionType: 0` na raiz; nada muda nas 51 perguntas (texto, UID, ordem) | Etapa 1 (`RC-W1`) |
| "Ferramentas" vira a seção de checklists do painel, com a escolha entre Mínima e Completa | Seção "Checklists" no `/dashboard` com um cartão por edição (Checklist Mínimo e Checklist Completo); versões oferecidas por configuração | Etapa 6 ([ETAPA_FINAL_PAINEL_CHECKLISTS.md](./ETAPA_FINAL_PAINEL_CHECKLISTS.md)) |
| Todas as perguntas novas formam a versão completa | Arquivo de catálogo próprio da Completa, `checklist-v1-complete.json`, com `versionType: 1` na raiz: as 51 da Mínima, com os mesmos UIDs, mais as 135 novas | Etapas 3 e 5 |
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

> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. O campo aparece uma vez na raiz do arquivo e uma vez no checklist respondido, nunca repetido por pergunta.

Há **um enum** (`ChecklistVersionType`) e **um nome de campo** (`versionType`). O campo aparece **uma vez** em cada lugar, nunca repetido por pergunta (decisão do PO, 20/12/2026):

| Onde | Campo | O que responde |
|---|---|---|
| Raiz do arquivo de catálogo | `versionType` | Que versão esse arquivo descreve |
| Checklist respondido (banco, rascunho, JSON, link) | `versionType` | Que versão a pessoa escolheu e, portanto, que arquivo de catálogo ele usa |

**Cada versão é um arquivo de catálogo:**

| Valor | Nome | Arquivo de catálogo | Conteúdo |
|---|---|---|---|
| 0 | `Minimal` | `assets/schemas/checklist-v1.json` | As 51 perguntas de hoje. Todo checklist já salvo usa este arquivo |
| 1 | `Complete` | `assets/schemas/checklist-v1-complete.json` (criado na Etapa 3) | As 51 da Mínima, com os mesmos `id`, UID e `languageStringKey`, mais as perguntas novas |
| 2 | `UserCustom` | `ChecklistTemplate.SchemaJson` (`EditorChecklist`) | Modelo montado pela pessoa |
| 3 | `TemplateCustom` | `ChecklistTemplate.SchemaJson` (`EditorChecklist`) | Modelo de prática do Admin (ex.: Shibari) |

```mermaid
flowchart LR
    M["checklist-v1.json<br/>versionType 0 · 51 perguntas"] -->|mesmos UIDs| C["checklist-v1-complete.json<br/>versionType 1 · 51 + novas"]
    U["SchemaJson<br/>versionType 2"]
    T["SchemaJson<br/>versionType 3"]
```

**Regras:**
- O checklist carrega o catálogo do seu `versionType`. Não existe filtro por pergunta: tudo o que está no arquivo aparece e conta no progresso.
- As perguntas comuns à Mínima e à Completa são idênticas nos dois arquivos (`id`, `questionUid`, `groupUid`, `optionUid`, `languageStringKey`, `order`). Por isso subir de Mínima para Completa mantém as respostas. O `catalog:uids -- --check` confere essa igualdade.
- As traduções são compartilhadas: os dois arquivos usam as mesmas chaves em `i18n/questions/`.
- O backend embute uma cópia de cada arquivo, gerada pelo `catalog:uids`.
- O registro "versão → arquivo" fica num helper único em BE e FE. A regra nunca compara valores com `<` ou `<=`.
- **Um arquivo por versão ou modelo, sempre.** Haverá vários modelos diferentes no futuro (motivo do PO para esta regra). Por isso, nada de outra versão ou modelo entra no `checklist-v1.json`, que fica só com a Mínima. Um modelo novo é um arquivo novo, ou um `SchemaJson` novo no caso do editor, com o seu `versionType` na raiz. Ele é ligado ao sistema só por uma linha nova no registro "versão → arquivo", sem mexer nos catálogos que já existem.

## 4. Decisões (`RC-D01` a `RC-D16`)

| ID | Decisão | Escopo |
|---|---|---|
| **RC-D01** | **Enum novo `ChecklistVersionType` congelado, base 0:** `Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3`. Mesmos valores em C# (`byte`) e TS (`enum` regular, não `const enum`). Valor novo só no fim. Regra do 0: ausência é testada com `null`/`undefined`, nunca com falsy. | BE + FE |
| **RC-D02** | **Um campo só: `versionType`.** O mesmo nome vale na raiz do catálogo e no checklist, uma vez em cada; as perguntas não têm o campo (decisão do PO, 20/12/2026). Ele não se confunde com `schemaVersion` (catálogo), `formatVersion` (respostas e rascunho) nem com `Version` (token de concorrência de `UserKinkCheclist`). Na tela, o texto é "edição do checklist", com os rótulos Mínima e Completa (`RC-D19`). | BE + FE |
| **RC-D03** | **Completa contém a Mínima.** O arquivo da Completa repete as 51 perguntas da Mínima com os mesmos UIDs. Os tipos `UserCustom` e `TemplateCustom` não fazem parte dessa hierarquia (seção 3). | Catálogo |
| **RC-D04** | **Catálogo `3.1`: um arquivo por versão.** `versionType` fica na raiz do arquivo, ao lado de `schemaVersion`, e nenhuma pergunta o repete. O leitor aceita `3.0` sem o campo e o trata como `Minimal`. Os arquivos base só aceitam `Minimal` ou `Complete`; `UserCustom`/`TemplateCustom` só em modelos do editor. O regex de versão (`^\d+\.\d+(\.\d+)?$`) já aceita `3.1`; `supersedes` passa a listar `3.0`. | BE + FE |
| **RC-D05** | **As 51 perguntas de hoje são a Mínima.** `checklist-v1.json` recebe `versionType: 0` na raiz. Nenhum UID, ID, `languageStringKey`, ordem ou texto muda na Etapa 1; o golden `id -> uid` não muda. As 135 perguntas novas entram só no arquivo da Completa. | Catálogo |
| **RC-D06** | **Checklists já salvos ficam na Mínima.** Coluna `UserKinkCheclists.VersionType smallint NOT NULL DEFAULT 0`; rascunho local, JSON importado e cache de link sem o campo são lidos como `Minimal`. Não há backfill de dados: o `DEFAULT` da migration resolve o banco. No `PUT`, `versionType` ausente preserva o valor já salvo, para que um app antigo não rebaixe nem tenha o save recusado. | BE + FE |
| **RC-D07** | **Só subir de Mínima para Completa.** Mantém todas as respostas; as perguntas novas começam sem resposta. Completa → Mínima não é oferecido (Q1). Checklists `UserCustom`/`TemplateCustom` nunca trocam de tipo. | FE + BE |
| **RC-D08** | **Progresso e conclusão por versão.** Contagem de respondidas, barra de progresso, status `Completed` e validação de conclusão consideram só as perguntas da versão do checklist. Um checklist Mínimo já concluído continua concluído. Ao subir de versão, volta a `InProgress` se houver pergunta nova sem resposta. | FE + BE |
| **RC-D09** | **Exportação e link mostram a versão do checklist.** PNG, PDF, XLSX, CSV, impressão e `/checklist/shared/:token` listam só as perguntas da versão e mostram o rótulo da versão. O layout Classic não muda (`R-GOV-CLASSIC-LAYOUT`): só entra o rótulo, se aprovado. | FE + BE |
| **RC-D10** | **Edição padrão: Mínima.** Checklist sem `versionType` é Mínimo. No painel, cada edição tem seu cartão e a pessoa escolhe clicando em "Começar" no cartão que quiser (Q2 decide se a Completa ganha destaque). | FE + BE |
| **RC-D11** | **Visitante também escolhe a versão.** A versão vale no modo local, sem conta, como o resto do checklist. | FE |
| **RC-D12** | **Pré-preenchimento do perfil não muda.** As 6 perguntas `profileEligible` são todas Mínimas e continuam valendo em qualquer versão. | FE + BE |
| **RC-D13** | **Conteúdo novo segue `R-GOV-SCHEMA`.** Pergunta nova entra com UID gerado por `npm.cmd run catalog:uids`, chaves i18n nas 3 culturas, revisão do `redator` e `schema-integrity.spec.ts` verde. O golden só cresce. | FE + BE |
| **RC-D14** | **Política de conteúdo.** Itens envolvendo menor, crime ou ausência real de consentimento não entram; itens ⚠️ dependem do PO ([matriz, seções 3 e 9](./MATRIZ_COBERTURA.md)). | Produto |
| **RC-D15** | **LGPD (`R-GOV-ACCOUNT-DELETION`).** Nenhuma tabela, cache ou chave local nova: a coluna fica na linha de `UserKinkCheclists`, que já é apagada na exclusão de conta. A regressão de `UserKinkRepositoryTests` ganha a asserção de que a coluna não sobrevive. | BE |
| **RC-D17** | **"Ferramentas" vira "Checklists"** no painel (só textos). | FE |
| **RC-D18** | **Um cartão por edição** (decisão do PO, 20/12/2026): Mínima e Completa, vindas de `checklistVersions.offered` em `ui-behavior.json` (padrão `[0, 1]`). `UserCustom` e `TemplateCustom` não entram nessa lista: um checklist desses tipos nasce do editor e terá cartão próprio. | FE |
| **RC-D19** | **Na tela é "edição", nem "modo" nem "versão"** (decisão do PO, 20/12/2026). "Modo" já nomeia Rápido, Guiado, Clássico e Visão Completa, e "versão" se confunde com a do app e a do catálogo. Os cartões são "Checklist Mínimo" e "Checklist Completo" (en-US *Minimal/Complete checklist*, es-ES *Checklist Mínimo/Completo*). O campo no código continua `versionType`. | FE |
| **RC-D20** | **O cartão deixa de ser todo clicável** (`role="link"`), porque tem botões dentro (ouvir, Continuar, Iniciar novo, Passar para a Completa): elemento interativo dentro de outro. Cada ação vira `<button>`. | FE |
| **RC-D21** | **Trocar de versão no painel segue `RC-D07`:** subir mantém respostas; para usar uma versão menor, inicia-se um novo preenchimento já com a versão escolhida. | FE + BE |
| **RC-D22** | **`UserCustom` e `TemplateCustom` reservados agora, usados depois.** Entram no enum na Etapa 1 (valores congelados), mas a API recusa esses valores no `PUT`/`start-new` do checklist base até o `EditorChecklist` existir (`Validation.Checklist.VersionType.Invalid`). O tipo do checklist vem do modelo usado: `ChecklistTemplateType.UserCustom` → `UserCustom`; `PracticeTemplate` → `TemplateCustom`; `BaseTemplate` → `Minimal` ou `Complete`, escolhido pela pessoa. | BE + FE |
| **RC-D16** | **Compatibilidade com o `EditorChecklist`.** `ChecklistTemplate.SchemaJson` segue o formato do catálogo, com `versionType` na raiz (`UserCustom` ou `TemplateCustom`). Perguntas copiadas do catálogo base mantêm o UID de origem. | BE + FE |

## 5. Regras de negócio

| ID | Regra |
|---|---|
| RN-01 | Todo checklist tem uma versão. Checklist criado antes desta feature é Mínimo. |
| RN-02 | Trocar idioma, tema ou modo de preenchimento não muda a versão nem apaga respostas. |
| RN-03 | Subir de versão nunca apaga resposta. Perguntas novas ficam sem resposta e sem badge de pré-preenchimento. |
| RN-04 | O progresso mostrado é sempre da versão atual (ex.: "51 de 186" na Completa). |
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
| Conclusão | `IChecklistCompletionService` / `ChecklistCompletionValidator` | Conta as perguntas do catálogo da versão do checklist |
| Catálogo | `Infrastructure/Schemas/checklist-v1.json` (+ `checklist-v1-complete.json` na Etapa 3) + `ChecklistSchemaCatalog.cs` | Um catálogo por versão, escolhido pelo `versionType` do checklist; lê `versionType` da raiz (ausência = `Minimal`); recusa `UserCustom`/`TemplateCustom` nos arquivos base |
| Cache de link | `Infrastructure/Caching/SharedChecklistCacheEntry.cs` | Guarda `VersionType`; entrada antiga sem o campo = `Minimal` |
| Exclusão de conta | `UserKinkRepositoryTests` | Asserção de regressão (RC-D15) |

### 6.2 Frontend (`frontend/`)

| Área | Arquivo / símbolo | Mudança |
|---|---|---|
| Enum | `core/models/enums/checklist-version-type.ts` (novo) + `index.ts` | Mesmo enum do backend |
| Catálogo | `core/models/checklist-schema.model.ts` (raiz do catálogo) | `readonly versionType: ChecklistVersionType` na raiz; `ItemDefinition` não muda |
| Leitura do catálogo | `core/services/checklist-catalog.service.ts` + adapters | Ausência = `Minimal`; helper puro em `core/utils/checklist-version.helper.ts` com o registro versão → arquivo de catálogo |
| Respostas e rascunho | `core/models/checklist-answer.model.ts` (`ChecklistDraft`) | `readonly versionType?: ChecklistVersionType` (opcional na leitura, sempre gravado na escrita) |
| Estado | `core/services/checklist-state.service.ts` | Signal `versionType`; o progresso conta as perguntas do catálogo carregado |
| Persistência | `checklist-local-autosave`, `checklist-cloud-autosave`, `checklist-cloud-api`, `checklist-answers-payload` | Ler e gravar `versionType` |
| Importação/exportação JSON | `features/export/services/json-draft.service.ts` | Aceita ausência (= Mínima), recusa valor desconhecido |
| Link público | `shared-checklist-api.service.ts` + `shared-checklist-page` | Usa a versão do DTO para escolher o catálogo |
| UI (Etapa 4) | Modos de preenchimento, prévia de exportação, link | Catálogo e progresso da versão, rótulo da versão |
| Painel (Etapa 6) | `features/dashboard/pages/dashboard-page` + componente novo `checklist-edition-card` | Seção "Checklists", um cartão por edição, subida com confirmação |
| Configuração (Etapa 6) | `core/config/ui-behavior.json` | `checklistVersions.offered` (padrão `[0, 1]`: Mínima e Completa) |
| i18n (Etapas 4 e 6) | `assets/i18n/pages/dashboard/*`, `common/ui/*` | Textos listados em [ETAPA_FINAL_PAINEL_CHECKLISTS.md](./ETAPA_FINAL_PAINEL_CHECKLISTS.md#6-textos-i18n-pagesdashboard), nas 3 culturas |

## 7. Etapas

| Etapa | Onda | Tema | Entrega visível |
|---|---|---|---|
| 0 | RC-W0 | Levantamento, extração das fontes, traduções e matriz | Esta pasta |
| **1** | **RC-W1** | **Versão Mínima: enum, `versionType: 0` na raiz de `checklist-v1.json` e nos checklists salvos** | Nenhuma mudança de tela; contrato pronto |
| 2 | RC-W2 | Revisão das 51 perguntas atuais (texto, tooltip, opções 🔀 da matriz, seção 5) | Textos e opções revisados nas 3 culturas |
| 3 | RC-W3 | Conteúdo da Completa, lote 1: 37 práticas comuns + grupos novos no arquivo novo `checklist-v1-complete.json` | Catálogo com parte da Completa, ainda sem escolha na tela |
| 4 | RC-W4 | Preenchimento, progresso, exportação e link respeitando a versão; serviço de subida | Nada visível enquanto tudo é Mínimo |
| 5 | RC-W5 | Conteúdo da Completa, lote 2: 98 nichos no arquivo da Completa (⚠️ aprovados) | Catálogo completo, ainda sem escolha na tela |
| **6** | **RC-W6** | **Etapa final: seção "Checklists" no painel com um cartão Mínimo e um Completo** ([detalhe](./ETAPA_FINAL_PAINEL_CHECKLISTS.md)) | **A pessoa escolhe a edição pelo cartão** |
| 7 | RC-W7 | QA, documentação viva (README, ARCHITECTURE, PROJECT_GUIDELINES) | Feature fechada |

As Etapas 1 a 5 podem ir para produção uma a uma: nenhuma delas oferece versão nova na tela, e todo checklist continua Mínimo. A Etapa 6 é a disponibilização: só ela mostra a escolha Mínima/Completa.

## 8. Perguntas em aberto para o PO

| ID | Pergunta | Proposta |
|---|---|---|
| Q1 | Permitir descer de versão? Se sim, as respostas das perguntas que somem ficam guardadas (escondidas) ou são apagadas? | ✅ Decidido em 22/12/2026: **não descer** (Completa → Mínima continua recusado) |
| Q2 | Depois da Etapa 6, qual versão um checklist novo usa por padrão? | ✅ Decidido em 22/12/2026: **sem padrão único; o usuário escolhe**. Quem está na Mínima pode continuar nela ou **migrar** para a Completa: as respostas são mantidas, as perguntas novas aparecem e um aviso de confirmação diz que **não poderá voltar para a Mínima**. Ou pode **iniciar direto na Completa** (novo checklist): um aviso de confirmação diz que o progresso e as respostas da Mínima atual **serão perdidos**. |
| Q3 | A versão Completa é paga? | Não; o plano continua limitando quantidade de checklists e links, não perguntas |
| Q4 | Itens ⚠️ da matriz (seção 9) | ✅ Decidido em 20/12/2026: os 15 seguem com redação de segurança; os 10 ⛔ saem em definitivo |
| Q5 | Gênero das pessoas parceiras e Stag/Vixen/FLR/24-7: perfil ou fora do produto? | Perfil, em feature própria |
| Q6 | Os grupos novos (`grp_sexual_acts`, `grp_group_exhibition`, `grp_roleplay_scenes`, `grp_body_fluids`, `grp_attraction_fantasy`) entram depois dos 9 de hoje, ou intercalados por tema? | ✅ Decidido em 22/12/2026: na Completa, múltipla escolha primeiro (como hoje) e grupos de escala em ordem alfabética pt-BR convertida para `order` numérico; a Mínima mantém o `order` de hoje. Complemento do PO (22/12/2026): campo `orderLanguage` por grupo no arquivo de idioma, nas duas edições; vale `orderLanguage` se definido, senão `order`; `UserCustom` usa só `order` (tabela e regra no `PLANO_IMPLEMENTACAO.md`, Etapa 3) |

## 9. Riscos

| Risco | Mitigação |
|---|---|
| Valor 0 (`Minimal`) tratado como ausente em algum `if (value)` | Testes com `Minimal` explícito em todo caminho; revisão do `revisor` busca checagens falsy |
| App antigo (cache do navegador) salvando um checklist Completo | O app antigo não envia `versionType`; o servidor preserva o valor salvo (RC-D06). O `PUT` hoje substitui as respostas (RC-12). **Mesclar** (decisão do PO, 22/12/2026): num `PUT` **sem** `versionType` (app antigo) para um checklist salvo como `Complete`, o servidor mantém as respostas salvas das perguntas que não são da Mínima e aplica só as respostas enviadas para as perguntas da Mínima. Um `PUT` **com** `versionType` (app atual) continua substituindo tudo, como hoje. Implementado antes da Etapa 3 (RC-61). |
| Checklist Completo longo demais | Avaliar na Etapa 5 converter 🟪 em opções; modos Rápido e Guiado já paginam |
| Texto de prática sensível mal escrito | Revisão do `redator` e do PO em todo item novo; política de exclusão |
| Exportação Classic quebrar com muitas perguntas | Testes de `pdf-classic-layout.builder.spec.ts` com catálogo Completo; layout não muda sem aprovação |
