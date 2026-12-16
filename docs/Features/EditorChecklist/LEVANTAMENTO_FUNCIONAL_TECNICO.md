# Levantamento Funcional e Técnico — Editor de Checklist Dinâmico e Painel Administrativo (`/manager`)

**Projeto:** KinkConsentManager · **Feature:** `EditorChecklist`  
**Data:** 16/12/2026 · **Status:** Levantamento concluído (pronto para execução modular em 8 etapas)  
**Base prévia concluída:** [`ChecklistDinamicoPreparacao`](../Feito/ChecklistDinamicoPreparacao/LEVANTAMENTO_FUNCIONAL_TECNICO.md) · [`ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL`](../CHECKLIST_PERSONALIZAVEL/ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md)

**Documentos irmãos (mesma pasta):**
- `PLANO_IMPLEMENTACAO_BACKEND.md` — detalhamento técnico .NET 10, EF Core, FluentValidation, CQRS e APIs
- `PLANO_IMPLEMENTACAO_FRONTEND.md` — detalhamento técnico Angular 22, `/manager`, Editor Drag & Drop, i18n e Mobile/PWA
- `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md` — matriz de ondas (`EC-W0` a `EC-W8`), decisões (`EC-D01` a `EC-D20`) e progresso por item (`EC-01` a `EC-52`)
- `etapas/ETAPA_01_...` a `etapas/ETAPA_08_...` — cadernos modulares autocontidos para execução paralela/sequencial por múltiplos agentes

**Documentos normativos consultados:**
`docs/ARCHITECTURE.md`, `docs/PROJECT_GUIDELINES.md`, `docs/README.md`, `docs/README-TECNICO.md`, `CLAUDE.md`.

---

## 1. Visão Geral e Objetivos

Hoje, o catálogo oficial do **KinkConsentManager** reside em um arquivo JSON estático (`checklist-v1.json`, versão `3.0`) replicado no frontend e no backend, com textos fixos em `assets/i18n/questions/`. Toda a base estrutural de UIDs (`group_<guid>`, `question_<guid>`, `option_<guid>`), `languageStringKey`, `origin`, enumeradores numéricos congelados e orquestradores (`ChecklistCatalogService` / `QuestionTextService` no FE; `ChecklistSchemaCatalog` / `IChecklistCatalogProvider` no BE) já foi entregue na preparação (`ChecklistDinamicoPreparacao`).

Esta feature entrega a **evolução completa para catálogo em banco de dados, painel administrativo (`/manager`) e editor visual de checklists para usuários autenticados**, permitindo:

1. **Migração do catálogo base para o banco de dados** (tabela `ChecklistTemplates` no schema `kink_consent`), mantendo `checklist-v1.json` como seed inicial e fallback resiliente de leitura.
2. **Controle de acesso por papel (`AccountKind`):**
   - Modelos oficiais (`BaseTemplate` e `PracticeTemplate`) são **somente leitura** para usuários comuns; apenas `AccountKind.Admin` pode criar, editar, publicar, arquivar ou moderar sugestões na rota **`/manager`**.
   - Somente **usuários autenticados** podem acessar o **Editor de Checklist** para criar, clonar, editar ou sugerir checklists. Visitantes continuam preenchendo apenas o checklist padrão anônimo/local sem acesso ao editor.
3. **Classificação completa de modelos por Tipo, Status e Categoria:**
   - Tipos: Base/Template geral (`BaseTemplate`), Criado pelo Usuário (`UserCustom`, acesso exclusivo do criador), Modelo de Prática Específica (`PracticeTemplate`, ex.: *Shibari*) e Sugerido pelo Usuário aguardando aprovação (`UserSuggested`).
   - Categorias: `General` (todas as práticas, padrão do base) e categorias específicas de práticas (`ShibariRopePlay`, `ImpactPlay`, `DominanceSubmission`, `SensoryPlay`, `RoleplayPetPlay`, `Fetish`, `AftercareSafety`, `Other`).
4. **Editor visual limpo, responsivo e compatível com Mobile/PWA (Android e iPhone):**
   - Criação a partir de um modelo existente (preservando os `legacyId` e UIDs herdados, podendo remover/adicionar itens) ou criação **do zero**.
   - Toolbox lateral no desktop e *bottom sheet* no mobile com *drag-and-drop* (`@angular/cdk/drag-drop`) + botões acessíveis de ordenação e seleção de tipo de pergunta, categoria e grupo.
   - Preservação total do contrato JSON `3.0` de `checklist-v1.json` e dos enumeradores numéricos congelados.
   - Customização de cores das escalas com herança do template base e contraste WCAG automático.
   - Geração automática de `legacyId` minificado/slugificado a partir do título para novas entidades criadas pelo usuário/admin.
5. **Regras de tamanho e limites por plano (`PlanTier`):**
   - Perguntas e opções de resposta com limite máximo de **100 caracteres**, validado no **Backend (FluentValidation)** e no **Frontend** (configuração centralizada em `environment.ts` / `environment.prod.ts`).
   - Limite de checklists personalizados (`UserCustom`) por conta autenticada validado via **FluentValidation**: `Free` = **1** checklist; `Paid` = **3** checklists (fixo nesta fase, extensível por planos futuros).

---

## 2. Decisões Arquiteturais e de Negócio (`EC-D01` a `EC-D20`)

| ID | Decisão | Escopo |
|---|---|---|
| **EC-D01** | **Catálogo base em banco (`ChecklistTemplates`) + seed automático de `checklist-v1.json` (`3.0`).** A origem estática continua existindo como seed idempotente na migration/startup e como fallback offline/emergencial no `ChecklistCatalogService`. | BE + FE |
| **EC-D02** | **Somente leitura para usuários em modelos oficiais.** `BaseTemplate` e `PracticeTemplate` nunca podem ser alterados por `AccountKind.General`; apenas `AccountKind.Admin` possui escrita. | BE + FE |
| **EC-D03** | **Rota administrativa `/manager` exclusiva para `Admin`.** Protegida por `authGuard` + `adminGuard` no frontend e política `AdminOnly` no backend (claim `account_kind` + verificação de autorização). | BE + FE |
| **EC-D04** | **Novos enumeradores numéricos congelados (base 0, paridade C# e TS):** `ChecklistTemplateType`, `ChecklistTemplateStatus`, `ChecklistCategoryType`. Regra do `0` obrigatória (comparação explícita com `null`/`undefined`). | BE + FE |
| **EC-D05** | **Privacidade estrita em `UserCustom`.** Checklists com `Type = UserCustom` pertencem exclusivamente a `OwnerUserKinkId`; nenhum outro usuário (nem mesmo outros usuários em consulta pública direta) lista ou edita o rascunho privado de terceiros. | BE |
| **EC-D06** | **Fluxo de Sugestão (`UserSuggested` -> `PracticeTemplate` / `BaseTemplate`).** Quando um usuário envia um checklist como sugestão, é criada/marcada uma cópia com `Type = UserSuggested` e `Status = PendingApproval`. O Admin no `/manager` pode **Aprovar** (promovendo a `PracticeTemplate` ou `BaseTemplate` com `Status = Published`, definindo categoria) ou **Rejeitar** (com motivo opcional, preservando o histórico do usuário). | BE + FE |
| **EC-D07** | **Preservação integral do contrato JSON `3.0` (`checklist-v1.json`).** Os campos `schemaVersion`, `supersedes`, `participantRoles`, `scales`, `groups`, `items` (`type`, `dualRole`, `rolePairId`, `allowOtherOption`, `maxLength`, `profileEligible`, `order`, `origin`, `options`) e os enums numéricos existentes permanecem intactos. | BE + FE |
| **EC-D08** | **Textos e traduções de templates dinâmicos em `TranslationsJson`.** Cada registro em `ChecklistTemplates` armazena `SchemaJson` (estrutura `3.0` sem textos hardcoded) e `TranslationsJson` com `{ defaultLanguage, supportedLanguages, translations: { [lang]: { title, description, groups, items, options } } }`, compatível com `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` e consumido por `TemplateQuestionTextProvider` no `QuestionTextService`. | BE + FE |
| **EC-D09** | **UIDs e `legacyId` minificado:** itens clonados de um template preservam seus `groupUid`/`questionUid`/`optionUid` e `legacyId` (`id`) originais; novos grupos/perguntas/opções (ou checklists criados do zero) recebem UID v4 (`group_<uuid>`, `question_<uuid>`, `option_<uuid>`) e `legacyId` gerado automaticamente de forma minificada a partir do título (`grp_`, `item_`, `opt_` + slug ASCII normalizado, truncado e deduplicado), com `origin = Custom (1)` (ou `Base (0)` quando criado pelo Admin no catálogo oficial). | BE + FE |
| **EC-D10** | **Limite de 100 caracteres para pergunta e opção de resposta:** o título/label de pergunta e cada label de opção de resposta não podem exceder **100 caracteres**. Validado no BE via **FluentValidation** (`ChecklistEditorOptions.MaxQuestionTextLength = 100`, `MaxOptionTextLength = 100`) e centralizado no FE em `environment.ts` / `environment.prod.ts` (`environment.checklistEditor`). | BE + FE |
| **EC-D11** | **Personalização de cores das escalas (`scales`):** todo checklist inicia herdando as cores padrão (`color`, `contrastColor`, `icon`) do modelo base; no editor, um controle compacto (botão/ícone de cor) permite alterar `color` (#RRGGBB) recalculando `contrastColor` (`#FFFFFF` ou `#111827`) para contraste WCAG AA/AAA, com ação para restaurar as cores padrão. | FE + BE |
| **EC-D12** | **Acesso exclusivo a usuários logados no Editor e criação:** visitantes não autenticados não acessam o editor, não criam nem editam templates; na UI são direcionados ao fluxo de login (`/signin`) ao clicar em "Criar/Editar checklist". | FE + BE |
| **EC-D13** | **Cotas por plano via FluentValidation:** `PlanTier.Free` = máximo **1** `UserCustom` ativo; `PlanTier.Paid` = máximo **3** `UserCustom` ativos (valor fixo inicial configurável via `ChecklistEditorOptions` para futura expansão de planos). Validado via `ChecklistTemplatePlanLimitValidator` no BE. Operações de `Admin` em `BaseTemplate`/`PracticeTemplate` não consomem cota de usuário. | BE + FE |
| **EC-D14** | **Compatibilidade com respostas salvas (`UserKinkCheclist`):** `UserKinkCheclist` ganha vínculo opcional `ChecklistTemplateId` (nullable FK com `OnDelete(DeleteBehavior.SetNull)` ou fallback), permitindo que `ChecklistCompletionService` e `ChecklistAnswersDocument` validem respostas contra o template usado pelo usuário mantendo 100% de retrocompatibilidade com checklists existentes (`ChecklistTemplateId == null` -> catálogo base `3.0`). | BE + FE |
| **EC-D15** | **Design Mobile-First & PWA (Android e iPhone):** responsividade nativa (`320px`–`1440px+`), suporte a `env(safe-area-inset-*)`, alvos táteis `>= 44x44px`, drag-and-drop com `cdkDragHandle` + `cdkDragStartDelay` + botões de reordenação `↑`/`↓`, e toolbox em *bottom sheet* no mobile. | FE |
| **EC-D16** | **Governança LGPD (`R-GOV-ACCOUNT-DELETION`):** exclusão definitiva de conta (`DELETE /api/v1/account`) deve excluir em cascata todos os `UserCustom` do usuário (`OwnerUserKinkId`) e tratar registros `UserSuggested` (anonimizar/desvincular `OwnerUserKinkId = null` se já publicados como modelo oficial, ou excluir se ainda pendentes/rejeitados), além de limpar estado e rascunhos locais no FE (`DeleteAccountPanelComponent`). | BE + FE |
| **EC-D17** | **Claims de sessão (`account_kind` e `plan_tier`) no JWT e `UserKinkDto`:** `JwtTokenService` passa a emitir `account_kind` e `plan_tier` e `UserKinkDto` / `AuthUser` passam a expor `accountKind` e `planTier` para habilitar o painel `/manager` e exibir a cota no frontend sem exposição de PII. | BE + FE |
| **EC-D18** | **Regra de tradução do conteúdo criado pelo usuário:** aplica a regra da `ESPECIFICACAO_I18N_CHECKLIST_PERSONALIZAVEL.md` (Opção B recomendada: exibir no idioma cadastrado com banner informativo quando a UI estiver em idioma não cadastrado no template, ou alternar rapidamente para o idioma suportado pelo template — nunca exibir chave técnica crua). | FE |
| **EC-D19** | **Padrão 4+1, `OnPush`, i18n completo e testes:** todo componente novo segue estritamente a regra 4+1, `ChangeDetectionStrategy.OnPush`, Zero HTML inline, chaves em `pt-BR`/`en-US`/`es-ES` validadas por `check:i18n`, testes Jest e NUnit. | BE + FE |
| **EC-D20** | **Regra do `0` e preservação de valores congelados:** todos os enums iniciam em `0`; nunca usar `if (enumVal)` em TS ou `== default` implícito em C#. | BE + FE |

---

## 3. Atores, Permissões e Matriz de Acesso

| Funcionalidade / Recurso | Visitante (Anônimo) | Usuário Logado `Free` | Usuário Logado `Paid` | `Admin` (`AccountKind.Admin`) |
|---|---|---|---|---|
| Preencher checklist padrão local / exportar | ✅ | ✅ | ✅ | ✅ |
| Visualizar modelos publicados (`BaseTemplate`, `PracticeTemplate`) | ❌ (só padrão na jornada anônima) | ✅ (somente leitura) | ✅ (somente leitura) | ✅ |
| Acessar Editor de Checklist e listar "Meus Checklists" | ❌ (redireciona `/signin`) | ✅ | ✅ | ✅ |
| Criar `UserCustom` (do zero ou clonando template) | ❌ | ✅ (até **1** ativo) | ✅ (até **3** ativos) | ✅ (sem restrição para templates oficiais; segue regra de cota se criar `UserCustom` pessoal ou configurável) |
| Editar/Excluir próprio `UserCustom` | ❌ | ✅ (somente o dono) | ✅ (somente o dono) | ✅ (somente o dono; Admin não vê privados de outros usuários) |
| Editar/Excluir/Publicar/Arquivar `BaseTemplate` e `PracticeTemplate` | ❌ | ❌ (403 Forbidden) | ❌ (403 Forbidden) | ✅ |
| Sugerir checklist como modelo (`UserSuggested`) | ❌ | ✅ | ✅ | ✅ |
| Acessar `/manager` e Aprovar/Rejeitar `UserSuggested` | ❌ | ❌ (403 / redirect) | ❌ (403 / redirect) | ✅ |

---

## 4. Modelo de Classificação e Fluxo de Estados

### 4.1 Enumeradores Novos (C# e TypeScript)

1. **`ChecklistTemplateType`** (base 0, congelado):
   - `BaseTemplate = 0`: Checklist base oficial geral (`Category = General`).
   - `UserCustom = 1`: Checklist personalizado criado por um usuário (visível e editável apenas pelo `OwnerUserKinkId`).
   - `PracticeTemplate = 2`: Modelo oficial voltado a uma prática específica (ex.: *Shibari / Rope Play*, *Impact Play*).
   - `UserSuggested = 3`: Submissão enviada por um usuário para avaliação administrativa.

2. **`ChecklistTemplateStatus`** (base 0, congelado):
   - `Draft = 0`: Rascunho em edição (visível apenas ao criador/admin).
   - `Published = 1`: Modelo oficial publicado e disponível para clonagem/uso pelos usuários logados (ou checklist ativo do usuário).
   - `PendingApproval = 2`: Sugestão enviada pelo usuário aguardando fila do `/manager`.
   - `Approved = 3`: Sugestão aprovada (marca histórica da submissão original; gera ou promove o modelo oficial `Published`).
   - `Rejected = 4`: Sugestão recusada pelo Admin (com `ReviewNotes` opcional).
   - `Archived = 5`: Modelo oficial descontinuado (não aparece mais como sugestão para novos clones, mas preserva histórico de quem já o utilizou).

3. **`ChecklistCategoryType`** (base 0, congelado):
   - `General = 0`: Geral / Todas as práticas (padrão do `BaseTemplate`).
   - `ShibariRopePlay = 1`: Shibari / Amarração com cordas.
   - `ImpactPlay = 2`: Impact Play.
   - `DominanceSubmission = 3`: Dominação e Submissão (D/s).
   - `SensoryPlay = 4`: Jogos Sensoriais.
   - `RoleplayPetPlay = 5`: Roleplay e Pet Play.
   - `Fetish = 6`: Fetiches Específicos.
   - `AftercareSafety = 7`: Segurança e Aftercare.
   - `Other = 8`: Outra Prática.

### 4.2 Diagrama de Fluxo de Vida dos Checklists

```mermaid
flowchart LR
    Seed["checklist-v1.json (3.0)"] -->|Seed inicial / Admin| Base["BaseTemplate (Published, General)"]
    Admin["Admin (/manager)"] -->|Cria ou edita| Practice["PracticeTemplate (Draft -> Published, ex: Shibari)"]
    
    User["Usuário Logado"] -->|Criar do zero| Custom["UserCustom (Draft / Published - privado ao dono)"]
    Base -->|Clonar e editar| Custom
    Practice -->|Clonar e editar| Custom

    Custom -->|Sugerir como modelo| Suggested["UserSuggested (PendingApproval)"]
    Suggested -->|Admin aprova no /manager| Practice
    Suggested -->|Admin aprova como base| Base
    Suggested -->|Admin rejeita| Rejected["UserSuggested (Rejected + ReviewNotes)"]
```

---

## 5. Regras Funcionais Detalhadas

### 5.1 Estrutura JSON e Preservação de Tipos (`checklist-v1.json` 3.0)

O payload estrutural (`SchemaJson`) de qualquer checklist no editor **não muda o contrato** de `checklist-v1.json`:
- Raiz: `schemaVersion` (`"3.0"`), `supersedes`, `participantRoles` (`0..10`), `scales` (`0..5`), `groups`.
- Grupo: `groupUid` (`group_<uuid>`), `id` (legacyId `grp_*`), `order` (`>= 1`), `defaultDualRole`, `rolePairId` (`0..3`), `participantRoles`, `languageStringKey`, `origin` (`0 = Base`, `1 = Custom`), `items`.
- Pergunta: `questionUid` (`question_<uuid>`), `groupUid`, `id` (legacyId `item_*`), `groupId`, `participantRoles`, `type` (`0 = SingleChoice`, `1 = MultipleChoice`, `2 = RestrictedText`, `3 = ScaleMatrix`), `dualRole`, `rolePairId`, `allowOtherOption`, `maxLength`, `languageStringKey`, `order`, `origin`, `profileEligible`, `options` (quando `type` for `0` ou `1`).
- Opção: `optionUid` (`option_<uuid>`), `questionUid`, `id` (legacyId `opt_*`), `value` (igual ao `id` ou chave), `order`, `languageStringKey`.

### 5.2 Regra de Geração de `legacyId` Minificado e UIDs

| Cenário | `groupUid` / `questionUid` / `optionUid` | `id` (`legacyId`) | `origin` |
|---|---|---|---|
| Item herdado de `BaseTemplate` ou `PracticeTemplate` | **Preservado** exatamente como veio do modelo | **Preservado** exatamente como veio do modelo | `Base (0)` |
| Item removido pelo usuário durante a edição de um clone | Removido do JSON do `UserCustom` | Removido do JSON do `UserCustom` | — |
| Novo grupo / pergunta / opção adicionado pelo usuário (em clone ou do zero) | Novo UUID v4 com prefixo (`group_`, `question_`, `option_`) | Gerado automaticamente de forma **minificada** a partir do título digitado | `Custom (1)` (ou `Base (0)` quando criado por `Admin` em template oficial) |

**Algoritmo determinístico de geração do `legacyId` minificado:**
1. Remover acentos (decomposição Unicode NFD + remoção de diacríticos).
2. Converter para minúsculas e substituir qualquer sequência não `[a-z0-9]` por `_`.
3. Remover `_` iniciais/finais e colapsar `__` consecutivos.
4. Aplicar prefixo por tipo: `grp_` (grupo), `item_` (pergunta), `opt_` (opção).
5. Truncar o slug em até `40` caracteres (mantendo o prefixo e evitando cortar deixando `_` no final).
6. Se o título resultar vazio (ex.: só pontuação/emoji), usar fallback curto do UID (`item_<8hex>`).
7. Verificar unicidade no escopo (grupos no schema, perguntas no schema, opções na pergunta); em colisão, adicionar sufixo `_2`, `_3`, etc.

Exemplo: Título `"Amarração com cordas de juta (Shibari básico)"` → `item_amarracao_com_cordas_de_juta_shibari`.

### 5.3 Regra de Validação de 100 Caracteres (FE + BE)

- **Perguntas (`label`)** e **Opções de resposta (`options[].label`)** não podem ultrapassar **100 caracteres** (`trim` aplicado na contagem útil ou limite estrito de string).
- Também recomendamos limitar títulos de grupo e título do checklist em **100 caracteres** (configurável em separado no mesmo objeto de configuração).
- **Frontend:**
  - Centralizado em `environment.ts` e `environment.prod.ts`:
    ```ts
    checklistEditor: {
      maxTemplateTitleLength: 100,
      maxGroupTitleLength: 100,
      maxQuestionTextLength: 100,
      maxOptionTextLength: 100,
      maxQuestionHelpLength: 300,
      maxGroupDescriptionLength: 250,
    }
    ```
  - Formulários reativos usam `Validators.maxLength(environment.checklistEditor.maxQuestionTextLength)` e `maxlength` no input + contador visual (`72 / 100`).
- **Backend:**
  - `ChecklistEditorOptions` (`appsettings.json`, seção `"ChecklistEditor"`): `MaxQuestionTextLength = 100`, `MaxOptionTextLength = 100`, `FreePlanMaxCustomChecklists = 1`, `PaidPlanMaxCustomChecklists = 3`.
  - Validado por **FluentValidation** (`ChecklistTemplatePayloadValidator`) com mensagens localizadas nos `.resx` (`ValidationMessages.*.resx` / `ChecklistMessages.*.resx`).

### 5.4 Regra de Limite por Plano (`PlanTier`) via FluentValidation

- Usuário não autenticado: **0** (bloqueado pelo `[Authorize]` no BE e `authGuard` no FE).
- `PlanTier.Free (0)`: máximo **1** checklist ativo do tipo `UserCustom`.
- `PlanTier.Paid (1)`: máximo **3** checklists ativos do tipo `UserCustom` (fixo nesta entrega; estruturado via `ChecklistEditorOptions` + switch/tabela por `PlanTier` para futuros planos).
- Se o usuário atingir o limite e tentar criar um novo `UserCustom` (do zero ou clonando template), o validator FluentValidation (`ChecklistTemplatePlanLimitValidator`) bloqueia com erro `409 Conflict` ou `400 Bad Request` contendo `messageKey = "ChecklistEditor.PlanLimitReached"` e detalhe da cota atual vs. máxima.
- Edição (`PUT`) ou exclusão (`DELETE`) de um `UserCustom` já existente não consome nova cota.

### 5.5 Personalização de Cores das Escalas

- Por padrão, ao criar do zero ou clonar um template, as **6 escalas** (`0..5`) vêm com as cores oficiais do `checklist-v1.json`:
  - `0` (`NotApplicable`): `#546E7A` / texto `#FFFFFF`
  - `1` (`HardLimit`): `#D32F2F` / texto `#FFFFFF`
  - `2` (`SoftLimit`): `#F57C00` / texto `#111827`
  - `3` (`Curious`): `#FBC02D` / texto `#111827`
  - `4` (`Enjoy`): `#388E3C` / texto `#FFFFFF`
  - `5` (`Favorite`): `#7B1FA2` / texto `#FFFFFF`
- Na interface do editor, a barra de escalas exibe cada escala com um **botão/ícone de paleta de cores** (`fa-solid fa-palette` + swatch atual).
- Ao alterar a cor (`input type="color"` ou presets rápidos acessíveis), o sistema:
  1. Valida formato hex `#RRGGBB` (FE + FluentValidation no BE).
  2. Calcula automaticamente a luminância relativa WCAG 2.1 e define `contrastColor` como `#FFFFFF` ou `#111827`.
  3. Oferece botão **"Restaurar cores padrão"** em um clique.

### 5.6 Painel Administrativo (`/manager`)

- Acessível somente via URL `/manager` por usuários com `AccountKind.Admin`.
- Exibe:
  - **KPIs rápidos:** Total de Modelos Oficiais, Modelos por Categoria, Sugestões Pendentes de Aprovação.
  - **Filtros limpos:** Tipo (`BaseTemplate`, `PracticeTemplate`, `UserSuggested`), Categoria (`ChecklistCategoryType`), Status (`Draft`, `Published`, `PendingApproval`, `Rejected`, `Archived`) e busca textual por título.
  - **Abas ou seções organizadas:**
    1. **Modelos Oficiais (`BaseTemplate` e `PracticeTemplate`)**: listagem em cards/tabela responsiva com badges de tipo, categoria, status, versão, quantidade de grupos/perguntas, data de atualização e ações rápidas (Editar no Editor, Duplicar, Publicar/Arquivar, Excluir rascunho).
    2. **Sugestões de Usuários (`UserSuggested`)**: fila de aprovação com prévia estrutural (grupos/perguntas), categoria sugerida, ações **Aprovar como Modelo** (permite escolher se vira `PracticeTemplate` ou `BaseTemplate` e ajustar categoria antes de publicar) e **Rejeitar** (com campo de justificativa).

### 5.7 Editor de Checklist do Usuário e Compatibilidade Mobile/PWA

- **Área do Usuário (`/checklist/editor`):**
  - **Hub inicial:** seção "Meus Checklists" (com indicador de cota `1/1` no Free ou `X/3` no Paid + botão "Criar do zero") e seção "Biblioteca de Modelos" (`BaseTemplate` + `PracticeTemplate` publicados, filtráveis por categoria, com "Usar este modelo").
  - **Tela do Editor (`/checklist/editor/new` e `/checklist/editor/:id`):**
    - Cabeçalho compacto: Título do checklist, Categoria, Idioma principal, Status, Contador de itens, Salvar, Pré-visualizar/Preencher, Sugerir como modelo.
    - **Toolbox lateral (desktop `>= 1024px`) / Barra fixa inferior + Bottom Sheet (mobile/tablet):**
      - Botões arrastáveis (`cdkDrag`) e clicáveis para adicionar: Novo Grupo, Pergunta de Escala (`ScaleMatrix`), Escolha Única (`SingleChoice`), Múltipla Escolha (`MultipleChoice`), Texto Restrito (`RestrictedText`).
      - Configuração rápida da pergunta selecionada: Categoria/Grupo, Tipo de pergunta, `dualRole` + `rolePairId`, `participantRoles` (chips), `allowOtherOption`, `profileEligible` (quando elegível).
    - **Área central (Canvas do Checklist):**
      - Acordeão/cards de Grupos ordenáveis por drag-and-drop (`cdkDropList` + `cdkDragHandle`) e botões `↑`/`↓`.
      - Perguntas dentro do grupo reordenáveis dentro do grupo ou movíveis entre grupos, com badge de tipo, contador de caracteres (`max 100`), opções inline adicionáveis/removíveis (`max 100`), e ação de excluir.
- **Compatibilidade Android, iPhone e Modo Aplicativo (PWA):**
  - Testado logicamente para viewports `320px` (iPhone SE 1st gen), `360px` (Android padrão), `375px`–`390px` (iPhone 13/14/15), `412px`–`430px` (Android Large / iPhone Pro Max), tablets e desktop.
  - Uso de `100dvh`, `padding-bottom: calc(16px + env(safe-area-inset-bottom))`, `touch-action: pan-y` no container para não travar o scroll vertical ao tocar em itens, `cdkDragStartDelay="150"` no touch e alça dedicada (`cdkDragHandle`) para arrastar sem conflitar com rolagem.
  - Alvos clicáveis mínimo `44x44px` (WCAG / Apple HIG / Material Touch Target).

---

## 6. Diagrama de Arquitetura Integrada

```mermaid
flowchart TD
    subgraph Frontend ["Frontend Angular 22 (Zoneless + Signals + CDK DragDrop)"]
        GuardUser["authGuard"] --> EditorHub["/checklist/editor (Hub + Biblioteca de Modelos)"]
        GuardUser --> EditorCanvas["/checklist/editor/:id (Editor Visual + Toolbox + Mobile Sheet)"]
        GuardAdmin["authGuard + adminGuard"] --> ManagerPage["/manager (Painel Admin + Fila de Aprovação)"]
        
        EditorCanvas --> EnvLimits["environment.checklistEditor (max 100 chars)"]
        EditorCanvas --> LegacyGen["LegacyIdGenerator + ScaleContrastHelper"]
        EditorHub --> TemplateApi["ChecklistTemplateApiService"]
        EditorCanvas --> TemplateApi
        ManagerPage --> AdminApi["AdminChecklistTemplateApiService"]
        
        CatalogOrch["ChecklistCatalogService"] --> ApiCatalogAdapter["ApiCatalogAdapter (DB Templates)"]
        CatalogOrch --> StaticFallback["StaticJsonCatalogAdapter (Fallback)"]
        TextOrch["QuestionTextService"] --> TemplateTextProvider["TemplateQuestionTextProvider"]
        TextOrch --> I18nProvider["I18nQuestionTextProvider"]
    end

    subgraph Backend ["Backend .NET 10 (CQRS + FluentValidation + EF Core 9)"]
        TemplateApi --> UserCtrl["ChecklistTemplatesController (/api/v1/checklist-templates)"]
        AdminApi --> AdminCtrl["AdminChecklistTemplatesController (/api/v1/admin/checklist-templates)"]
        
        AdminCtrl --> PolicyAdmin["Policy: AdminOnly (AccountKind.Admin)"]
        UserCtrl --> PolicyBearer["Policy: Bearer (Logged-in Users)"]
        
        UserCtrl --> Validators["FluentValidation (100-char + PlanLimit Free=1 / Paid=3)"]
        AdminCtrl --> Validators
        Validators --> Service["ChecklistTemplateService"]
        Service --> Repo["ChecklistTemplateRepository"]
        Repo --> Db[("PostgreSQL kink_consent.ChecklistTemplates")]
        
        CatalogSvc["ChecklistSchemaCatalog"] --> DbProvider["DatabaseChecklistCatalogProvider"]
        DbProvider --> Db
    end
```

---

## 7. Riscos, Mitigações e Pontos de Atenção

| Risco | Impacto | Mitigação |
|---|---|---|
| **Incompatibilidade de checklists já preenchidos pelos usuários** | Alto | O seed inicial grava `checklist-v1.json` (`3.0`) com os mesmos UIDs congelados; `UserKinkCheclist.ChecklistTemplateId` é opcional (`null` = catálogo base `3.0`). |
| **Drag-and-drop travar o scroll em Android/iOS** | Alto | Usar `cdkDragHandle` explícito (ícone de arraste `fa-grip-vertical`), `cdkDragStartDelay="{ touch: 150, mouse: 0 }"` e oferecer botões `↑`/`↓` acessíveis em todos os itens/grupos. |
| **Vazamento de checklist privado (`UserCustom`) entre usuários** | Crítico | Toda query/command de leitura/escrita/exclusão no backend filtra obrigatoriamente por `OwnerUserKinkId == authenticatedUserId` quando `Type == UserCustom`, retornando `404` ou `403` sem revelar existência. |
| **Bypass de limite de 100 caracteres ou cota de plano via requisição direta na API** | Alto | Frontend usa `environment.checklistEditor` para UX imediata, mas o **FluentValidation no Backend** é a fonte soberana de bloqueio (`400`/`409`). |
| **Falta de paridade i18n ou templates hardcoded** | Médio | Novas chaves de UI entram em `pt-BR`, `en-US` e `es-ES` validadas por `npm.cmd run check:i18n`; textos criados pelos usuários ficam em `TranslationsJson` com fallback controlado via `QuestionTextService`. |
| **Exclusão de conta LGPD deixar registros órfãos** | Crítico | `UserKinkRepository.HardDeleteWithCascadeAsync` trata `ChecklistTemplates` e `DeleteAccountPanelComponent` limpa rascunhos locais do editor (`R-GOV-ACCOUNT-DELETION`). |
