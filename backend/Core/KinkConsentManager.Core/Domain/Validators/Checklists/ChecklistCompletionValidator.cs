using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Validador FluentValidation responsável por verificar se 100% das questões do schema foram respondidas.
/// </summary>
public sealed class ChecklistCompletionValidator : AbstractValidator<ChecklistCompletionValidationInput>
{
    private const string OtherOptionValue = "other";

    /// <summary>Código de erro canônico para questão obrigatória ainda não respondida.</summary>
    public const string UnansweredErrorCode =
        "KinkConsentManager.Domain.ChecklistCompletionValidator.QuestionUnanswered";

    /// <summary>
    /// Inicializa as regras de completude com mensagens localizadas via <see cref="IValidationMessageService"/>.
    /// </summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ChecklistCompletionValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.Schema)
            .NotNull()
            .WithMessage(_ => messages.GetMessage(
                ValidationMessageKeys.ChecklistUnsupportedSchema,
                "The informed checklist schema version is not supported."))
            .WithErrorCode("KinkConsentManager.Domain.ChecklistCompletionValidator.UnsupportedSchema")
            .WithMessageKey(ValidationMessageKeys.ChecklistUnsupportedSchema);

        RuleFor(x => x.AnswersRoot)
            .Must(root => root.ValueKind == JsonValueKind.Object)
            .WithMessage(_ => messages.GetMessage(
                ValidationMessageKeys.ChecklistInvalidJson,
                "AnswersJson must be a valid JSON object."))
            .WithErrorCode("KinkConsentManager.Domain.ChecklistCompletionValidator.AnswersNotObject")
            .WithMessageKey(ValidationMessageKeys.ChecklistInvalidJson);

        RuleFor(x => x).Custom((input, context) =>
        {
            if (input.Schema is null || input.AnswersRoot.ValueKind != JsonValueKind.Object)
            {
                return;
            }

            var unansweredMessage = messages.GetMessage(
                ValidationMessageKeys.ChecklistQuestionUnanswered,
                "All checklist questions must be answered to mark it as complete.");

            foreach (var item in input.Schema.Items)
            {
                if (IsItemAnswered(item, input.AnswersRoot, input.Schema.ValidScales))
                {
                    continue;
                }

                var failure = new ValidationFailure(item.Id, unansweredMessage)
                {
                    ErrorCode = UnansweredErrorCode,
                    CustomState = new Dictionary<string, object>
                    {
                        ["MessageKey"] = ValidationMessageKeys.ChecklistQuestionUnanswered
                    }
                };
                context.AddFailure(failure);
            }
        });
    }

    private static bool IsItemAnswered(
        ChecklistSchemaItemDefinition item,
        JsonElement answersRoot,
        IReadOnlySet<string> validScales)
    {
        if (!answersRoot.TryGetProperty(item.Id, out var answer) || answer.ValueKind != JsonValueKind.Object)
        {
            return false;
        }

        return item.Type switch
        {
            "scale_matrix" => HasValidScale(answer, "primaryScale", validScales)
                             || HasValidScale(answer, "secondaryScale", validScales),
            "single_choice" => IsSingleChoiceAnswered(answer),
            "multiple_choice" => IsMultipleChoiceAnswered(answer),
            "restricted_text" => HasNonEmptyString(answer, "customText"),
            _ => false
        };
    }

    private static bool HasValidScale(JsonElement answer, string propertyName, IReadOnlySet<string> validScales)
    {
        if (!answer.TryGetProperty(propertyName, out var scaleElement)
            || scaleElement.ValueKind != JsonValueKind.String)
        {
            return false;
        }

        var value = scaleElement.GetString();
        return !string.IsNullOrWhiteSpace(value) && validScales.Contains(value);
    }

    private static bool IsSingleChoiceAnswered(JsonElement answer)
    {
        if (!answer.TryGetProperty("selectedOption", out var selected)
            || selected.ValueKind != JsonValueKind.String)
        {
            return false;
        }

        var option = selected.GetString();
        if (string.IsNullOrWhiteSpace(option))
        {
            return false;
        }

        if (string.Equals(option, OtherOptionValue, StringComparison.Ordinal))
        {
            return HasNonEmptyString(answer, "otherText");
        }

        return true;
    }

    private static bool IsMultipleChoiceAnswered(JsonElement answer)
    {
        if (!answer.TryGetProperty("selectedOptions", out var selectedOptions)
            || selectedOptions.ValueKind != JsonValueKind.Array)
        {
            return false;
        }

        var options = selectedOptions.EnumerateArray()
            .Where(o => o.ValueKind == JsonValueKind.String)
            .Select(o => o.GetString())
            .Where(o => !string.IsNullOrWhiteSpace(o))
            .Cast<string>()
            .ToArray();

        if (options.Length == 0)
        {
            return false;
        }

        if (!options.Contains(OtherOptionValue, StringComparer.Ordinal))
        {
            return true;
        }

        var hasRegularOption = options.Any(o => !string.Equals(o, OtherOptionValue, StringComparison.Ordinal));
        return hasRegularOption || HasNonEmptyString(answer, "otherText");
    }

    private static bool HasNonEmptyString(JsonElement answer, string propertyName)
    {
        if (!answer.TryGetProperty(propertyName, out var textElement)
            || textElement.ValueKind != JsonValueKind.String)
        {
            return false;
        }

        return !string.IsNullOrWhiteSpace(textElement.GetString());
    }
}
