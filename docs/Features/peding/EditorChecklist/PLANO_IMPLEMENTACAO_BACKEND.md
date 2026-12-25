# Plano de Implementação — Backend (.NET 10 + EF Core 9 + FluentValidation + SmartCoreHub.Core.SDK)

**Projeto:** KinkConsentManager · **Feature:** `EditorChecklist`  
**Data:** 16/12/2026 · **Versão:** 2.0 (alinhado 1:1 com `SmartCoreHub.Core.SDK` e contratos ativos)  
**Caminhos relativos a:** `backend/Core/KinkConsentManager.Core/` (salvo quando indicado `backend/APIs/KinkConsentManager.API/` ou `*.Tests/`).

---

## 1. Princípios Técnicos do Backend

1. **Contratos reais do SDK:**
   - Commands implementam `ICommand<TResponseDto>` e `ICommandHandler<TCommand, TResponseDto>` (`HandleAsync`).
   - Queries implementam `IQuery<TResponseDto>` e `IQueryHandler<TQuery, TResponseDto>` (`HandleAsync`).
   - Controllers herdam `BaseApiController`, injetam `IApplicationDispatcher` (`SendAsync` / `QueryAsync`) e extraem o usuário com `UserClaimsHelper.TryGetUserId(User).GetValueOrDefault()`.
2. **Enums numéricos congelados (base 0):** todos os enums herdam `: short`, iniciam em `0` e nunca reordenam valores.
3. **FluentValidation soberano:**
   - Limite de `100` caracteres em pergunta e opção (`ChecklistEditorOptions` + `UpsertChecklistTemplateRequestValidator`).
   - Cotas por plano (`Free = 1`, `Paid = 3`) via `ChecklistTemplatePlanLimitValidator`, seguindo exatamente `ChecklistPlanLimitValidator`.
   - Mensagens via `IValidationMessageService` com `.WithErrorCode(...)` e `.WithMessageKey(...)` e `.resx` em `en-US`, `pt-BR`, `es-ES`.
4. **Compatibilidade PostgreSQL + EF InMemory:** colunas `jsonb` funcionam em PostgreSQL; nas configurações e testes InMemory usar o mesmo padrão já adotado em `UserKinkProfileConfiguration` / `UserKinkCheclistConfiguration`.
5. **Governança LGPD (`R-GOV-ACCOUNT-DELETION`):** `UserKinkRepository.HardDeleteWithCascadeAsync` limpa `ChecklistTemplates` do usuário excluído sem perder modelos públicos aprovados.

---

## 2. Etapa 01 — Autenticação, Claims e Política `AdminOnly`

### 2.1 `Service/Security/JwtTokenService.cs`
Adicionar claims não-PII em `GenerateAccessToken(UserKink user)`:

```csharp
var claims = JwtAccessTokenService
    .BuildStandardAccessClaims(user.Id, user.Login, string.Empty)
    .Where(c =>
        !string.Equals(c.Type, JwtRegisteredClaimNames.Email, StringComparison.OrdinalIgnoreCase) &&
        !string.Equals(c.Type, ClaimTypes.Email, StringComparison.OrdinalIgnoreCase))
    .ToList();

claims.Add(new Claim("login", user.Login));
claims.Add(new Claim("account_kind", ((short)user.AccountKind).ToString(CultureInfo.InvariantCulture)));
claims.Add(new Claim("plan_tier", ((short)user.PlanTier).ToString(CultureInfo.InvariantCulture)));

if (user.AccountKind == AccountKind.Admin)
{
    claims.Add(new Claim(ClaimTypes.Role, nameof(AccountKind.Admin)));
}

return _accessTokens.GenerateAccessToken(claims);
```

### 2.2 `Domain/DTOs/Authentication/UserKinkDto.cs` & `KinkConsentManagerMapperlyMapper.cs`

```csharp
// Em UserKinkDto:
public AccountKind AccountKind { get; init; } = AccountKind.General;
public PlanTier PlanTier { get; init; } = PlanTier.Free;
```
Como `UserKink` já possui `AccountKind` e `PlanTier`, `KinkConsentManagerMapperlyMapper.MapToUserKinkDto(UserKink source)` mapeia automaticamente ambos os campos em tempo de compilação.

### 2.3 `Service/API/DI/AuthenticationExtensions.cs`

```csharp
public const string AdminOnlyPolicyName = "AdminOnly";

// Dentro de AddJwtAuthentication:
services.AddAuthorizationBuilder()
    .AddPolicy(AdminOnlyPolicyName, policy =>
        policy.RequireAuthenticatedUser()
              .RequireClaim("account_kind", ((short)AccountKind.Admin).ToString(CultureInfo.InvariantCulture)));
```

---

## 3. Etapa 02 — Enums, Entidade `ChecklistTemplate`, Migration, Seed e LGPD

### 3.1 Novos Enumeradores (`Domain/Enums/`)

```csharp
namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Classificação de origem/visibilidade do modelo de checklist.</summary>
public enum ChecklistTemplateType : short
{
    BaseTemplate = 0,
    UserCustom = 1,
    PracticeTemplate = 2,
    UserSuggested = 3
}

/// <summary>Ciclo de vida e publicação do modelo de checklist.</summary>
public enum ChecklistTemplateStatus : short
{
    Draft = 0,
    Published = 1,
    PendingApproval = 2,
    Approved = 3,
    Rejected = 4,
    Archived = 5
}

/// <summary>Categoria temática de práticas do checklist.</summary>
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

### 3.2 Entidade `ChecklistTemplate` (`Domain/Entities/ChecklistTemplate.cs`)

```csharp
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

public class ChecklistTemplate : LongEntityBase
{
    public Guid PublicId { get; set; } = Guid.NewGuid();
    public string? Code { get; set; }
    public ChecklistTemplateType Type { get; set; } = ChecklistTemplateType.UserCustom;
    public ChecklistTemplateStatus Status { get; set; } = ChecklistTemplateStatus.Draft;
    public ChecklistCategoryType Category { get; set; } = ChecklistCategoryType.General;
    public string SchemaVersion { get; set; } = "3.0";
    public string DefaultLanguage { get; set; } = "pt-BR";
    public string SupportedLanguagesJson { get; set; } = "[\"pt-BR\"]";
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string SchemaJson { get; set; } = string.Empty;
    public string TranslationsJson { get; set; } = "{}";
    public long? OwnerUserKinkId { get; set; }
    public long? SourceTemplateId { get; set; }
    public long? ReviewedByUserKinkId { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }
    public string? ReviewNotes { get; set; }
    public int GroupCount { get; set; }
    public int QuestionCount { get; set; }
    public int Version { get; set; } = 1;

    public virtual UserKink? OwnerUserKink { get; set; }
    public virtual ChecklistTemplate? SourceTemplate { get; set; }
    public virtual UserKink? ReviewedByUserKink { get; set; }
    public virtual ICollection<UserKinkCheclist> UserChecklists { get; set; } = new List<UserKinkCheclist>();
}
```

### 3.3 `Infrastructure/Data/Configurations/ChecklistTemplateConfiguration.cs`

```csharp
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace KinkConsentManager.Core.Infrastructure.Data.Configurations;

public sealed class ChecklistTemplateConfiguration : IEntityTypeConfiguration<ChecklistTemplate>
{
    public void Configure(EntityTypeBuilder<ChecklistTemplate> entity)
    {
        entity.ToTable("ChecklistTemplates");
        entity.HasKey(t => t.Id);
        entity.Property(t => t.Id).ValueGeneratedOnAdd();

        entity.Property(t => t.PublicId).IsRequired().HasDefaultValueSql("gen_random_uuid()");
        entity.Property(t => t.Code).HasMaxLength(80).IsRequired(false);
        entity.Property(t => t.Type).HasConversion<short>().IsRequired();
        entity.Property(t => t.Status).HasConversion<short>().IsRequired().HasDefaultValue(ChecklistTemplateStatus.Draft);
        entity.Property(t => t.Category).HasConversion<short>().IsRequired().HasDefaultValue(ChecklistCategoryType.General);
        entity.Property(t => t.SchemaVersion).HasMaxLength(20).IsRequired().HasDefaultValue("3.0");
        entity.Property(t => t.DefaultLanguage).HasMaxLength(10).IsRequired().HasDefaultValue("pt-BR");
        entity.Property(t => t.SupportedLanguagesJson).HasColumnType("jsonb").IsRequired();
        entity.Property(t => t.Title).HasMaxLength(100).IsRequired();
        entity.Property(t => t.Description).HasMaxLength(500).IsRequired(false);
        entity.Property(t => t.SchemaJson).HasColumnType("jsonb").IsRequired();
        entity.Property(t => t.TranslationsJson).HasColumnType("jsonb").IsRequired();
        entity.Property(t => t.ReviewNotes).HasMaxLength(500).IsRequired(false);
        entity.Property(t => t.GroupCount).IsRequired().HasDefaultValue(0);
        entity.Property(t => t.QuestionCount).IsRequired().HasDefaultValue(0);
        entity.Property(t => t.Version).IsConcurrencyToken().IsRequired().HasDefaultValue(1);
        entity.Property(t => t.CreatedAt).IsRequired();
        entity.Property(t => t.UpdatedAt).IsRequired();
        entity.Property(t => t.IsActive).IsRequired().HasDefaultValue(true);

        entity.HasIndex(t => t.PublicId).IsUnique().HasDatabaseName("IX_ChecklistTemplates_PublicId");
        entity.HasIndex(t => t.Code).IsUnique().HasFilter("\"Code\" IS NOT NULL").HasDatabaseName("IX_ChecklistTemplates_Code");
        entity.HasIndex(t => new { t.Type, t.Status, t.Category }).HasDatabaseName("IX_ChecklistTemplates_Type_Status_Category");
        entity.HasIndex(t => new { t.OwnerUserKinkId, t.Type, t.IsActive }).HasDatabaseName("IX_ChecklistTemplates_Owner_Type_Active");

        entity.HasOne(t => t.OwnerUserKink)
            .WithMany(u => u.ChecklistTemplates)
            .HasForeignKey(t => t.OwnerUserKinkId)
            .OnDelete(DeleteBehavior.SetNull);

        entity.HasOne(t => t.SourceTemplate)
            .WithMany()
            .HasForeignKey(t => t.SourceTemplateId)
            .OnDelete(DeleteBehavior.SetNull);

        entity.HasOne(t => t.ReviewedByUserKink)
            .WithMany()
            .HasForeignKey(t => t.ReviewedByUserKinkId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}
```

### 3.4 Exclusão LGPD em `UserKinkRepository.HardDeleteWithCascadeAsync`

Em `Infrastructure/Repositories/UserKinkRepository.cs` (seguindo `R-GOV-ACCOUNT-DELETION`):

```csharp
var ownedTemplates = await _context.Set<ChecklistTemplate>()
    .Where(t => t.OwnerUserKinkId == userKinkId)
    .ToListAsync(cancellationToken);

var templatesToRemove = ownedTemplates
    .Where(t => t.Type == ChecklistTemplateType.UserCustom
             || (t.Type == ChecklistTemplateType.UserSuggested && t.Status != ChecklistTemplateStatus.Approved))
    .ToList();

var templatesToAnonymize = ownedTemplates
    .Except(templatesToRemove)
    .ToList();

foreach (var template in templatesToAnonymize)
{
    template.OwnerUserKinkId = null;
}

var reviewedTemplates = await _context.Set<ChecklistTemplate>()
    .Where(t => t.ReviewedByUserKinkId == userKinkId)
    .ToListAsync(cancellationToken);

foreach (var reviewed in reviewedTemplates)
{
    reviewed.ReviewedByUserKinkId = null;
}

if (templatesToRemove.Count > 0)
{
    _context.Set<ChecklistTemplate>().RemoveRange(templatesToRemove);
}
```

### 3.5 Seed Idempotente (`ChecklistTemplateSeeder`)

- Carrega `Infrastructure/Schemas/checklist-v1.json` via `EmbeddedChecklistCatalogProvider`.
- Faz parse em `ChecklistCatalogParser` para extrair `GroupCount` e `QuestionCount`.
- Se `await dbContext.ChecklistTemplates.AnyAsync(t => t.Code == "base-general-v3", ct)` for `false`, insere o registro oficial `BaseTemplate` (`Status = Published`, `Category = General`, `SchemaVersion = "3.0"`, `OwnerUserKinkId = null`).

---

## 4. Etapa 03 — Opções, Validadores FluentValidation e Serviços

### 4.1 `ChecklistEditorOptions` (`Domain/Options/ChecklistEditorOptions.cs`)

> **Paridade com o Frontend:** os valores padrão abaixo (`100` caracteres, etc.) devem permanecer em paridade exata com `frontend/src/assets/config/ui-validation-rules.json` (validado em teste de paridade `ChecklistValidationRulesParityTests`).

```csharp
namespace KinkConsentManager.Core.Domain.Options;

public sealed class ChecklistEditorOptions
{
    public const string SectionName = "ChecklistEditor";

    public int MaxTemplateTitleLength { get; set; } = 100;
    public int MaxGroupTitleLength { get; set; } = 100;
    public int MaxQuestionTextLength { get; set; } = 100;
    public int MaxOptionTextLength { get; set; } = 100;
    public int MaxQuestionHelpLength { get; set; } = 300;
    public int MaxGroupDescriptionLength { get; set; } = 250;

    public int FreePlanMaxCustomChecklists { get; set; } = 1;
    public int PaidPlanMaxCustomChecklists { get; set; } = 3;

    public int MaxGroupsPerTemplate { get; set; } = 30;
    public int MaxQuestionsPerTemplate { get; set; } = 250;
    public int MaxOptionsPerQuestion { get; set; } = 30;
}
```

### 4.2 `ChecklistTemplatePlanLimitValidator` (`Domain/Validators/Checklists/`)

```csharp
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

public sealed record ChecklistTemplatePlanLimitValidationInput(
    AccountKind AccountKind,
    PlanTier PlanTier,
    ChecklistTemplateType TargetType,
    int ActiveCustomCount,
    int MaxAllowedForPlan);

public sealed class ChecklistTemplatePlanLimitValidator : AbstractValidator<ChecklistTemplatePlanLimitValidationInput>
{
    public const string PlanLimitReachedErrorCode =
        "KinkConsentManager.Domain.ChecklistTemplatePlanLimitValidator.PlanLimitReached";

    public ChecklistTemplatePlanLimitValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.MaxAllowedForPlan)
            .GreaterThanOrEqualTo(1)
            .When(x => x.TargetType == ChecklistTemplateType.UserCustom)
            .WithMessage(_ => messages.GetMessage(
                ChecklistMessageKeys.ChecklistEditorPlanLimitReached,
                "You have reached the custom checklist limit for your plan."))
            .WithErrorCode(PlanLimitReachedErrorCode)
            .WithMessageKey(ChecklistMessageKeys.ChecklistEditorPlanLimitReached);

        RuleFor(x => x)
            .Must(x => x.ActiveCustomCount < x.MaxAllowedForPlan)
            .When(x => x.TargetType == ChecklistTemplateType.UserCustom)
            .WithMessage(x => messages.GetMessage(
                ChecklistMessageKeys.ChecklistEditorPlanLimitReached,
                "You have reached the maximum of {0} custom checklists for your plan.",
                x.MaxAllowedForPlan))
            .WithErrorCode(PlanLimitReachedErrorCode)
            .WithMessageKey(ChecklistMessageKeys.ChecklistEditorPlanLimitReached);
    }
}
```

### 4.3 `UpsertChecklistTemplateRequestValidator` (Limite 100 Caracteres + Cores + UIDs)

```csharp
using System.Text.RegularExpressions;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

public sealed partial class UpsertChecklistTemplateRequestValidator : AbstractValidator<UpsertChecklistTemplateRequestDto>
{
    private static readonly HashSet<string> SupportedCultures = new(StringComparer.Ordinal)
    {
        "pt-BR", "en-US", "es-ES"
    };

    public UpsertChecklistTemplateRequestValidator(
        IValidationMessageService messages,
        IOptions<ChecklistEditorOptions> editorOptions)
    {
        ArgumentNullException.ThrowIfNull(messages);
        ArgumentNullException.ThrowIfNull(editorOptions);

        var opts = editorOptions.Value;

        RuleFor(x => x.Title)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "Title"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertChecklistTemplateValidator.TitleRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MaximumLength(opts.MaxTemplateTitleLength)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "Title", opts.MaxTemplateTitleLength))
                .WithErrorCode("KinkConsentManager.Domain.UpsertChecklistTemplateValidator.TitleMaxLength")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);

        RuleFor(x => x.Category).IsInEnum();

        RuleFor(x => x.DefaultLanguage)
            .Must(lang => !string.IsNullOrWhiteSpace(lang) && SupportedCultures.Contains(lang))
            .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistInvalidLanguage, "Supported languages are en-US, pt-BR, and es-ES."))
            .WithErrorCode("KinkConsentManager.Domain.UpsertChecklistTemplateValidator.DefaultLanguageInvalid")
            .WithMessageKey(ValidationMessageKeys.ChecklistInvalidLanguage);

        RuleForEach(x => x.Scales).ChildRules(scale =>
        {
            scale.RuleFor(s => s.Color)
                .Matches(HexColorRegex())
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.InvalidFormat, "{PropertyName} has an invalid format.", "Color"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertChecklistTemplateValidator.ScaleColorInvalid")
                .WithMessageKey(ValidationMessageKeys.InvalidFormat);

            scale.RuleFor(s => s.ContrastColor)
                .Matches(HexColorRegex())
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.InvalidFormat, "{PropertyName} has an invalid format.", "ContrastColor"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertChecklistTemplateValidator.ScaleContrastColorInvalid")
                .WithMessageKey(ValidationMessageKeys.InvalidFormat);
        });

        // Valida títulos de perguntas (<= 100) e opções (<= 100) em todos os idiomas cadastrados
        RuleFor(x => x).Custom((request, context) =>
        {
            foreach (var (lang, bundle) in request.Translations.Translations)
            {
                foreach (var (key, itemText) in bundle.Items)
                {
                    if (!string.IsNullOrEmpty(itemText.Label) && itemText.Label.Trim().Length > opts.MaxQuestionTextLength)
                    {
                        context.AddFailure(
                            $"Translations.{lang}.Items[{key}].Label",
                            messages.GetMessage(
                                ValidationMessageKeys.ChecklistTemplateQuestionTextTooLong,
                                "Question text must not exceed {0} characters.",
                                opts.MaxQuestionTextLength));
                    }
                }

                foreach (var (optKey, optLabel) in bundle.Options)
                {
                    if (!string.IsNullOrEmpty(optLabel) && optLabel.Trim().Length > opts.MaxOptionTextLength)
                    {
                        context.AddFailure(
                            $"Translations.{lang}.Options[{optKey}]",
                            messages.GetMessage(
                                ValidationMessageKeys.ChecklistTemplateOptionTextTooLong,
                                "Option text must not exceed {0} characters.",
                                opts.MaxOptionTextLength));
                    }
                }
            }
        });
    }

    [GeneratedRegex("^#[0-9A-Fa-f]{6}$")]
    private static partial Regex HexColorRegex();
}
```

*(Na Etapa 03, incluir também validação de UIDs `^group_`, `^question_`, `^option_`, unicidade de `order`, `orderGroup` (0 ou 1) presente e coerente com os tipos das perguntas do grupo, `icons` conforme §4.4, existência de `Options` quando `type` for `SingleChoice (0)` ou `MultipleChoice (1)` sem `allowOtherOption`, e atribuição explícita de `ErrorCode` e `MessageKey` via `ValidationFailure`.)*

---

### 4.4 Validação de `orderGroup` e `icons`

Contrato e regras no [levantamento, §5.1.1](./LEVANTAMENTO_FUNCIONAL_TECNICO.md). Hoje o `ChecklistCatalogParser` lê `orderGroup` (`ChecklistSchemaGroupDefinition.OrderGroup`) e ignora `icons`, porque o backend não desenha nada. Ao salvar um checklist do editor, a API passa a validar:

- **`orderGroup`:** 0 ou 1 (`ChecklistOrderGroupType`), presente em todo grupo e coerente com as perguntas. Valor incoerente é recusado, não corrigido em silêncio.
- **`icons` do grupo:** presente, objeto ou `null`. Grupo de escala exige `primary`, e também `secondary` quando `defaultDualRole` é verdadeiro.
- **`icons` da pergunta:** opcional e nunca `null` (sem ícone próprio, o campo é omitido). Quando existe, exige `primary`; na escala de dois papéis, basta um dos dois. `secondary` só é aceito na escala de dois papéis. Chave desconhecida é recusada.
- **Nomes:** só os da lista aceita, com comparação exata. A lista fica em uma constante única no domínio, com teste de paridade contra `CHECKLIST_ICON_NAMES` do frontend. URL, HTML ou nome de arquivo são recusados.
- **Erros:** `ErrorCode` e `MessageKey` próprios nos três `.resx`, sem ecoar o valor recebido.
- **Clone:** copia os dois campos como estão. Sem coluna nova nem migration: ficam dentro do `SchemaJson`.

---

## 5. Etapa 04 — CQRS, Controllers e `DatabaseChecklistCatalogProvider`

### 5.1 Padrão CQRS (`Service/Cqrs/ChecklistTemplates/Commands/`)

```csharp
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.ChecklistTemplates.Commands;

public sealed record CreateUserCustomTemplateCommand(
    long UserKinkId,
    UpsertChecklistTemplateRequestDto Request)
    : ICommand<ChecklistTemplateDetailDto>;

public sealed class CreateUserCustomTemplateCommandHandler
    : ICommandHandler<CreateUserCustomTemplateCommand, ChecklistTemplateDetailDto>
{
    private readonly IChecklistTemplateService _service;

    public CreateUserCustomTemplateCommandHandler(IChecklistTemplateService service)
    {
        _service = service ?? throw new ArgumentNullException(nameof(service));
    }

    public Task<ServiceResponse<ChecklistTemplateDetailDto>> HandleAsync(
        CreateUserCustomTemplateCommand command,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(command);
        return _service.CreateCustomAsync(command.UserKinkId, command.Request, cancellationToken);
    }
}
```

### 5.2 Controllers v1 (`APIs/KinkConsentManager.API/Controllers/V1/`)

- **`ChecklistTemplatesController` (`[Authorize]`, `[Route("api/v1/checklist-templates")]`):**
  - `GET library` → `GetPublishedTemplateLibraryQuery`
  - `GET mine` → `GetMyChecklistTemplatesQuery` (retorna `Items` + `Quota { Used, Max, PlanTier }`)
  - `GET {publicId:guid}` → `GetChecklistTemplateDetailQuery`
  - `POST` → `CreateUserCustomTemplateCommand`
  - `POST {publicId:guid}/clone` → `CloneChecklistTemplateCommand`
  - `PUT {publicId:guid}` → `UpdateUserCustomTemplateCommand`
  - `DELETE {publicId:guid}` → `DeleteUserCustomTemplateCommand`
  - `POST {publicId:guid}/suggest` → `SuggestChecklistTemplateCommand`
- **`AdminChecklistTemplatesController` (`[Authorize(Policy = AuthenticationExtensions.AdminOnlyPolicyName)]`, `[Route("api/v1/admin/checklist-templates")]`):**
  - `GET` → `AdminListChecklistTemplatesQuery` (`type`, `category`, `status`, `search`, `page`, `pageSize`)
  - `GET {publicId:guid}` → `AdminGetChecklistTemplateDetailQuery`
  - `POST` → `AdminCreateOfficialTemplateCommand`
  - `PUT {publicId:guid}` → `AdminUpdateOfficialTemplateCommand`
  - `PATCH {publicId:guid}/status` → `AdminChangeTemplateStatusCommand`
  - `POST {publicId:guid}/moderate` → `AdminModerateSuggestedTemplateCommand`
  - `DELETE {publicId:guid}` → `AdminDeleteDraftTemplateCommand`

### 5.3 `DatabaseChecklistCatalogProvider` (`Infrastructure/Schemas/Providers/`)

```csharp
public sealed class DatabaseChecklistCatalogProvider : IChecklistCatalogProvider
{
    public const string ProviderKind = "database";
    private readonly IServiceScopeFactory _scopeFactory;

    public DatabaseChecklistCatalogProvider(IServiceScopeFactory scopeFactory)
    {
        _scopeFactory = scopeFactory ?? throw new ArgumentNullException(nameof(scopeFactory));
    }

    public string Kind => ProviderKind;

    public bool Supports(ChecklistCatalogRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return string.Equals(request.Source?.Trim(), ProviderKind, StringComparison.OrdinalIgnoreCase);
    }

    public async Task<RawChecklistCatalog> LoadAsync(ChecklistCatalogRequest request, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(request);
        await using var scope = _scopeFactory.CreateAsyncScope();
        var repo = scope.ServiceProvider.GetRequiredService<IChecklistTemplateRepository>();

        var baseTemplate = await repo.GetPublishedBaseTemplateAsync(request.SchemaVersion, cancellationToken)
            ?? throw new InvalidOperationException($"No published base checklist template found for version '{request.SchemaVersion}'.");

        return new RawChecklistCatalog(Kind, baseTemplate.SchemaJson);
    }
}
```

---

## 6. Exemplo de Teste NUnit 4 + AwesomeAssertions (`Core.Tests`)

```csharp
[Test]
public async Task ValidateAsync_ShouldFail_WhenFreeUserAlreadyHasOneCustomChecklist()
{
    // Cenário: usuário Free com 1 UserCustom ativo tenta criar um segundo checklist personalizado.
    // Arrange
    var validator = new ChecklistTemplatePlanLimitValidator(_messages);
    var input = new ChecklistTemplatePlanLimitValidationInput(
        AccountKind.General,
        PlanTier.Free,
        ChecklistTemplateType.UserCustom,
        ActiveCustomCount: 1,
        MaxAllowedForPlan: 1);

    // Act
    var result = await validator.ValidateAsync(input);

    // Assert
    result.IsValid.Should().BeFalse();
    result.Errors.Should().Contain(e => e.ErrorCode == ChecklistTemplatePlanLimitValidator.PlanLimitReachedErrorCode);
}
```

*(Incluir também `ChecklistValidationRulesParityTests` no `Core.Tests` garantindo que `ChecklistEditorOptions` padrão espelha exatamente `frontend/src/assets/config/ui-validation-rules.json` quando localizado no workspace.)*
