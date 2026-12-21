using System.Text.RegularExpressions;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Validador do contrato de início de um novo checklist (<see cref="StartNewUserKinkChecklistRequestDto"/>).
/// <c>SchemaVersion</c> e <c>Language</c> são opcionais: nulo ou vazio assume o padrão do serviço.
/// </summary>
public sealed partial class StartNewUserKinkChecklistRequestValidator : AbstractValidator<StartNewUserKinkChecklistRequestDto>
{
    /// <summary>Idiomas suportados pelo checklist.</summary>
    private static readonly HashSet<string> AllowedLanguages = new(StringComparer.Ordinal)
    {
        "pt-BR",
        "en-US",
        "es-ES"
    };

    /// <summary>
    /// Inicializa as regras de validação com mensagens localizadas via <see cref="IValidationMessageService"/>.
    /// </summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    /// <param name="schemaCatalog">Catálogo que define as versões de schema suportadas.</param>
    public StartNewUserKinkChecklistRequestValidator(
        IValidationMessageService messages,
        IChecklistSchemaCatalog schemaCatalog)
    {
        ArgumentNullException.ThrowIfNull(messages);
        ArgumentNullException.ThrowIfNull(schemaCatalog);

        RuleFor(x => x.SchemaVersion)
            .MaximumLength(20)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "SchemaVersion", 20))
                .WithErrorCode("KinkConsentManager.Domain.StartNewUserKinkChecklistValidator.SchemaVersionMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength)
            .Must(v => SchemaVersionRegex().IsMatch(v.Trim()))
                .When(x => !string.IsNullOrWhiteSpace(x.SchemaVersion) && x.SchemaVersion.Length <= 20, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.InvalidFormat, "{PropertyName} has an invalid format.", "SchemaVersion"))
                .WithErrorCode("KinkConsentManager.Domain.StartNewUserKinkChecklistValidator.SchemaVersionFormat")
                .WithMessageKey(ValidationMessageKeys.InvalidFormat)
            .Must(v => schemaCatalog.IsSupportedVersion(v.Trim()))
                .When(x => !string.IsNullOrWhiteSpace(x.SchemaVersion) && x.SchemaVersion.Length <= 20 && SchemaVersionRegex().IsMatch(x.SchemaVersion.Trim()), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistUnsupportedSchema, "The informed checklist schema version is not supported."))
                .WithErrorCode("KinkConsentManager.Domain.StartNewUserKinkChecklistValidator.SchemaVersionUnsupported")
                .WithMessageKey(ValidationMessageKeys.ChecklistUnsupportedSchema);

        // Só versões com catálogo registrado são aceitas (valor fora do enum, UserCustom, TemplateCustom e Complete sem catálogo caem aqui).
        RuleFor(x => x.VersionType)
            .Must(v => schemaCatalog.HasCatalog(v!.Value))
                .When(x => x.VersionType.HasValue)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistVersionTypeInvalid, "Invalid checklist version."))
                .WithErrorCode("KinkConsentManager.Domain.StartNewUserKinkChecklistValidator.VersionTypeInvalid")
                .WithMessageKey(ValidationMessageKeys.ChecklistVersionTypeInvalid);

        RuleFor(x => x.Language)
            .Must(v => v is not null && AllowedLanguages.Contains(v.Trim()))
                .When(x => !string.IsNullOrWhiteSpace(x.Language))
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistInvalidLanguage, "Supported languages are en-US, pt-BR, and es-ES."))
                .WithErrorCode("KinkConsentManager.Domain.StartNewUserKinkChecklistValidator.LanguageUnsupported")
                .WithMessageKey(ValidationMessageKeys.ChecklistInvalidLanguage);
    }

    /// <summary>Expressão que valida o formato <c>major.minor</c> ou <c>major.minor.patch</c> da versão do schema.</summary>
    // Aceita "major.minor" (formato atual) e "major.minor.patch" (legado), igual ao validador do upsert.
    [GeneratedRegex(@"^\d+\.\d+(\.\d+)?$", RegexOptions.CultureInvariant)]
    private static partial Regex SchemaVersionRegex();
}
