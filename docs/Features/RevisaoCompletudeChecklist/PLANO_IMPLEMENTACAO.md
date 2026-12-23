# Plano de Implementação — Revisão e Completude do Checklist

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist`  
**Data:** 20/12/2026 · **Versão do documento:** 1.0  
**Referências:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) (decisões `RC-D*`, regras `RN-*`) · [MATRIZ_COBERTURA.md](./MATRIZ_COBERTURA.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

**Regras que valem para todas as etapas** (`PROJECT_GUIDELINES.md`): enums base 0 congelados e Regra do 0 (§1.4), `R-GOV-SCHEMA`, i18n nas 3 culturas com `check:i18n`, componentes 4+1 com `OnPush`, testes Jest e NUnit em AAA, `CancellationToken` por último, transações só via estratégia de execução, `R-GOV-ACCOUNT-DELETION` e `R-GOV-GIT` (nada de commit, push ou branch).

Fluxo de agentes por etapa: `arquiteto` → `implementador` → [`ux`, só com aprovação do PO] → `auxiliar` → `qa` (Etapas 4 e 6) → `revisor`.

## Etapa 0 — Consolidação (`RC-W0`, concluída)

Antes de qualquer código, as 51 perguntas atuais e as três fontes foram consolidadas em [consolidada/](./consolidada/). É a **fonte única de conteúdo** das Etapas 2, 3 e 5:

- [CATALOGO_CONSOLIDADO.md](./consolidada/CATALOGO_CONSOLIDADO.md): formato de implementação. Por grupo: `order`, `rolePairId`, título e descrição nas 3 culturas. Por pergunta: `id`, tipo, `versionType`, lote, `allowOtherOption`/`maxLength`/`profileEligible`, rótulo e tooltip em pt-BR/en-US/es-ES e IDs das fontes. Opções com `opt_id` nas 3 culturas. São 186 perguntas (51 `Minimal` + 135 `Complete`) e 52 opções.
- [RASTREABILIDADE_FONTES.md](./consolidada/RASTREABILIDADE_FONTES.md): os 710 itens das fontes (Goctionni 115, KinkSheet 147, KinkList BR 331 + 117) com destino: pergunta, opção ou perfil. Sem destino: 0. Fora do produto: só os 10 de [ITENS_EXCLUIDOS.md](./ITENS_EXCLUIDOS.md).

Regra para as etapas seguintes: uma pergunta ou opção do consolidado só sai do catálogo com decisão do PO registrada em `ITENS_EXCLUIDOS.md`. Se a matriz ou a lista de faltantes mudar, o consolidado é gerado de novo e a conferência tem que continuar com 0 itens sem destino.

---

## Etapa 1 — Versão Mínima (`RC-W1`)

> **MUDANÇA DE DESENHO do PO (20/12/2026), aplicar já e desfazer o que contrariar:** `versionType` é do **checklist inteiro** (do arquivo de catálogo), **não** de cada pergunta. Cada versão tem seu próprio arquivo de catálogo; `checklist-v1.json` é a versão Mínima. O campo aparece uma vez na raiz do arquivo e uma vez no checklist respondido, nunca repetido por pergunta.

**Objetivo:** criar o contrato de versão e marcar tudo o que existe hoje como Mínimo, sem mudar nenhuma tela.

### 1.1 Backend

1. **Enum** `Domain/Enums/ChecklistVersionType.cs`:

   ```csharp
   namespace KinkConsentManager.Core.Domain.Enums;

   /// <summary>Versão/tipo do checklist e do arquivo de catálogo (campo `versionType`, nunca por pergunta). Valores congelados: nunca renumerar nem reutilizar.</summary>
   public enum ChecklistVersionType : byte
   {
       /// <summary>checklist-v1.json (51 perguntas) e todo checklist já salvo.</summary>
       Minimal = 0,

       /// <summary>checklist-v1-complete.json: Mínima (mesmos UIDs) + as perguntas novas.</summary>
       Complete = 1,

       /// <summary>Reservado: checklist/pergunta criados pela pessoa no editor.</summary>
       UserCustom = 2,

       /// <summary>Reservado: checklist/pergunta de um modelo de prática do Admin.</summary>
       TemplateCustom = 3
   }
   ```

2. **Entidade e EF:** `UserKinkCheclist.VersionType` (padrão `Minimal`); em `UserKinkCheclistConfiguration`: `HasConversion<short>()`, `IsRequired()`, `HasDefaultValue(ChecklistVersionType.Minimal)`.
3. **Migration** `AddChecklistVersionType` (PostgreSQL, schema `kink_consent`): `ALTER TABLE "UserKinkCheclists" ADD "VersionType" smallint NOT NULL DEFAULT 0`. Rodar `dotnet ef database update` só por Direct Connection (5432).
4. **DTOs** (`UserKinkChecklistDtos.cs`): `ChecklistVersionType? VersionType` nos requests (`Upsert…`, `StartNew…`) e `ChecklistVersionType VersionType` nas respostas (`UserKinkChecklistDto`, `SharedChecklistPublicDto`). Mapeamento Mapperly atualizado.
5. **Regras do serviço de checklist:**
   - `start-new` e primeiro save: `request.VersionType ?? Minimal`.
   - `PUT` em checklist existente: `request.VersionType` nulo preserva o valor salvo; `Complete` → `Minimal` é rejeitado (`Validation.Checklist.VersionType.Downgrade`); valor fora do enum, `UserCustom` ou `TemplateCustom` (reservados até o `EditorChecklist`) é rejeitado (`Validation.Checklist.VersionType.Invalid`). As duas chaves entram nos 3 `.resx` de `ValidationMessages` (invariante, que é o en-US, `pt-BR` e `es-ES`), com `.WithErrorCode(...)`/`.WithMessageKey(...)` e `IValidationMessageService`.
   - Verificar se o `PUT` mescla ou substitui as respostas. Se substituir, registrar o achado no progresso (risco "app antigo" do levantamento) antes da Etapa 3.
6. **Catálogo:** `ChecklistSchemaCatalog` passa a guardar um catálogo por versão (registro `ChecklistVersionType` → arquivo embutido), lê `versionType` da raiz (ausente = `Minimal`; nos arquivos base só `Minimal`/`Complete`) e expõe o catálogo da versão pedida. Nesta etapa só existe o da Mínima; pedir `Complete` sem arquivo é tratado como erro de configuração. `ChecklistCompletionValidator` e `IChecklistCompletionService` contam as perguntas do catálogo da versão do checklist. Com tudo Mínimo, o resultado é idêntico ao atual. Sem filtro por pergunta.
7. **Cache de link:** `SharedChecklistCacheEntry.VersionType`; entrada antiga desserializada sem o campo = `Minimal`.
8. **Catálogo `3.1`:** a cópia embutida `Infrastructure/Schemas/checklist-v1.json` é atualizada pelo `catalog:uids` (passo 1.2.2), nunca à mão.

### 1.2 Frontend

1. **Enum** `core/models/enums/checklist-version-type.ts` (`Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3`), exportado em `index.ts`, com o mesmo comentário de congelamento dos demais.
2. **Catálogo `3.1`:** `"versionType": 0` **uma vez, na raiz** de `assets/schemas/checklist-v1.json` (ao lado de `schemaVersion`); nenhuma pergunta ganha o campo. `schemaVersion: "3.1"`; `supersedes` inclui `"3.0"`. O script `scripts/generate-checklist-uids.mjs` preserva o campo de raiz e o propaga para a cópia do backend; o `--check` o compara. O golden `id -> uid` não muda.
3. **Modelo:** o modelo raiz do catálogo ganha `versionType: ChecklistVersionType`; `ItemDefinition` não muda. Os adapters preenchem `Minimal` quando o campo falta (catálogo `3.0` em cache ou de terceiros).
4. **Helper puro** `core/utils/checklist-version.helper.ts`:

   O registro é o único ponto de extensão para os modelos futuros: cada modelo novo ganha seu próprio arquivo e uma linha aqui. O `checklist-v1.json` nunca recebe perguntas de outra versão ou modelo.

   ```ts
   /** Registro versão → arquivo de catálogo. A Completa ganha arquivo na Etapa 3. */
   export const CHECKLIST_CATALOG_BY_VERSION: Readonly<Partial<Record<ChecklistVersionType, string>>> = {
     [ChecklistVersionType.Minimal]: 'assets/schemas/checklist-v1.json',
   };

   /** null = versão sem catálogo base (Complete antes da Etapa 3, UserCustom, TemplateCustom). */
   export function resolveCatalogPath(versionType: ChecklistVersionType): string | null {
     return CHECKLIST_CATALOG_BY_VERSION[versionType] ?? null;
   }

   /** Ausência (rascunho antigo, JSON sem o campo) é Mínima; nunca usar checagem falsy. */
   export function resolveVersionType(raw: unknown): ChecklistVersionType | null {
     if (raw === null || raw === undefined) {
       return ChecklistVersionType.Minimal;
     }
     return isChecklistVersionType(raw) ? raw : null; // null = valor desconhecido: recusar na entrada
   }
   ```

5. **Rascunho e estado:** `ChecklistDraft.versionType?` (leitura opcional, escrita sempre); `ChecklistStateService` ganha o signal `versionType` (inicial `Minimal`); o progresso conta todas as perguntas do catálogo carregado, sem filtro.
6. **Persistência:** `checklist-local-autosave`, `checklist-cloud-autosave`, `checklist-cloud-api` e `checklist-answers-payload` gravam e leem `versionType`; `json-draft.service` aceita ausência e recusa valor desconhecido com a mensagem de arquivo incompatível já existente (sem chave i18n nova).
7. **Link público:** `shared-checklist-api.service` lê `versionType` do DTO e a página o usa para escolher o catálogo (hoje sempre o da Mínima).
8. **Sem mudança de UI.** Nenhum texto novo na Etapa 1.

### 1.3 Testes

| Camada | Arquivo | Cenários |
|---|---|---|
| FE | `core/models/__tests__/schema-integrity.spec.ts` | Raiz com `versionType: 0`; nenhuma pergunta tem a propriedade `versionType`; catálogo `3.1` e `supersedes` com `3.0` |
| FE | `core/models/enums/__tests__/` | Paridade de valores com o backend (0, 1, 2) |
| FE | `checklist-version.helper.spec.ts` | Registro versão → arquivo (Mínima tem arquivo; Completa, `UserCustom` e `TemplateCustom` dão `null` nesta etapa); `Minimal` (0) tratado como valor; ausência vira `Minimal`; valor 99 vira `null` |
| FE | `json-draft.service.spec.ts` | Importa rascunho v3 sem `versionType` como Mínimo; recusa `versionType: 99`; exporta sempre com o campo |
| FE | `checklist-state.service.spec.ts`, autosave local e nuvem | Ida e volta do campo; progresso idêntico ao atual com tudo Mínimo |
| BE | `ChecklistSchemaCatalogTests` | Leitura de `3.1` e de `3.0` sem o campo |
| BE | testes do serviço/validator de checklist | `start-new` sem campo = Mínimo; `PUT` sem campo preserva; `PUT` com valor menor recusa; valor inválido recusa; mensagens nas 3 culturas |
| BE | `UserKinkRepositoryTests` | Exclusão de conta não deixa linha de checklist (regressão `RC-D15`) |
| API | testes de integração de `api/v1/checklists` e `shared-checklists` | Resposta traz `versionType: 0` para checklist existente |

### 1.4 Critério de aceite

- Banco migrado: todos os checklists existentes com `VersionType = 0`.
- Rascunho local antigo, JSON antigo e link antigo abrem como Mínimos, com as mesmas respostas e o mesmo progresso.
- `npm.cmd run catalog:uids -- --check` passa; golden inalterado.
- Validação do escopo: frontend (`tsc` app e spec, `prettier --check`, `check:i18n`, `test:ci`, `build:prod`) e backend (`dotnet build` e `dotnet test` em Release).

---

## Etapa 2 — Revisão das perguntas atuais (`RC-W2`)

**Objetivo:** melhorar as 51 perguntas sem mudar UID nem ID, usando a [matriz, seções 5 e 7](./MATRIZ_COBERTURA.md#5-versão-mínima--cobertura-das-51-perguntas-atuais).

1. `redator` revisa rótulo e tooltip das 51 perguntas nas 3 culturas (tabela de propostas, sem alterar arquivos).
2. Opções 🔀 novas em perguntas de escolha existentes (`item_bondage_materials`, `item_impact_tools`, `item_aftercare_preferences`): cada opção nova recebe `optionUid` pelo `catalog:uids`; opções existentes não mudam.
3. `item_gag`, `item_cuffs_light`, `item_nipple_clamps`, `item_gear_toys_vibrators` são escala: os tipos (🔀) entram como texto do tooltip, não como opção, para não mudar o tipo da pergunta (mudar `type` quebraria respostas salvas).
4. Texto legal (`legal:docs`) não é afetado; se Termos ou Política citarem o número de perguntas, o `redator` aponta.
5. Testes: `schema-integrity.spec.ts`, `check:i18n`, `catalog:uids -- --check`.

## Etapa 3 — Conteúdo da Completa, lote 1 (`RC-W3`)

**Objetivo:** criar o arquivo da Completa, `checklist-v1-complete.json` (`versionType: 1` na raiz), com as 51 perguntas da Mínima e as 37 de práticas comuns (🟦 na lista), mais os grupos novos que elas usam.

1. ✅ PO fechou Q6 (posição dos grupos novos) em 22/12/2026.

> **Q6 decidida pelo PO (22/12/2026), só para `checklist-v1-complete.json`:** os grupos de múltipla escolha vêm primeiro, como hoje (`grp_safety_health` 1, `grp_preferred_materials_tools` 2). Os grupos de escala seguem em ordem alfabética pura do nome em pt-BR, convertida para `order` numérico fixo (não muda por idioma). `grp_attraction_fantasy` é misto (3 de múltipla escolha, 6 de escala) e entra como grupo de escala. A Mínima (`checklist-v1.json`) **não muda**. Só `order` muda; `id` e `groupUid` ficam iguais.

| `order` | Grupo (`id`) | Nome pt-BR |
|---|---|---|
| 1 | `grp_safety_health` | Segurança, Saúde e Aftercare |
| 2 | `grp_preferred_materials_tools` | Materiais e instrumentos preferidos |
| 3 | `grp_affection_general` | Afeto, Preliminares e Geral |
| 4 | `grp_sexual_acts` (novo) | Atos sexuais |
| 5 | `grp_attraction_fantasy` (novo) | Atração física e fantasia |
| 6 | `grp_bondage_restraint` | Bondage e Contenção |
| 7 | `grp_roleplay_scenes` (novo) | Cenas de roleplay |
| 8 | `grp_domination_power` | Dominação, Submissão e Poder (D/s) |
| 9 | `grp_body_fluids` (novo) | Fluidos corporais |
| 10 | `grp_group_exhibition` (novo) | Grupo, exibição e voyeurismo |
| 11 | `grp_impact_play` | Impact Play |
| 12 | `grp_breath_edge` | Práticas de Borda e Alto Risco (RACK) |
| 13 | `grp_sensation_pain` | Sensação e Dor Consensual |
| 14 | `grp_roleplay_gear` | Vestimenta, Fetiche e Brinquedos |

> **`orderLanguage` (decisão do PO, 22/12/2026, vale para a Mínima e a Completa):** cada grupo pode ter o campo numérico `orderLanguage` no arquivo de idioma (`frontend/src/assets/i18n/questions/groups/{lang}.json`, ao lado de `title` e `description`). Regra de ordem dos grupos na tela e nas exportações do frontend: **`orderLanguage` do idioma atual, se estiver definido; senão, o `order` do catálogo**. Checklists gerados pelo usuário (`UserCustom`) usam **só** o `order`. Os valores seguem a regra de Q6 em cada idioma: grupos de múltipla escolha primeiro (1 e 2, como hoje) e grupos de escala em ordem alfabética pura do título naquele idioma. Como o arquivo de idioma é o mesmo para as duas edições, a Mínima usa os mesmos números (só os 9 grupos dela aparecem, na mesma ordem relativa). O `order` do catálogo continua sendo o fallback: na Mínima fica como hoje (1–9) e na Completa segue a tabela de pt-BR acima. Só a ordem dos **grupos** muda; a ordem das perguntas dentro do grupo continua no `order` do item. O backend não lê i18n de grupos e continua usando o `order`.

| `orderLanguage` | pt-BR | en-US | es-ES |
|---|---|---|---|
| 1 | `grp_safety_health` | `grp_safety_health` | `grp_safety_health` |
| 2 | `grp_preferred_materials_tools` | `grp_preferred_materials_tools` | `grp_preferred_materials_tools` |
| 3 | `grp_affection_general` | `grp_affection_general` | `grp_sexual_acts` |
| 4 | `grp_sexual_acts` | `grp_body_fluids` | `grp_affection_general` |
| 5 | `grp_attraction_fantasy` | `grp_bondage_restraint` | `grp_attraction_fantasy` |
| 6 | `grp_bondage_restraint` | `grp_domination_power` | `grp_bondage_restraint` |
| 7 | `grp_roleplay_scenes` | `grp_breath_edge` | `grp_domination_power` |
| 8 | `grp_domination_power` | `grp_roleplay_gear` | `grp_roleplay_scenes` |
| 9 | `grp_body_fluids` | `grp_group_exhibition` | `grp_body_fluids` |
| 10 | `grp_group_exhibition` | `grp_impact_play` | `grp_group_exhibition` |
| 11 | `grp_impact_play` | `grp_attraction_fantasy` | `grp_impact_play` |
| 12 | `grp_breath_edge` | `grp_roleplay_scenes` | `grp_breath_edge` |
| 13 | `grp_sensation_pain` | `grp_sensation_pain` | `grp_sensation_pain` |
| 14 | `grp_roleplay_gear` | `grp_sexual_acts` | `grp_roleplay_gear` |

Quando um título mudar de tradução, a ordem alfabética daquele idioma precisa ser recalculada (um teste Jest confere isso).

1a. **Mescla no `PUT` (RC-61), antes de registrar a Completa no backend:** **Mesclar** (decisão do PO, 22/12/2026): num `PUT` **sem** `versionType` (app antigo) para um checklist salvo como `Complete`, o servidor mantém as respostas salvas das perguntas que não são da Mínima e aplica só as respostas enviadas para as perguntas da Mínima. Um `PUT` **com** `versionType` (app atual) continua substituindo tudo, como hoje. Testes NUnit: app antigo em checklist Completo não perde as respostas das perguntas novas; app atual substitui; checklist Mínimo sem mudança.
2. Gerar `checklist-v1-complete.json` a partir do `checklist-v1.json` (mesmos UIDs nas 51) e inserir as perguntas e grupos novos com `origin: 0` e `participantRoles` completos. O `catalog:uids` passa a tratar os dois arquivos: gera os UIDs novos, propaga as duas cópias ao backend, cresce o golden e o `--check` falha se uma pergunta comum divergir entre os arquivos. Registrar o arquivo em `CHECKLIST_CATALOG_BY_VERSION` (FE) e no registro do backend. O `checklist-v1.json` não muda.
3. Chaves i18n em `questions/{pt-BR,en-US,es-ES}.json` (rótulo + tooltip) e `questions/groups/*`, a partir das traduções de [traducoes/](./traducoes/) revisadas pelo `redator`.
4. A tela ainda não oferece a Completa (a escolha só aparece no painel, na Etapa 6). Testes garantem que um checklist Mínimo continua carregando `checklist-v1.json` e não vê as perguntas novas, em todos os modos e exportações.
5. Testes: integridade do schema, paridade i18n, conclusão no backend por versão (Mínimo concluído continua concluído).

## Etapa 4 — Versão no preenchimento, exportação e link (`RC-W4`)

**Objetivo:** tudo o que mostra perguntas respeita a versão salva, e existe o serviço de subida. Nenhuma escolha na tela ainda (os cartões por edição entram na Etapa 6, no painel).

1. Modos Rápido, Guiado, Clássico e Visão Completa usam o catálogo da versão do checklist; o Guiado recalcula as etapas.
2. Progresso e barra por versão (`answered / total da versão`).
3. Prévia, PNG, PDF (Moderno e Classic), XLSX, CSV, impressão e link: usam o catálogo da versão e mostram o rótulo da versão. `pdf-classic-layout.builder.spec.ts` sem mudança de layout.
4. `checklist-session.service`: `startNew(versionType)` e `upgradeVersion(versionType)` (local e nuvem), recusando descida.
5. Testes com um checklist Completo de fixture (a UI ainda não cria um).
6. **RC-35, liberar a Completa no app:** até aqui a Completa tem arquivo de catálogo, mas fica fora de `FILLABLE_CHECKLIST_VERSIONS` (`checklist-version.helper.ts`), separado de `CHECKLIST_CATALOG_BY_VERSION`; por isso o restore da nuvem, o import e o `PUT` a bloqueiam e nenhum fluxo regrava pela Mínima um checklist Completo. Quando o carregamento por edição estiver pronto (`catalog.load` com `versionType` no repositório estático, no restore e no autosave), a Completa entra em `FILLABLE_CHECKLIST_VERSIONS` e os testes que a recusam são revertidos.

### Decisões do PO para a Etapa 4 (22/12/2026)

- **Perfil (RC-64):** entram no perfil só as perguntas novas que **não** são de múltipla escolha **nem** de escala, ou seja, escolha única (e texto). `item_safer_sex_barriers` (escolha única) entra. As 6 que já usam o perfil continuam como estão. As de atração do lote 2 (múltipla escolha) **não** entram no perfil.
- **Migração com perfil:** ao subir da Mínima para a Completa, o servidor preenche com o perfil **só as perguntas novas sem resposta**, marcadas como pré-preenchidas. Respostas existentes nunca mudam.
- **Gatilho na tela:** nenhum botão novo nesta etapa. Na Etapa 6, no cartão da Completa, quando o checklist atual é Mínimo, o botão "Continuar" vira **"Continuar e migrar"** (um botão só) e pede confirmação. Nesta etapa entram os serviços e os diálogos de confirmação, com i18n nas 3 culturas.

### Blocos da Etapa 4 (plano do `arquiteto`, 22/12/2026)

| Bloco | Itens | Entrega | Aceite |
|---|---|---|---|
| B1 | RC-32 | Catálogo ativo por edição: `ChecklistCatalogService.activate(versionType)`; `current`/`keyIndex` só mudam pela edição ativa; `load` de outra edição não troca o `current` | Carregar a Completa no perfil ou no link não muda o `serialize` de um checklist Mínimo |
| B2 | RC-32 | Restore, autosave e import por edição: resolver `versionType` → `load` + `activate` → só então parsear; `buildAnswersJson`, página do checklist, início e repositório estático pela edição do estado | Restaurar da nuvem uma fixture Completa preserva 100% das respostas |
| B3 | RC-35 (1), RC-32, RC-36 | Completa entra em `FILLABLE_CHECKLIST_VERSIONS`; specs que a recusavam são revertidos; os 4 modos com fixture Completa | Preencher e salvar a Completa sem perda. Da revisão de B1/B2: (a) com a Completa preenchível, se o catálogo ativo não for o da edição (falha de carga ou edição trocada), o `buildAnswersJson` **bloqueia o PUT** em vez de enviar o formato legado v1, fora da Mínima; (b) as páginas **recarregam o schema** quando o `versionType` do state muda (restore que termina depois da página aberta) |
| B4 | RC-35 (2) | `upgradeVersion(Complete)` (só a partir da Mínima; confirmação "não poderá voltar"; PUT com `versionType: 1` e `expectedVersion`; erro volta tudo para a Mínima; sem login, autosave local) e `startNew(versionType)` (confirmação "respostas da Mínima serão perdidas"); prefill do perfil nas novas vazias; aviso com o número de perguntas novas | Subida mantém respostas; descida recusada; 409/400 revertem. Da revisão do B3: **importar um JSON da Completa sobre uma Mínima passa pela mesma confirmação** "não poderá voltar" (hoje migra direto); importar uma Mínima sobre uma Completa é recusado com mensagem clara (sem 400 Downgrade silencioso) |
| B5 | RC-33, RC-34 | Progresso, exportação e link pela edição (link pela `shared.versionType`); rótulo da edição na prévia, PNG, PDF, XLSX, CSV e impressão | Exportar e compartilhar uma Completa mostra as 88 perguntas e o rótulo |
| B6 | RC-64 | Perfil: `profileEligible: true` em `item_safer_sex_barriers`; `generate-checklist-uids.mjs` com lista de elegíveis por edição (6 na Mínima, 7 na Completa); `ProfileChecklistDefaultsRules` e `ChecklistProfilePrefillService` por edição; painel do perfil sem trocar o catálogo ativo. Sem migration | PUT do perfil aceita a pergunta; POST Completa traz `Prefilled`; POST Mínima ignora sem erro |
| B7 | — | Docs: progresso, `ARCHITECTURE.md` (catálogo ativo) e `CHANGELOG` | ✅ Concluído (23/12/2026) |

Ordem obrigatória: B1 → B2 → B3. A Completa só fica preenchível depois de B1 e B2 com teste de ida e volta. Regra do 0 em todos os blocos (`?? Minimal`, nunca checagem falsy).

## Etapa 5 — Conteúdo da Completa, lote 2 (`RC-W5`)

1. PO decide os itens ⚠️ (Q4) e o que vira opção de múltipla escolha para encurtar a Completa.
2. Mesmo processo da Etapa 3 para as 98 perguntas de nicho (🟪 na lista), no mesmo arquivo `checklist-v1-complete.json`.
3. A Completa fica pronta no catálogo; ela só aparece para a pessoa na Etapa 6 (painel).
4. Teste de desempenho de render e exportação com o catálogo inteiro (186 perguntas).

## Etapa 6 — Painel "Checklists" e disponibilização (`RC-W6`)

**Objetivo:** no painel, cada edição (Mínima e Completa) é um cartão separado, e a pessoa escolhe por ele. Especificação completa em [ETAPA_FINAL_PAINEL_CHECKLISTS.md](./ETAPA_FINAL_PAINEL_CHECKLISTS.md).

1. Seção "Ferramentas" vira "Checklists" (`dashboardSectionTitle`, `dashboardSubtitle`).
2. Componente novo `features/dashboard/components/checklist-edition-card/` (4+1, `OnPush`, burro): um cartão por edição de `checklistVersions.offered` (padrão `[0, 1]`).
3. Cartões sem `role="link"`; cada ação é um `<button>`.
4. Ações por estado: Começar; Continuar e Iniciar novo no cartão em uso; Passar para a Completa (com confirmação; erro não muda nada); Iniciar novo na Mínima (com confirmação de substituição).
5. "Iniciar novo" cria o checklist na edição do cartão.
6. Selo "Em uso" e progresso pela edição salva (ex.: `51 / 186 (27%)` depois de subir).
7. i18n da seção 6 do documento da etapa, nas 3 culturas; telemetria só com os números da edição.
8. `ux` (com aprovação do PO) e `qa` E2E em desktop, Android e iPhone/PWA.

## Etapa 7 — QA e documentação viva (`RC-W7`)

1. `qa` repete o E2E com Mínima e Completa e confirma que `UserCustom`/`TemplateCustom` são recusados pela API do checklist base (`RC-D22`).
2. Atualizar `docs/README.md` (painel "Checklists", versões e regra de negócio), `docs/ARCHITECTURE.md` (§5.7 com o enum novo, §11.1 com versões, grupos e painel), `docs/PROJECT_GUIDELINES.md` (§1.4 e baseline de testes) e `docs/README-TECNICO.md` (`checklistVersions.offered`).
3. Mover esta pasta para `docs/Features/done/`.
