using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Models.Checklists;

namespace KinkConsentManager.Core.Domain.Validators.Profiles;

/// <summary>
/// Regras das respostas padrão do checklist guardadas no perfil. Devolve só chaves de mensagem:
/// nunca carrega conteúdo da resposta (LGPD).
/// </summary>
internal static class ProfileChecklistDefaultsRules
{
    /// <summary>Versão do catálogo usada para validar; os <c>questionUid</c> são estáveis entre versões.</summary>
    internal const string SchemaVersion = "3.1";

    /// <summary>Teto de segurança de <c>OtherText</c>/<c>CustomText</c> quando a pergunta não define <c>maxLength</c>.</summary>
    internal const int DefaultMaxTextLength = 300;

    /// <summary>
    /// Coleta as chaves de mensagem violadas, sem repetição. Valida contra a edição Completa, que contém todas as
    /// perguntas da Mínima; assim o perfil aceita também as perguntas elegíveis que só existem na Completa.
    /// </summary>
    internal static List<string> CollectViolations(
        IReadOnlyDictionary<string, ProfileChecklistDefault>? defaults,
        IChecklistAnswerKeyResolver resolver)
    {
        var violations = new List<string>();
        if (defaults is null || defaults.Count == 0)
        {
            return violations;
        }

        var complete = resolver.ForVersion(ChecklistVersionType.Complete);
        foreach (var (key, value) in defaults)
        {
            if (!complete.TryResolveQuestion(SchemaVersion, key, out var question)
                || !string.Equals(question.QuestionUid, key, StringComparison.Ordinal))
            {
                AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsUnknownQuestion);
                continue;
            }

            if (!question.ProfileEligible)
            {
                AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsNotEligible);
                continue;
            }

            if (value is null || !IdentityMatches(value, question))
            {
                AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
                continue;
            }

            ValidateByType(value, question, complete, violations);
        }

        return violations;
    }

    /// <summary>Indica se o <c>questionUid</c> e o <c>legacyId</c> informados, quando presentes, coincidem com a pergunta.</summary>
    private static bool IdentityMatches(ProfileChecklistDefault value, ChecklistSchemaItemDefinition question) =>
        (string.IsNullOrWhiteSpace(value.QuestionUid)
            || string.Equals(value.QuestionUid, question.QuestionUid, StringComparison.Ordinal))
        && (string.IsNullOrWhiteSpace(value.LegacyId)
            || string.Equals(value.LegacyId, question.LegacyId, StringComparison.Ordinal));

    /// <summary>Despacha a validação conforme o tipo da pergunta; tipos sem suporte geram valor inválido.</summary>
    private static void ValidateByType(
        ProfileChecklistDefault value,
        ChecklistSchemaItemDefinition question,
        IChecklistAnswerKeyResolver resolver,
        List<string> violations)
    {
        switch (question.Type)
        {
            case ChecklistQuestionType.SingleChoice:
                ValidateChoice(value, question, resolver, violations, multiple: false);
                break;
            case ChecklistQuestionType.MultipleChoice:
                ValidateChoice(value, question, resolver, violations, multiple: true);
                break;
            case ChecklistQuestionType.RestrictedText:
                ValidateRestrictedText(value, question, violations);
                break;
            default:
                AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
                break;
        }
    }

    /// <summary>Valida a forma e as opções de uma resposta padrão de escolha única ou múltipla.</summary>
    private static void ValidateChoice(
        ProfileChecklistDefault value,
        ChecklistSchemaItemDefinition question,
        IChecklistAnswerKeyResolver resolver,
        List<string> violations,
        bool multiple)
    {
        // Numa pergunta que passou de única a múltipla, a opção única já salva vale como lista de um item.
        var selected = multiple && value.SelectedOptionUids is not null
            ? value.SelectedOptionUids
            : SingleOptionAsList(value);

        var shapeIsValid = selected is { Count: > 0 }
            && value.CustomText is null
            && (value.SelectedOptionUid is null || value.SelectedOptionUids is null);
        if (selected is null || !shapeIsValid)
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
            return;
        }

        var usesOther = false;
        foreach (var optionKey in selected)
        {
            if (ChecklistAnswersDocument.IsOtherSentinel(optionKey))
            {
                usesOther = true;
                continue;
            }

            if (!resolver.TryResolveOption(SchemaVersion, question.QuestionUid, optionKey, out var option)
                || !string.Equals(option.OptionUid, optionKey, StringComparison.Ordinal))
            {
                AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidOption);
            }
        }

        if (selected.Count != selected.Distinct(StringComparer.Ordinal).Count())
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
        }

        ValidateOtherText(value, question, usesOther, violations);
    }

    /// <summary>Devolve a opção única como lista de um item, ou <c>null</c> quando não há opção.</summary>
    internal static List<string>? SingleOptionAsList(ProfileChecklistDefault value) =>
        string.IsNullOrWhiteSpace(value.SelectedOptionUid) ? null : [value.SelectedOptionUid];

    /// <summary>Valida o uso e o tamanho do texto livre de "outro".</summary>
    private static void ValidateOtherText(
        ProfileChecklistDefault value,
        ChecklistSchemaItemDefinition question,
        bool usesOther,
        List<string> violations)
    {
        if (!usesOther)
        {
            if (value.OtherText is not null)
            {
                AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
            }

            return;
        }

        if (!question.AllowOtherOption)
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsOtherNotAllowed);
            return;
        }

        var text = value.OtherText?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
        }
        else if (text.Length > ResolveMaxLength(question))
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsTextTooLong);
        }
    }

    /// <summary>Resolve o tamanho máximo do texto, usando <see cref="DefaultMaxTextLength"/> quando a pergunta não define.</summary>
    private static int ResolveMaxLength(ChecklistSchemaItemDefinition question) =>
        question.MaxLength ?? DefaultMaxTextLength;

    /// <summary>Valida a resposta padrão de pergunta <c>restricted_text</c>.</summary>
    private static void ValidateRestrictedText(
        ProfileChecklistDefault value,
        ChecklistSchemaItemDefinition question,
        List<string> violations)
    {
        if (value.SelectedOptionUid is not null || value.SelectedOptionUids is not null || value.OtherText is not null)
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
            return;
        }

        var text = value.CustomText?.Trim();
        if (string.IsNullOrEmpty(text))
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
        }
        else if (text.Length > ResolveMaxLength(question))
        {
            AddOnce(violations, ProfileMessageKeys.ChecklistDefaultsTextTooLong);
        }
    }

    /// <summary>Adiciona a chave de mensagem à lista somente se ainda não estiver presente.</summary>
    private static void AddOnce(List<string> violations, string messageKey)
    {
        if (!violations.Contains(messageKey))
        {
            violations.Add(messageKey);
        }
    }
}
