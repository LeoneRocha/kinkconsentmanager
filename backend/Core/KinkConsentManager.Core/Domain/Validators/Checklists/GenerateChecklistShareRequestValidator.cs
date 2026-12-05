using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Valida opções opcionais de expiração no POST de generate/regenerate share.
/// </summary>
public sealed class GenerateChecklistShareRequestValidator
    : AbstractValidator<GenerateChecklistShareRequestDto>
{
    /// <summary>Código quando o preset de expiração é inválido.</summary>
    public const string InvalidExpiresPresetErrorCode =
        "KinkConsentManager.Domain.GenerateChecklistShareRequestValidator.InvalidExpiresPreset";

    /// <summary>Código quando custom exige data futura.</summary>
    public const string InvalidCustomExpiresErrorCode =
        "KinkConsentManager.Domain.GenerateChecklistShareRequestValidator.InvalidCustomExpires";

    /// <summary>
    /// Inicializa as regras de geração com mensagens localizadas.
    /// </summary>
    public GenerateChecklistShareRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        When(x => !string.IsNullOrWhiteSpace(x.ExpiresPreset), () =>
        {
            RuleFor(x => x.ExpiresPreset!)
                .Must(preset => ChecklistShareExpiresPresets.All.Contains(preset.Trim()))
                .WithMessage(_ => messages.GetMessage(
                    ChecklistMessageKeys.ChecklistShareMetadataInvalid,
                    "Expiration preset must be none, 30, 60, 90, or custom."))
                .WithErrorCode(InvalidExpiresPresetErrorCode)
                .WithMessageKey(ChecklistMessageKeys.ChecklistShareMetadataInvalid);
        });

        When(
            x => string.Equals(
                x.ExpiresPreset?.Trim(),
                ChecklistShareExpiresPresets.Custom,
                StringComparison.OrdinalIgnoreCase),
            () =>
            {
                RuleFor(x => x.ExpiresAtUtc)
                    .NotNull()
                    .WithMessage(_ => messages.GetMessage(
                        ChecklistMessageKeys.ChecklistShareMetadataInvalid,
                        "Custom expiration requires ExpiresAtUtc."))
                    .WithErrorCode(InvalidCustomExpiresErrorCode)
                    .WithMessageKey(ChecklistMessageKeys.ChecklistShareMetadataInvalid)
                    .Must(value => value is not null && NormalizeUtc(value.Value) > DateTime.UtcNow)
                    .WithMessage(_ => messages.GetMessage(
                        ChecklistMessageKeys.ChecklistShareMetadataInvalid,
                        "Custom expiration must be a future UTC datetime."))
                    .WithErrorCode(InvalidCustomExpiresErrorCode)
                    .WithMessageKey(ChecklistMessageKeys.ChecklistShareMetadataInvalid);
            });
    }

    private static DateTime NormalizeUtc(DateTime value) =>
        value.Kind switch
        {
            DateTimeKind.Utc => value,
            DateTimeKind.Local => value.ToUniversalTime(),
            _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
        };
}
