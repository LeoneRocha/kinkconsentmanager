using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Valida PATCH de metadados do share: apenas Label e/ou ExpiresPreset.
/// </summary>
public sealed class UpdateChecklistShareMetadataRequestValidator
    : AbstractValidator<UpdateChecklistShareMetadataRequestDto>
{
    /// <summary>Código quando nenhum campo mutável foi enviado.</summary>
    public const string EmptyPatchErrorCode =
        "KinkConsentManager.Domain.UpdateChecklistShareMetadataRequestValidator.EmptyPatch";

    /// <summary>Código quando o Label é inválido.</summary>
    public const string InvalidLabelErrorCode =
        "KinkConsentManager.Domain.UpdateChecklistShareMetadataRequestValidator.InvalidLabel";

    /// <summary>Código quando o preset de expiração é inválido.</summary>
    public const string InvalidExpiresPresetErrorCode =
        "KinkConsentManager.Domain.UpdateChecklistShareMetadataRequestValidator.InvalidExpiresPreset";

    /// <summary>Código quando custom exige data futura.</summary>
    public const string InvalidCustomExpiresErrorCode =
        "KinkConsentManager.Domain.UpdateChecklistShareMetadataRequestValidator.InvalidCustomExpires";

    /// <summary>
    /// Inicializa as regras de metadados com mensagens localizadas.
    /// </summary>
    public UpdateChecklistShareMetadataRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x)
            .Must(x => !string.IsNullOrWhiteSpace(x.Label) || !string.IsNullOrWhiteSpace(x.ExpiresPreset))
            .WithMessage(_ => messages.GetMessage(
                ChecklistMessageKeys.ChecklistShareMetadataInvalid,
                "Provide a label and/or an expiration preset to update."))
            .WithErrorCode(EmptyPatchErrorCode)
            .WithMessageKey(ChecklistMessageKeys.ChecklistShareMetadataInvalid);

        When(x => x.Label is not null, () =>
        {
            RuleFor(x => x.Label!)
                .Must(label =>
                {
                    var trimmed = label.Trim();
                    return trimmed.Length is >= 1 and <= 120;
                })
                .WithMessage(_ => messages.GetMessage(
                    ChecklistMessageKeys.ChecklistShareMetadataInvalid,
                    "Share label must be between 1 and 120 characters."))
                .WithErrorCode(InvalidLabelErrorCode)
                .WithMessageKey(ChecklistMessageKeys.ChecklistShareMetadataInvalid);
        });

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
