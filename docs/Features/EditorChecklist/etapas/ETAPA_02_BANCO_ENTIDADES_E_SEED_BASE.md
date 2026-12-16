# Etapa 02 — Banco de Dados, Entidades, Migration, Seed Base e LGPD Cascade

**Onda:** `EC-W2` · **Itens:** `EC-10` a `EC-16`  
**Dependências:** Nenhuma (paralelizável com Etapa 01)  
**Bloqueia:** Etapas 03 e 04

---

## 1. Objetivo e Escopo

Modelar e persistir os templates de checklist no banco PostgreSQL (`kink_consent.ChecklistTemplates`), criar os enumeradores numéricos congelados, relacionar opcionalmente `UserKinkCheclist` ao template utilizado, gerar a migration EF Core, implementar o seed idempotente do catálogo `3.0` a partir de `checklist-v1.json` e garantir a exclusão/anonimização LGPD em `UserKinkRepository.HardDeleteWithCascadeAsync`.

---

## 2. Arquivos a Criar / Alterar

| Ação | Caminho (`backend/Core/KinkConsentManager.Core/`) | Descrição |
|---|---|---|
| Criar | `Domain/Enums/ChecklistTemplateType.cs` | Enum `short` base 0 (`BaseTemplate=0`, `UserCustom=1`, `PracticeTemplate=2`, `UserSuggested=3`) |
| Criar | `Domain/Enums/ChecklistTemplateStatus.cs` | Enum `short` base 0 (`Draft=0`, `Published=1`, `PendingApproval=2`, `Approved=3`, `Rejected=4`, `Archived=5`) |
| Criar | `Domain/Enums/ChecklistCategoryType.cs` | Enum `short` base 0 (`General=0`, `ShibariRopePlay=1`, ..., `Other=8`) |
| Criar | `Domain/Entities/ChecklistTemplate.cs` | Entidade principal |
| Alterar | `Domain/Entities/UserKink.cs` e `Domain/Entities/UserKinkCheclist.cs` | Navegações e `ChecklistTemplateId` opcional |
| Criar | `Infrastructure/Data/Configurations/ChecklistTemplateConfiguration.cs` | Mapeamento Fluent API (`kink_consent.ChecklistTemplates`, `jsonb`, índices, FKs) |
| Alterar | `Infrastructure/Data/Configurations/UserKinkCheclistConfiguration.cs` | FK `ChecklistTemplateId` com `OnDelete(DeleteBehavior.SetNull)` |
| Alterar | `Infrastructure/Data/KinkConsentManagerDbContext.cs` | `DbSet<ChecklistTemplate> ChecklistTemplates` |
| Criar | `Infrastructure/Migrations/PostgreSql/<Timestamp>_AddChecklistTemplates.cs` | Migration PostgreSQL |
| Criar | `Infrastructure/DataSeed/ChecklistTemplateSeeder.cs` | Seed idempotente do `BaseTemplate` (`base-general-v3`) |
| Alterar | `Infrastructure/Repositories/UserKinkRepository.cs` | Cascata LGPD em `HardDeleteWithCascadeAsync` |
| Alterar | `KinkConsentManager.Core.Tests/Infrastructure/Repositories/UserKinkRepositoryTests.cs` | Testes de regressão LGPD + testes do seeder |

---

## 3. Especificação e Exemplos de Código

### 3.1 Enumeradores (`Domain/Enums/`)
```csharp
namespace KinkConsentManager.Core.Domain.Enums;

public enum ChecklistTemplateType : short
{
    BaseTemplate = 0,
    UserCustom = 1,
    PracticeTemplate = 2,
    UserSuggested = 3
}

public enum ChecklistTemplateStatus : short
{
    Draft = 0,
    Published = 1,
    PendingApproval = 2,
    Approved = 3,
    Rejected = 4,
    Archived = 5
}

public enum ChecklistCategoryType : short
{
    General = 0,
    ShibariRopePlay = 1,
    ImpactPlay = 2,
    DominanceSubmission = 3,
    SensoryPlay = 4,
    RoleplayPetPlay = 5,
    Fetish = 6,
    AftercareSafety = 7,
    Other = 8
}
```

### 3.2 `UserKinkCheclist.cs` & `UserKinkCheclistConfiguration.cs`
Em `Domain/Entities/UserKinkCheclist.cs`:
```csharp
/// <summary>Template de checklist utilizado como base deste preenchimento (<c>null</c> = catálogo base padrão 3.0).</summary>
public long? ChecklistTemplateId { get; set; }

/// <summary>Template associado quando preenchido a partir de modelo específico ou customizado.</summary>
public virtual ChecklistTemplate? ChecklistTemplate { get; set; }
```
Em `UserKinkCheclistConfiguration.cs`:
```csharp
entity.HasIndex(r => r.ChecklistTemplateId)
    .HasDatabaseName("IX_UserKinkCheclists_ChecklistTemplateId");

entity.HasOne(r => r.ChecklistTemplate)
    .WithMany(t => t.UserChecklists)
    .HasForeignKey(r => r.ChecklistTemplateId)
    .OnDelete(DeleteBehavior.SetNull);
```

### 3.3 `ChecklistTemplateSeeder.cs`
```csharp
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Infrastructure.Schemas.Providers;
using Microsoft.EntityFrameworkCore;

namespace KinkConsentManager.Core.Infrastructure.DataSeed;

public static class ChecklistTemplateSeeder
{
    public const string BaseGeneralCode = "base-general-v3";

    public static async Task SeedDefaultBaseTemplateAsync(
        KinkConsentManagerDbContext dbContext,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(dbContext);

        var alreadyExists = await dbContext.ChecklistTemplates
            .AnyAsync(t => t.Code == BaseGeneralCode, cancellationToken);
        if (alreadyExists)
        {
            return;
        }

        var embeddedProvider = new EmbeddedChecklistCatalogProvider();
        var raw = await embeddedProvider.LoadAsync(new ChecklistCatalogRequest("3.0"), cancellationToken);
        var parsed = ChecklistCatalogParser.Parse(raw.Content);

        var entity = new ChecklistTemplate
        {
            PublicId = Guid.Parse("11111111-1111-4111-8111-111111111111"),
            Code = BaseGeneralCode,
            Type = ChecklistTemplateType.BaseTemplate,
            Status = ChecklistTemplateStatus.Published,
            Category = ChecklistCategoryType.General,
            SchemaVersion = parsed.SchemaVersion,
            DefaultLanguage = "pt-BR",
            SupportedLanguagesJson = "[\"pt-BR\",\"en-US\",\"es-ES\"]",
            Title = "Checklist Base Completo",
            Description = "Modelo oficial geral cobrindo todas as categorias de práticas e consentimento.",
            SchemaJson = raw.Content,
            TranslationsJson = "{\"defaultLanguage\":\"pt-BR\",\"supportedLanguages\":[\"pt-BR\",\"en-US\",\"es-ES\"],\"translations\":{}}",
            GroupCount = parsed.Groups.Count,
            QuestionCount = parsed.Items.Count,
            Version = 1,
            IsActive = true
        };

        dbContext.ChecklistTemplates.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
```
> **Nota importante:** executar `ChecklistTemplateSeeder.SeedDefaultBaseTemplateAsync` na inicialização da API (após migrations) de forma idempotente, evitando embutir 60 KB de JSON dentro de `HasData` da migration.

### 3.4 LGPD Cascade (`UserKinkRepository.HardDeleteWithCascadeAsync`)
```csharp
var ownedTemplates = await _context.Set<ChecklistTemplate>()
    .Where(t => t.OwnerUserKinkId == userKinkId)
    .ToListAsync(cancellationToken);

var templatesToDelete = ownedTemplates
    .Where(t => t.Type == ChecklistTemplateType.UserCustom
             || (t.Type == ChecklistTemplateType.UserSuggested && t.Status != ChecklistTemplateStatus.Approved))
    .ToList();

foreach (var promoted in ownedTemplates.Except(templatesToDelete))
{
    promoted.OwnerUserKinkId = null;
}

var reviewedTemplates = await _context.Set<ChecklistTemplate>()
    .Where(t => t.ReviewedByUserKinkId == userKinkId)
    .ToListAsync(cancellationToken);

foreach (var reviewed in reviewedTemplates)
{
    reviewed.ReviewedByUserKinkId = null;
}

if (templatesToDelete.Count > 0)
{
    _context.Set<ChecklistTemplate>().RemoveRange(templatesToDelete);
}
```

### 3.5 Gerando a Migration PostgreSQL
Executar no diretório `backend/`:
```powershell
dotnet ef migrations add AddChecklistTemplates `
  --project Core/KinkConsentManager.Core/KinkConsentManager.Core.csproj `
  --startup-project APIs/KinkConsentManager.API/KinkConsentManager.API.csproj `
  --context KinkConsentManagerDbContextPostgreSql `
  --output-dir Infrastructure/Migrations/PostgreSql
```

---

## 4. Critérios de Aceite e Validação

- [ ] Migration `AddChecklistTemplates` criada sem pendências no modelo EF Core.
- [ ] `ChecklistTemplateSeeder` é idempotente e preenche `GroupCount` e `QuestionCount` corretamente.
- [ ] `UserKinkRepositoryTests` valida exclusão de `UserCustom` e anonimização de modelos oficiais na exclusão de conta (`R-GOV-ACCOUNT-DELETION`).
- **Comandos (em `backend/`):**
  - `dotnet build KinkConsentManager.sln -c Release`
  - `dotnet test KinkConsentManager.sln -c Release`

---

## 5. Prompt Pronto para Delegação

> Implemente a **Etapa 02** da feature `EditorChecklist` seguindo `docs/Features/EditorChecklist/etapas/ETAPA_02_BANCO_ENTIDADES_E_SEED_BASE.md` e `docs/PROJECT_GUIDELINES.md`. Crie os enums `ChecklistTemplateType`, `ChecklistTemplateStatus` e `ChecklistCategoryType`, a entidade `ChecklistTemplate`, as configurações EF Core (`ChecklistTemplateConfiguration` e ajuste em `UserKinkCheclistConfiguration`), gere a migration PostgreSQL, implemente `ChecklistTemplateSeeder` e atualize `UserKinkRepository.HardDeleteWithCascadeAsync` com cobertura em `UserKinkRepositoryTests`. Atualize `EC-10` a `EC-16` em `CHECKLIST_IMPLEMENTACAO_PROGRESSO.md`.
