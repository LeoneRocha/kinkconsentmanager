using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Validador FluentValidation responsável por verificar se 100% das questões do schema foram respondidas.
/// </summary>
public sealed class ChecklistCompletionValidator : AbstractValidator<ChecklistCompletionValidationInput>
{
    /// <summary>Status de revisão de uma resposta pré-preenchida pelo perfil e ainda não revisada.</summary>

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

        RuleFor(x => x.Answers)
            .NotNull()
            .WithMessage(_ => messages.GetMessage(
                ValidationMessageKeys.ChecklistInvalidJson,
                "AnswersJson must be a valid JSON object."))
            .WithErrorCode("KinkConsentManager.Domain.ChecklistCompletionValidator.AnswersNotObject")
            .WithMessageKey(ValidationMessageKeys.ChecklistInvalidJson);

        RuleFor(x => x).Custom((input, context) =>
        {
            if (input.Schema is null || input.Answers is null)
            {
                return;
            }

            var unansweredMessage = messages.GetMessage(
                ValidationMessageKeys.ChecklistQuestionUnanswered,
                "All checklist questions must be answered to mark it as complete.");

            foreach (var item in input.Schema.Items)
            {
                if (IsItemAnswered(item, input.Answers, input.Schema.ValidScales))
                {
                    continue;
                }

                // O ID legado continua sendo o identificador exposto em MissingItemIds.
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

    /// <summary>Indica se a pergunta está respondida conforme o seu tipo; respostas <c>prefilled</c> ainda não contam.</summary>
    private static bool IsItemAnswered(
        ChecklistSchemaItemDefinition item,
        ChecklistAnswersDocument answers,
        IReadOnlySet<ChecklistScaleLevelType> validScales)
    {
        if (!answers.Answers.TryGetValue(item.QuestionUid, out var answer))
        {
            return false;
        }

        // Resposta pré-preenchida pelo perfil ainda aguarda revisão explícita (CD-32).
        if (answer.ReviewStatus == ChecklistReviewStatusType.Prefilled)
        {
            return false;
        }

        // A recusa conta como respondida nas perguntas sem escala (0 é "Não se aplica").
        if (answer.OptOut.HasValue && item.Type != ChecklistQuestionType.ScaleMatrix)
        {
            return true;
        }

        return item.Type switch
        {
            ChecklistQuestionType.ScaleMatrix => HasValidScale(answer.PrimaryScale, validScales)
                             || HasValidScale(answer.SecondaryScale, validScales),
            ChecklistQuestionType.SingleChoice => IsSingleChoiceAnswered(answer),
            ChecklistQuestionType.MultipleChoice => IsMultipleChoiceAnswered(answer),
            ChecklistQuestionType.RestrictedText => !string.IsNullOrWhiteSpace(answer.CustomText),
            _ => false
        };
    }

    /// <summary>Indica se o valor é uma escala válida do schema.</summary>
    private static bool HasValidScale(ChecklistScaleLevelType? value, IReadOnlySet<ChecklistScaleLevelType> validScales)
    {
        return value.HasValue && validScales.Contains(value.Value);
    }

    /// <summary>Indica se a escolha única foi respondida; "outro" exige texto livre.</summary>
    private static bool IsSingleChoiceAnswered(ChecklistAnswerEntry answer)
    {
        var option = answer.SelectedOption;
        if (string.IsNullOrWhiteSpace(option))
        {
            return false;
        }

        // "Outro" sem texto conta como não respondida (CD-34).
        return !ChecklistAnswersDocument.IsOtherSentinel(option)
            || !string.IsNullOrWhiteSpace(answer.OtherText);
    }

    /// <summary>Indica se há ao menos uma escolha respondida; "outro" sozinho exige texto livre.</summary>
    private static bool IsMultipleChoiceAnswered(ChecklistAnswerEntry answer)
    {
        var options = (answer.SelectedOptions ?? [])
            .Where(o => !string.IsNullOrWhiteSpace(o))
            .ToArray();

        // Resposta salva quando a pergunta ainda era de escolha única continua valendo.
        if (options.Length == 0)
        {
            return IsSingleChoiceAnswered(answer);
        }

        // "Outro" sozinho sem texto e sem opção regular conta como não respondida (CD-34).
        var hasRegularOption = options.Any(o => !ChecklistAnswersDocument.IsOtherSentinel(o));
        return hasRegularOption || !string.IsNullOrWhiteSpace(answer.OtherText);
    }
}
