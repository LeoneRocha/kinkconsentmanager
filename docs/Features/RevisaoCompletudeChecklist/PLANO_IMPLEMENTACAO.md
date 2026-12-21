# Plano de Implementação — Revisão e Completude do Checklist

**Projeto:** KinkConsentManager · **Feature:** `RevisaoCompletudeChecklist`  
**Data:** 20/12/2026 · **Versão do documento:** 1.0  
**Referências:** [LEVANTAMENTO_FUNCIONAL_TECNICO.md](./LEVANTAMENTO_FUNCIONAL_TECNICO.md) (decisões `RC-D*`, regras `RN-*`) · [MATRIZ_COBERTURA.md](./MATRIZ_COBERTURA.md) · [CHECKLIST_IMPLEMENTACAO_PROGRESSO.md](./CHECKLIST_IMPLEMENTACAO_PROGRESSO.md)

**Regras que valem para todas as etapas** (`PROJECT_GUIDELINES.md`): enums base 0 congelados e Regra do 0 (§1.4), `R-GOV-SCHEMA`, i18n nas 3 culturas com `check:i18n`, componentes 4+1 com `OnPush`, testes Jest e NUnit em AAA, `CancellationToken` por último, transações só via estratégia de execução, `R-GOV-ACCOUNT-DELETION` e `R-GOV-GIT` (nada de commit, push ou branch).

Fluxo de agentes por etapa: `arquiteto` → `implementador` → [`ux`, só com aprovação do PO] → `auxiliar` → `qa` (Etapas 4 e 6) → `revisor`.

## Etapa 0 — Consolidação (`RC-W0`, concluída)

Antes de qualquer código, as 51 perguntas atuais e as três fontes foram consolidadas em [consolidada/](./consolidada/). É a **fonte única de conteúdo** das Etapas 2, 3 e 5:

- [CATALOGO_CONSOLIDADO.md](./consolidada/CATALOGO_CONSOLIDADO.md): formato de implementação. Por grupo: `order`, `rolePairId`, título e descrição nas 3 culturas. Por pergunta: `id`, tipo, `versionType`, lote, `allowOtherOption`/`maxLength`/`profileEligible`, rótulo e tooltip em pt-BR/en-US/es-ES e IDs das fontes. Opções com `opt_id` nas 3 culturas. São 191 perguntas (51 `Minimal` + 140 `Complete`) e 52 opções.
- [RASTREABILIDADE_FONTES.md](./consolidada/RASTREABILIDADE_FONTES.md): os 710 itens das fontes (Goctionni 115, KinkSheet 147, KinkList BR 331 + 117) com destino: pergunta, opção ou perfil. Sem destino: 0. Fora do produto: só os 10 de [ITENS_EXCLUIDOS.md](./ITENS_EXCLUIDOS.md).

Regra para as etapas seguintes: uma pergunta ou opção do consolidado só sai do catálogo com decisão do PO registrada em `ITENS_EXCLUIDOS.md`. Se a matriz ou a lista de faltantes mudar, o consolidado é gerado de novo e a conferência tem que continuar com 0 itens sem destino.

---

## Etapa 1 — Versão Mínima (`RC-W1`)

**Objetivo:** criar o contrato de versão e marcar tudo o que existe hoje como Mínimo, sem mudar nenhuma tela.

### 1.1 Backend

1. **Enum** `Domain/Enums/ChecklistVersionType.cs`:

   ```csharp
   namespace KinkConsentManager.Core.Domain.Enums;

   /// <summary>Versão/tipo do checklist e da pergunta (campo `versionType`). Valores congelados: nunca renumerar nem reutilizar.</summary>
   public enum ChecklistVersionType : byte
   {
       /// <summary>Perguntas do catálogo 3.0 e todo checklist já salvo.</summary>
       Minimal = 0,

       /// <summary>Mínima + as perguntas novas.</summary>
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
   - `PUT` em checklist existente: `request.VersionType` nulo preserva o valor salvo; `Complete` → `Minimal` é rejeitado (`Validation.Checklist.VersionType.Downgrade`); valor fora do enum, `UserCustom` ou `TemplateCustom` (reservados até o `EditorChecklist`) é rejeitado (`Validation.Checklist.VersionType.Invalid`). As duas chaves entram nos 4 `.resx` de `ValidationMessages` (invariante, `pt-BR`, `en-US`, `es-ES`), com `.WithErrorCode(...)`/`.WithMessageKey(...)` e `IValidationMessageService`.
   - Verificar se o `PUT` mescla ou substitui as respostas. Se substituir, registrar o achado no progresso (risco "app antigo" do levantamento) antes da Etapa 3.
6. **Catálogo:** `ChecklistSchemaCatalog` lê `versionType` por pergunta (ausente = `Minimal`; só `Minimal`/`Complete` no catálogo base) e a classe estática `ChecklistVersionVisibility.IsVisible(questionType, checklistType)` aplica a tabela da seção 3 do levantamento; `ChecklistCompletionValidator` e `IChecklistCompletionService` passam a contar só as perguntas visíveis na versão do checklist. Com tudo Mínimo, o resultado é idêntico ao atual.
7. **Cache de link:** `SharedChecklistCacheEntry.VersionType`; entrada antiga desserializada sem o campo = `Minimal`.
8. **Catálogo `3.1`:** a cópia embutida `Infrastructure/Schemas/checklist-v1.json` é atualizada pelo `catalog:uids` (passo 1.2.2), nunca à mão.

### 1.2 Frontend

1. **Enum** `core/models/enums/checklist-version-type.ts` (`Minimal = 0`, `Complete = 1`, `UserCustom = 2`, `TemplateCustom = 3`), exportado em `index.ts`, com o mesmo comentário de congelamento dos demais.
2. **Catálogo `3.1`:** `versionType: 0` em cada uma das 51 perguntas de `assets/schemas/checklist-v1.json`; `schemaVersion: "3.1"`; `supersedes` inclui `"3.0"`. O script `scripts/generate-checklist-uids.mjs` passa a propagar o campo para a cópia do backend e o `--check` passa a compará-lo. O golden `id -> uid` não muda.
3. **Modelo:** `ItemDefinition.versionType: ChecklistVersionType`; adapters de catálogo preenchem `Minimal` quando o campo falta (catálogo `3.0` em cache ou de terceiros).
4. **Helper puro** `core/utils/checklist-version.helper.ts`:

   ```ts
   /** Tabela de visibilidade (levantamento, seção 3). Nunca comparar valores com < ou <=. */
   export function isItemVisibleInChecklist(
     item: Pick<ItemDefinition, 'versionType'>,
     checklistVersionType: ChecklistVersionType,
   ): boolean {
     switch (checklistVersionType) {
       case ChecklistVersionType.Minimal:
         return item.versionType === ChecklistVersionType.Minimal;
       case ChecklistVersionType.Complete:
         return (
           item.versionType === ChecklistVersionType.Minimal ||
           item.versionType === ChecklistVersionType.Complete
         );
       case ChecklistVersionType.UserCustom:
       case ChecklistVersionType.TemplateCustom:
         return true; // o schema já é o do próprio modelo
     }
   }

   /** Ausência (rascunho antigo, JSON sem o campo) é Mínima; nunca usar checagem falsy. */
   export function resolveVersionType(raw: unknown): ChecklistVersionType | null {
     if (raw === null || raw === undefined) {
       return ChecklistVersionType.Minimal;
     }
     return isChecklistVersionType(raw) ? raw : null; // null = valor desconhecido: recusar na entrada
   }
   ```

5. **Rascunho e estado:** `ChecklistDraft.versionType?` (leitura opcional, escrita sempre); `ChecklistStateService` ganha o signal `versionType` (inicial `Minimal`) e um `computed` de perguntas visíveis, usado pela contagem de progresso.
6. **Persistência:** `checklist-local-autosave`, `checklist-cloud-autosave`, `checklist-cloud-api` e `checklist-answers-payload` gravam e leem `versionType`; `json-draft.service` aceita ausência e recusa valor desconhecido com a mensagem de arquivo incompatível já existente (sem chave i18n nova).
7. **Link público:** `shared-checklist-api.service` lê `versionType` do DTO e a página filtra por ele.
8. **Sem mudança de UI.** Nenhum texto novo na Etapa 1.

### 1.3 Testes

| Camada | Arquivo | Cenários |
|---|---|---|
| FE | `core/models/__tests__/schema-integrity.spec.ts` | Toda pergunta tem `versionType` `Minimal` ou `Complete` (nunca `UserCustom`/`TemplateCustom` no base); as 51 atuais são `Minimal`; catálogo `3.1` |
| FE | `core/models/enums/__tests__/` | Paridade de valores com o backend (0, 1, 2) |
| FE | `checklist-version.helper.spec.ts` | Tabela completa de visibilidade (4 × 4); `Minimal` (0) tratado como valor; ausência vira `Minimal`; valor 99 vira `null` |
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

**Objetivo:** catálogo com as 37 perguntas de práticas comuns (🟦 na lista) e os grupos novos que elas usam, todas com `versionType: 1` (`Complete`).

1. PO fecha Q6 (posição dos grupos novos).
2. Inserir perguntas e grupos no `checklist-v1.json` com `versionType: 1`, `origin: 0`, `participantRoles` completos e `profileEligible: false`; rodar `catalog:uids` (gera UIDs, propaga ao backend, cresce o golden).
3. Chaves i18n em `questions/{pt-BR,en-US,es-ES}.json` (rótulo + tooltip) e `questions/groups/*`, a partir das traduções de [traducoes/](./traducoes/) revisadas pelo `redator`.
4. A tela ainda não oferece a Completa (a escolha só aparece no painel, na Etapa 6). Testes garantem que um checklist Mínimo não mostra nem conta as perguntas novas, em todos os modos e exportações.
5. Testes: integridade do schema, paridade i18n, conclusão no backend por versão (Mínimo concluído continua concluído).

## Etapa 4 — Versão no preenchimento, exportação e link (`RC-W4`)

**Objetivo:** tudo o que mostra perguntas respeita a versão salva, e existe o serviço de subida. Nenhum seletor na tela ainda (ele entra na Etapa 6, no painel).

1. Modos Rápido, Guiado, Clássico e Visão Completa mostram só as perguntas da versão; o Guiado recalcula as etapas.
2. Progresso e barra por versão (`answered / total da versão`).
3. Prévia, PNG, PDF (Moderno e Classic), XLSX, CSV, impressão e link: filtram por versão e mostram o rótulo da versão. `pdf-classic-layout.builder.spec.ts` sem mudança de layout.
4. `checklist-session.service`: `startNew(versionType)` e `upgradeVersion(versionType)` (local e nuvem), recusando descida.
5. Testes com um checklist Completo de fixture (a UI ainda não cria um).

## Etapa 5 — Conteúdo da Completa, lote 2 (`RC-W5`)

1. PO decide os itens ⚠️ (Q4) e o que vira opção de múltipla escolha para encurtar a Completa.
2. Mesmo processo da Etapa 3 para as 103 perguntas de nicho (🟪 na lista), também com `versionType: 1`.
3. A Completa fica pronta no catálogo; ela só aparece para a pessoa na Etapa 6 (painel).
4. Teste de desempenho de render e exportação com o catálogo inteiro (191 perguntas).

## Etapa 6 — Painel "Checklists" e disponibilização (`RC-W6`)

**Objetivo:** a pessoa escolhe, no painel, a versão Mínima ou Completa. Especificação completa em [ETAPA_FINAL_PAINEL_CHECKLISTS.md](./ETAPA_FINAL_PAINEL_CHECKLISTS.md).

1. Seção "Ferramentas" vira "Checklists" (`dashboardSectionTitle`, `dashboardSubtitle`).
2. Componente novo `features/dashboard/components/checklist-version-selector/` (4+1, `OnPush`, burro): `radiogroup` com as versões de `checklistVersions.offered` (padrão `[0, 1]`).
3. Cartão sem `role="link"`; CTA "Abrir/Continuar Checklist" vira `<button>`.
4. Subir de versão com confirmação; erro restaura a escolha; descer bloqueado com dica.
5. "Iniciar novo" cria o checklist na versão marcada.
6. Selo de progresso pela versão salva (ex.: `51 / 191 (27%)` depois de subir).
7. i18n da seção 6 do documento da etapa, nas 3 culturas; telemetria só com os números da versão.
8. `ux` (com aprovação do PO) e `qa` E2E em desktop, Android e iPhone/PWA.

## Etapa 7 — QA e documentação viva (`RC-W7`)

1. `qa` repete o E2E com Mínima e Completa e confirma que `UserCustom`/`TemplateCustom` são recusados pela API do checklist base (`RC-D22`).
2. Atualizar `docs/README.md` (painel "Checklists", versões e regra de negócio), `docs/ARCHITECTURE.md` (§5.7 com o enum novo, §11.1 com versões, grupos e painel), `docs/PROJECT_GUIDELINES.md` (§1.4 e baseline de testes) e `docs/README-TECNICO.md` (`checklistVersions.offered`).
3. Mover esta pasta para `docs/Features/done/`.
