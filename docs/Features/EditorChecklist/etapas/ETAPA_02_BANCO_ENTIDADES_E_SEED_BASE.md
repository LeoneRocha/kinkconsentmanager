# Etapa 02 — Banco de Dados, Entidades, Migration, Seed Base e LGPD Cascade

**Onda:** `EC-W2` · **Itens:** `EC-10` a `EC-16`  
**Dependências:** Etapa 01 (para referenciar `AccountKind` quando aplicável, ou executável em paralelo no modelo de domínio)  
**Bloqueia:** Etapas 03 e 04

---

## 1. Objetivo e Escopo

Criar os novos enumeradores de classificação de templates, a entidade `ChecklistTemplate`, a relação opcional em `UserKinkCheclist`, a configuração EF Core + migration PostgreSQL no schema `kink_consent`, o seed idempotente do catálogo base (`checklist-v1.json` 3.0) e a integração obrigatória com a exclusão definitiva de conta (`R-GOV-ACCOUNT-DELETION`).

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`backend/Core/KinkConsentManager.Core/`) | Descrição |
|---|---|---|
| Criar | `Domain/Enums/ChecklistTemplateType.cs` | Enum congelado base 0 (`BaseTemplate=0`, `UserCustom=1`, `PracticeTemplate=2`, `UserSuggested=3`) |
| Criar | `Domain/Enums/ChecklistTemplateStatus.cs` | Enum congelado base 0 (`Draft=0`, `Published=1`, `PendingApproval=2`, `Approved=3`, `Rejected=4`, `Archived=5`) |
| Criar | `Domain/Enums/ChecklistCategoryType.cs` | Enum congelado base 0 (`General=0`, `ShibariRopePlay=1`, ..., `Other=8`) |
| Criar | `Domain/Entities/ChecklistTemplate.cs` | Entidade principal da tabela `ChecklistTemplates` |
| Alterar | `Domain/Entities/UserKink.cs` | Coleção `ChecklistTemplates` |
| Alterar | `Domain/Entities/UserKinkCheclist.cs` | FK opcional `ChecklistTemplateId` + navegação `ChecklistTemplate` |
| Criar | `Infrastructure/Data/Configurations/ChecklistTemplateConfiguration.cs` | Mapeamento EF Core (`kink_consent.ChecklistTemplates`, `jsonb`, índices, FKs) |
| Alterar | `Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs` | FK `ChecklistTemplateId` com `OnDelete(DeleteBehavior.SetNull)` |
| Alterar | `Infrastructure/Data/KinkConsentManagerDbContext.cs` | `DbSet<ChecklistTemplate> ChecklistTemplates` |
| Criar | `Infrastructure/Migrations/PostgreSql/<Timestamp>_AddChecklistTemplates.cs` | Migration PostgreSQL para tabela e FK |
| Criar | `Infrastructure/DataSeed/ChecklistTemplateSeeder.cs` (e host/initializer se aplicável) | Seed idempotente do `BaseTemplate` a partir de `checklist-v1.json` |
| Alterar | `Infrastructure/Repositories/UserKinkRepository.cs` | Atualizar `HardDeleteWithCascadeAsync` conforme `R-GOV-ACCOUNT-DELETION` |
| Alterar | `KinkConsentManager.Core.Tests/Infrastructure/Repositories/UserKinkRepositoryTests.cs` | Regressão de exclusão definitiva de conta com `ChecklistTemplates` |

---

## 3. Especificação Técnica Detalhada

### 3.1 Enumeradores (`Domain/Enums/`)
- Todos herdam `: short`, começam em `0`, e possuem XML docs em português alinhados ao projeto.
- Nunca reordenar ou reutilizar valores.

### 3.2 Entidade `ChecklistTemplate`
Campos obrigatórios:
- `PublicId` (`Guid`, default `Guid.NewGuid()`)
- `Code` (`string?`, até `80` chars — ex.: `"base-general-v3"`)
- `Type` (`ChecklistTemplateType`)
- `Status` (`ChecklistTemplateStatus`)
- `Category` (`ChecklistCategoryType`)
- `SchemaVersion` (`string`, default `"3.0"`)
- `DefaultLanguage` (`string`, default `"pt-BR"`)
- `SupportedLanguagesJson` (`string`, default `"[\"pt-BR\",\"en-US\",\"es-ES\"]"`)
- `Title` (`string`, max `100` chars)
- `Description` (`string?`, max `500` chars)
- `SchemaJson` (`string`, `jsonb` contendo a estrutura completa do `checklist-v1.json` 3.0)
- `TranslationsJson` (`string`, `jsonb` contendo o pacote `{ defaultLanguage, supportedLanguages, translations }`)
- `OwnerUserKinkId` (`long?`) + `OwnerUserKink` (`UserKink?`)
- `SourceTemplateId` (`long?`) + `SourceTemplate` (`ChecklistTemplate?`)
- `ReviewedByUserKinkId` (`long?`) + `ReviewedByUserKink` (`UserKink?`)
- `ReviewedAtUtc` (`DateTime?`)
- `ReviewNotes` (`string?`, max `500`)
- `GroupCount` (`int`) e `QuestionCount` (`int`)
- `Version` (`int`, `IsConcurrencyToken()`, default `1`)

### 3.3 Índices e Constraints EF Core (`ChecklistTemplateConfiguration`)
- Tabela: `ChecklistTemplates`, schema `kink_consent`.
- `PublicId`: único (`IX_ChecklistTemplates_PublicId`).
- `Code`: índice único filtrado (`HasFilter("\"Code\" IS NOT NULL")`).
- Índice composto `IX_ChecklistTemplates_Type_Status_Category`.
- Índice composto `IX_ChecklistTemplates_OwnerUserKinkId_Type_IsActive`.
- Colunas `SchemaJson`, `TranslationsJson` e `SupportedLanguagesJson` mapeadas como `jsonb` no PostgreSQL (usando o mesmo padrão de detecção de provedor ou configuração de `UserKinkProfileConfiguration` / `UserKinkChecklistShareConfiguration` para compatibilidade com testes InMemory!).

### 3.4 Seed Idempotente (`ChecklistTemplateSeeder`)
- Ler o recurso embutido `Infrastructure/Schemas/checklist-v1.json` via `EmbeddedChecklistCatalogProvider` ou `Assembly.GetManifestResourceStream`.
- Verificar se já existe registro com `Code == "base-general-v3"` (`Type == BaseTemplate`):
  - Se não existir: inserir com `Status = Published`, `Category = General`, `SchemaVersion = "3.0"`, `DefaultLanguage = "pt-BR"`, `SupportedLanguagesJson = ["pt-BR","en-US","es-ES"]`, `Title = "Checklist Base Completo"`, `SchemaJson = <conteúdo checklist-v1.json>`, `TranslationsJson = {}` (para itens `Origin = Base`, o frontend resolve via `I18nQuestionTextProvider` quando não houver override em `TranslationsJson`, ou opcionalmente pré-carregar títulos base), `GroupCount` e `QuestionCount` calculados.
  - Se já existir: não sobrescrever edições posteriores feitas pelo `Admin` no `/manager`.
- Deve ser seguro executar múltiplas vezes (idempotente) e também utilizável pelos testes de integração.

### 3.5 Governança LGPD (`R-GOV-ACCOUNT-DELETION`)
Em `UserKinkRepository.HardDeleteWithCascadeAsync(long userId, CancellationToken ct)`:
1. Buscar `ChecklistTemplates` onde `OwnerUserKinkId == userId`:
   - Remover todos com `Type == ChecklistTemplateType.UserCustom` ou `(Type == ChecklistTemplateType.UserSuggested && Status != ChecklistTemplateStatus.Approved)`.
   - Para registros já promovidos/oficiais (`Type == BaseTemplate || Type == PracticeTemplate` ou `Status == Approved`) que porventura tenham `OwnerUserKinkId == userId`, limpar `OwnerUserKinkId = null` para não apagar modelos da biblioteca pública nem deixar referência órfã.
2. Para registros onde `ReviewedByUserKinkId == userId`, limpar `ReviewedByUserKinkId = null`.
3. Garantir remoção/desvinculação antes de remover `UserKink`, mantendo compatibilidade com EF InMemory e PostgreSQL.

---

## 4. Critérios de Aceite e Validação

- [ ] Migration `AddChecklistTemplates` gerada e aplicável sem warnings de pending model changes.
- [ ] Seed insere o catálogo base `3.0` (`base-general-v3`) exatamente uma vez e sem falhas.
- [ ] `UserKinkRepositoryTests` comprova exclusão em cascata de `UserCustom` e preservação desvinculada de modelos oficiais quando um usuário é excluído.
- **Comandos de validação (em `backend/`):**
  - `dotnet build KinkConsentManager.sln -c Release`
  - `dotnet test KinkConsentManager.sln -c Release`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 02** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_02_BANCO_ENTIDADES_E_SEED_BASE.md` e `docs/PROJECT_GUIDELINES.md`. Crie os enums `ChecklistTemplateType`, `ChecklistTemplateStatus`, `ChecklistCategoryType`, a entidade `ChecklistTemplate`, o mapeamento EF Core + migration PostgreSQL, o seed idempotente do catálogo `3.0` e a limpeza obrigatória em `UserKinkRepository.HardDeleteWithCascadeAsync` (`R-GOV-ACCOUNT-DELETION`) com testes em `UserKinkRepositoryTests`. Atualize os itens `EC-10` a `EC-16` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
