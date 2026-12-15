using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.Catalogs;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Profiles;

/// <summary>
/// Validador do contrato de upsert do perfil (<see cref="UpsertUserKinkProfileRequestDto"/>).
/// </summary>
public sealed class UpsertUserKinkProfileRequestValidator
    : AbstractValidator<UpsertUserKinkProfileRequestDto>
{
    /// <summary>Tamanho máximo do nome de exibição.</summary>
    private const int DisplayNameMaxLength = 80;
    /// <summary>Tamanho máximo de texto de cada item personalizado (altere aqui para ajustar o FluentValidation).</summary>
    public const int CustomTextMaxLength = 100;
    /// <summary>Máximo de anos de experiência quando o nível é personalizado.</summary>
    private const int ExperienceYearsMax = 99;
    /// <summary>Limite de itens personalizados por seção no plano gratuito.</summary>
    public const int FreePlanMaxCustomItems = 3;
    /// <summary>Limite máximo de itens personalizados por seção no plano pago.</summary>
    public const int PaidPlanMaxCustomItems = 20;
    /// <summary>Mensagem padrão de campo obrigatório quando a localização não está disponível.</summary>
    private const string RequiredFieldFallback = "{PropertyName} is required.";

    /// <summary>
    /// Inicializa as regras de validação com resolução dinâmica de mensagens por idioma.
    /// </summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    /// <param name="answerKeyResolver">Resolvedor do catálogo usado para validar as respostas padrão do checklist.</param>
    public UpsertUserKinkProfileRequestValidator(
        IValidationMessageService messages,
        IChecklistAnswerKeyResolver answerKeyResolver)
    {
        ArgumentNullException.ThrowIfNull(messages);
        ArgumentNullException.ThrowIfNull(answerKeyResolver);

        RuleFor(x => x).Custom((request, context) =>
        {
            foreach (var messageKey in ProfileChecklistDefaultsRules.CollectViolations(
                request.ChecklistDefaults,
                answerKeyResolver))
            {
                context.AddFailure(new ValidationFailure(
                    nameof(UpsertUserKinkProfileRequestDto.ChecklistDefaults),
                    messages.GetMessage(messageKey, "Profile checklist defaults are invalid."))
                {
                    ErrorCode = "KinkConsentManager.Domain.UpsertUserKinkProfileValidator."
                        + messageKey["Profile.".Length..],
                    CustomState = new FunctionalMessageKeyState(messageKey)
                });
            }
        });

        RuleFor(x => x.DisplayName)
            .Must(v => !string.IsNullOrWhiteSpace(v))
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    RequiredFieldFallback,
                    "DisplayName"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.DisplayNameRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(v => string.IsNullOrWhiteSpace(v) || v.Trim().Length <= DisplayNameMaxLength)
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.MaximumLength,
                    "{PropertyName} must not exceed {MaxLength} characters.",
                    "DisplayName",
                    DisplayNameMaxLength))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.DisplayNameMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);

        RuleFor(x => x.Roles)
            .NotNull()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    RequiredFieldFallback,
                    "Roles"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RolesRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(roles => roles is { Count: > 0 })
                .When(x => x.Roles is not null, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "At least one role is required."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RolesMin")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed)
            .Must(roles => roles is null || roles.All(UserProfileCatalogs.IsValidRole))
                .When(x => x.Roles is { Count: > 0 }, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "One or more roles are not in the catalog."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RolesCatalog")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleFor(x => x.PainTolerance)
            .IsInEnum()
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "PainTolerance is invalid."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.PainTolerance")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleFor(x => x.TheoreticalExperience)
            .IsInEnum()
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "TheoreticalExperience is invalid."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.TheoreticalExperience")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleFor(x => x.PracticalExperience)
            .IsInEnum()
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "PracticalExperience is invalid."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.PracticalExperience")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleFor(x => x.TheoreticalExperienceYears)
            .Must((req, years) => IsValidExperienceYears(req.TheoreticalExperience, years))
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "TheoreticalExperienceYears must be 0–99 when experience is custom; otherwise null."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.TheoreticalYears")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleFor(x => x.PracticalExperienceYears)
            .Must((req, years) => IsValidExperienceYears(req.PracticalExperience, years))
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "PracticalExperienceYears must be 0–99 when experience is custom; otherwise null."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.PracticalYears")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleFor(x => x.RelationshipTypes)
            .NotNull()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    RequiredFieldFallback,
                    "RelationshipTypes"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RelationshipTypesRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(HaveUniqueKinds)
                .When(x => x.RelationshipTypes is not null, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "RelationshipTypes kinds must be unique."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RelationshipKindsUnique")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed)
            .Must(HaveExclusiveNotInformed)
                .When(x => x.RelationshipTypes is not null, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "NotInformed must be the only relationship type when selected."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RelationshipNotInformedExclusive")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleForEach(x => x.RelationshipTypes)
            .Where(_ => true)
            .ChildRules(item =>
            {
                item.RuleFor(i => i.Kind)
                    .IsInEnum()
                        .WithMessage(_ => messages.GetMessage(
                            ProfileMessageKeys.ProfileValidationFailed,
                            "RelationshipTypes kind is invalid."))
                        .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RelationshipKind")
                        .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

                item.RuleFor(i => i.CustomText)
                    .Must((i, text) => IsValidCustomText(i.Kind == ProfileRelationshipTypeKindType.Custom, text))
                        .WithMessage(_ => messages.GetMessage(
                            ProfileMessageKeys.ProfileValidationFailed,
                            $"CustomText is required (1–{CustomTextMaxLength}) only when Kind is Custom."))
                        .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.RelationshipCustomText")
                        .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);
            });

        RuleFor(x => x.Locations)
            .NotNull()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    RequiredFieldFallback,
                    "Locations"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.LocationsRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(HaveUniqueKinds)
                .When(x => x.Locations is not null, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "Locations kinds must be unique."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.LocationKindsUnique")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleForEach(x => x.Locations)
            .Where(_ => true)
            .ChildRules(item =>
            {
                item.RuleFor(i => i.Kind)
                    .IsInEnum()
                        .WithMessage(_ => messages.GetMessage(
                            ProfileMessageKeys.ProfileValidationFailed,
                            "Locations kind is invalid."))
                        .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.LocationKind")
                        .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

                item.RuleFor(i => i.CustomText)
                    .Must((i, text) => IsValidCustomText(i.Kind == ProfileLocationKindType.Custom, text))
                        .WithMessage(_ => messages.GetMessage(
                            ProfileMessageKeys.ProfileValidationFailed,
                            $"CustomText is required (1–{CustomTextMaxLength}) only when Kind is Custom."))
                        .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.LocationCustomText")
                        .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);
            });

        RuleFor(x => x.InterestCategories)
            .NotNull()
                .WithMessage(_ => messages.GetMessage(
                    ValidationMessageKeys.RequiredField,
                    RequiredFieldFallback,
                    "InterestCategories"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.InterestCategoriesRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(HaveUniqueKinds)
                .When(x => x.InterestCategories is not null, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(
                    ProfileMessageKeys.ProfileValidationFailed,
                    "InterestCategories kinds must be unique."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.InterestKindsUnique")
                .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

        RuleForEach(x => x.InterestCategories)
            .Where(_ => true)
            .ChildRules(item =>
            {
                item.RuleFor(i => i.Kind)
                    .IsInEnum()
                        .WithMessage(_ => messages.GetMessage(
                            ProfileMessageKeys.ProfileValidationFailed,
                            "InterestCategories kind is invalid."))
                        .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.InterestKind")
                        .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);

                item.RuleFor(i => i.CustomText)
                    .Must((i, text) => IsValidCustomText(i.Kind == ProfileInterestCategoryKindType.Custom, text))
                        .WithMessage(_ => messages.GetMessage(
                            ProfileMessageKeys.ProfileValidationFailed,
                            $"CustomText is required (1–{CustomTextMaxLength}) only when Kind is Custom."))
                        .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkProfileValidator.InterestCustomText")
                        .WithMessageKey(ProfileMessageKeys.ProfileValidationFailed);
            });
    }

    /// <summary>Indica se os anos de experiência são coerentes com o nível: obrigatórios no nível personalizado e proibidos nos demais.</summary>
    private static bool IsValidExperienceYears(ProfileExperienceLevelType level, int? years)
    {
        if (level == ProfileExperienceLevelType.Custom)
        {
            return years is >= 0 and <= ExperienceYearsMax;
        }

        return years is null;
    }

    /// <summary>Indica se o texto personalizado é coerente com o tipo: obrigatório (1 a <see cref="CustomTextMaxLength"/>) quando personalizado e vazio nos demais.</summary>
    private static bool IsValidCustomText(bool isCustom, string? customText)
    {
        if (isCustom)
        {
            return !string.IsNullOrWhiteSpace(customText)
                   && customText.Trim().Length is >= 1 and <= CustomTextMaxLength;
        }

        return string.IsNullOrWhiteSpace(customText);
    }

    /// <summary>Indica se não há tipos repetidos nem textos personalizados duplicados em relacionamentos.</summary>
    private static bool HaveUniqueKinds(IReadOnlyList<ProfileRelationshipType>? items) =>
        HaveUniqueKinds(items, i => i.Kind, ProfileRelationshipTypeKindType.Custom, i => i.CustomText);

    /// <summary>Indica se não há tipos repetidos nem textos personalizados duplicados em locais.</summary>
    private static bool HaveUniqueKinds(IReadOnlyList<ProfileLocation>? items) =>
        HaveUniqueKinds(items, i => i.Kind, ProfileLocationKindType.Custom, i => i.CustomText);

    /// <summary>Indica se não há tipos repetidos nem textos personalizados duplicados em interesses.</summary>
    private static bool HaveUniqueKinds(IReadOnlyList<ProfileInterestCategory>? items) =>
        HaveUniqueKinds(items, i => i.Kind, ProfileInterestCategoryKindType.Custom, i => i.CustomText);

    /// <summary>Indica se os tipos são únicos, se os textos personalizados não se repetem (sem diferenciar maiúsculas) e se o total de itens personalizados respeita <see cref="PaidPlanMaxCustomItems"/>.</summary>
    private static bool HaveUniqueKinds<TItem, TKind>(
        IReadOnlyList<TItem>? items,
        Func<TItem, TKind> getKind,
        TKind customKind,
        Func<TItem, string?> getCustomText)
        where TKind : struct, Enum
    {
        if (items is null || items.Count == 0)
        {
            return true;
        }

        var seenKinds = new HashSet<TKind>();
        var seenCustomTexts = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var customCount = 0;

        foreach (var item in items)
        {
            var kind = getKind(item);
            if (EqualityComparer<TKind>.Default.Equals(kind, customKind))
            {
                customCount++;
                if (customCount > PaidPlanMaxCustomItems)
                {
                    return false;
                }

                var normalized = (getCustomText(item) ?? string.Empty).Trim();
                if (normalized.Length > 0 && !seenCustomTexts.Add(normalized))
                {
                    return false;
                }

                continue;
            }

            if (!seenKinds.Add(kind))
            {
                return false;
            }
        }

        return true;
    }

    /// <summary>Indica se "não informado" aparece sozinho, sem outros tipos de relacionamento.</summary>
    private static bool HaveExclusiveNotInformed(IReadOnlyList<ProfileRelationshipType>? items)
    {
        if (items is null || items.Count == 0)
        {
            return true;
        }

        var hasNotInformed = items.Any(i => i.Kind == ProfileRelationshipTypeKindType.NotInformed);
        return !hasNotInformed || items.Count == 1;
    }
}
