using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Validators.Profiles;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Implementação de <see cref="IChecklistProfilePrefillService"/>. Lê os padrões protegidos do perfil, revalida cada um
/// contra o catálogo atual e devolve cópias <c>prefilled</c>. LGPD: só contagens vão para o log, nunca o conteúdo.
/// </summary>
public sealed class ChecklistProfilePrefillService : IChecklistProfilePrefillService
{
    private readonly IUserKinkProfileRepository _profileRepository;
    private readonly IProfilePayloadProtector _profileProtector;
    private readonly IChecklistAnswerKeyResolver _resolver;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistProfilePrefillService"/>.
    /// </summary>
    /// <param name="profileRepository">Repositório do perfil.</param>
    /// <param name="profileProtector">Protetor do envelope <c>KCM1</c> dos metadados do perfil.</param>
    /// <param name="resolver">Resolvedor de perguntas e opções do catálogo.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public ChecklistProfilePrefillService(
        IUserKinkProfileRepository profileRepository,
        IProfilePayloadProtector profileProtector,
        IChecklistAnswerKeyResolver resolver,
        IAppLogger logger)
    {
        _profileRepository = profileRepository ?? throw new ArgumentNullException(nameof(profileRepository));
        _profileProtector = profileProtector ?? throw new ArgumentNullException(nameof(profileProtector));
        _resolver = resolver ?? throw new ArgumentNullException(nameof(resolver));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ChecklistProfilePrefillResult> BuildAsync(
        long userKinkId,
        ChecklistSchemaDefinition schema,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var profile = await _profileRepository.GetByUserKinkIdAsync(userKinkId, cancellationToken);
            if (profile is null || !profile.IsActive || string.IsNullOrEmpty(profile.MetadataProtected))
            {
                return ChecklistProfilePrefillResult.Empty;
            }

            var defaults = _profileProtector.UnprotectMetadata(profile.MetadataProtected, profile.UserKinkId).ChecklistDefaults;
            if (defaults is null || defaults.Count == 0)
            {
                return ChecklistProfilePrefillResult.Empty;
            }

            var result = BuildEntries(defaults, new PrefillContext(schema, _resolver.ForVersion(schema.VersionType)));
            _logger.LogInfo(
                "Prefilled new checklist from profile defaults for UserKinkId {UserKinkId} (Applied {AppliedCount}, Discarded {DiscardedCount}).",
                userKinkId,
                result.Entries.Count,
                result.DiscardedCount);
            return result;
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            // O pré-preenchimento é opcional: nunca impede a criação do checklist. Só o tipo da falha é logado.
            _logger.LogWarning(
                "Profile prefill skipped for UserKinkId {UserKinkId} (Error {ErrorType}).",
                userKinkId,
                ex.GetType().Name);
            return ChecklistProfilePrefillResult.Empty;
        }
    }

    /// <summary>
    /// Converte os padrões do perfil em respostas ordenadas pela ordem do schema, contando os padrões descartados.
    /// </summary>
    private static ChecklistProfilePrefillResult BuildEntries(
        Dictionary<string, ProfileChecklistDefault> defaults,
        PrefillContext context)
    {
        var built = new List<(int Order, ChecklistAnswerEntry Entry)>(defaults.Count);
        var discarded = 0;

        foreach (var (key, value) in defaults)
        {
            var entry = TryBuildEntry(key, value, context, out var order);
            if (entry is null)
            {
                discarded++;
                continue;
            }

            built.Add((order, entry));
        }

        var entries = built.OrderBy(b => b.Order).Select(b => b.Entry).ToList();
        return new ChecklistProfilePrefillResult(entries, discarded);
    }

    /// <summary>
    /// Monta a resposta de uma pergunta a partir do padrão do perfil. Devolve <c>null</c> quando a pergunta não existe, não é elegível ou o padrão deixou de ser válido.
    /// </summary>
    private static ChecklistAnswerEntry? TryBuildEntry(
        string key,
        ProfileChecklistDefault? value,
        PrefillContext context,
        out int order)
    {
        order = 0;

        // Opção removida do catálogo é ignorada; as demais do mesmo padrão continuam valendo.
        if (value is null
            || !ProfileChecklistDefaultsRules
                .DiscardRemoved(
                    new Dictionary<string, ProfileChecklistDefault>(1, StringComparer.Ordinal) { [key] = value },
                    context.Resolver,
                    out _,
                    out _)
                .TryGetValue(key, out value)
            || !context.Resolver.TryResolveQuestion(context.Schema.SchemaVersion, key, out var question)
            || !string.Equals(question.QuestionUid, key, StringComparison.Ordinal)
            || !question.ProfileEligible)
        {
            return null;
        }

        // Mesma regra estrita do PUT do perfil: um padrão que deixou de ser válido é descartado.
        var single = new Dictionary<string, ProfileChecklistDefault>(1, StringComparer.Ordinal) { [key] = value };
        if (ProfileChecklistDefaultsRules.CollectViolations(single, context.Resolver).Count > 0)
        {
            return null;
        }

        order = question.Order;
        return question.Type switch
        {
            ChecklistQuestionType.SingleChoice => BuildSingleChoice(question, value, context),
            ChecklistQuestionType.MultipleChoice => BuildMultipleChoice(question, value, context),
            ChecklistQuestionType.RestrictedText => BuildRestrictedText(question, value),
            _ => null
        };
    }

    /// <summary>
    /// Monta a resposta de uma pergunta de escolha única.
    /// </summary>
    private static ChecklistAnswerEntry? BuildSingleChoice(
        ChecklistSchemaItemDefinition question,
        ProfileChecklistDefault value,
        PrefillContext context)
    {
        if (!TryResolveOption(question, value.SelectedOptionUid, context, out var optionUid, out var legacyId))
        {
            return null;
        }

        var usesOther = ChecklistAnswersDocument.IsOtherSentinel(optionUid);
        return CreateEntry(
            question,
            selectedOptionUid: optionUid,
            selectedOption: legacyId,
            otherText: usesOther ? value.OtherText?.Trim() : null);
    }

    /// <summary>
    /// Monta a resposta de uma pergunta de múltipla escolha; qualquer opção inválida descarta a resposta inteira.
    /// </summary>
    private static ChecklistAnswerEntry? BuildMultipleChoice(
        ChecklistSchemaItemDefinition question,
        ProfileChecklistDefault value,
        PrefillContext context)
    {
        var uids = new List<string>();
        var legacies = new List<string>();
        foreach (var raw in value.SelectedOptionUids ?? ProfileChecklistDefaultsRules.SingleOptionAsList(value) ?? [])
        {
            if (!TryResolveOption(question, raw, context, out var optionUid, out var legacyId))
            {
                return null;
            }

            uids.Add(optionUid);
            legacies.Add(legacyId);
        }

        var usesOther = ChecklistAnswersDocument.ContainsOtherSentinel(uids);
        return CreateEntry(
            question,
            selectedOptionUids: uids,
            selectedOptions: legacies,
            otherText: usesOther ? value.OtherText?.Trim() : null);
    }

    /// <summary>
    /// Monta a resposta de uma pergunta de texto restrito.
    /// </summary>
    private static ChecklistAnswerEntry? BuildRestrictedText(ChecklistSchemaItemDefinition question, ProfileChecklistDefault value) =>
        CreateEntry(question, customText: value.CustomText?.Trim());

    /// <summary>
    /// Resolve a opção pelo catálogo, devolvendo o UID e o ID legado. A opção "outro" só vale quando a pergunta a permite.
    /// </summary>
    private static bool TryResolveOption(
        ChecklistSchemaItemDefinition question,
        string? rawOptionUid,
        PrefillContext context,
        out string optionUid,
        out string legacyId)
    {
        optionUid = string.Empty;
        legacyId = string.Empty;
        if (ChecklistAnswersDocument.IsOtherSentinel(rawOptionUid))
        {
            optionUid = ChecklistAnswersDocument.OtherOptionSentinel;
            legacyId = ChecklistAnswersDocument.OtherOptionSentinel;
            return question.AllowOtherOption;
        }

        if (!context.Resolver.TryResolveOption(context.Schema.SchemaVersion, question.QuestionUid, rawOptionUid, out var option))
        {
            return false;
        }

        optionUid = option.OptionUid;
        legacyId = option.LegacyId;
        return true;
    }

    /// <summary>
    /// Cria a resposta marcada como pré-preenchida (<see cref="ChecklistReviewStatusType.Prefilled"/>) com a origem base.
    /// </summary>
    private static ChecklistAnswerEntry CreateEntry(
        ChecklistSchemaItemDefinition question,
        string? selectedOptionUid = null,
        string? selectedOption = null,
        IReadOnlyList<string>? selectedOptionUids = null,
        IReadOnlyList<string>? selectedOptions = null,
        string? otherText = null,
        string? customText = null) =>
        new(
            question.QuestionUid,
            question.LegacyId,
            null,
            null,
            selectedOptionUid,
            selectedOption,
            selectedOptionUids,
            selectedOptions,
            otherText,
            customText,
            ChecklistItemOriginType.Base,
            ChecklistReviewStatusType.Prefilled);

    /// <summary>
    /// Contexto do pré-preenchimento: o schema da edição e o resolvedor já ajustado a ela.
    /// </summary>
    /// <param name="Schema">Schema resolvido do checklist.</param>
    /// <param name="Resolver">Resolvedor de perguntas e opções da edição do schema.</param>
    private sealed record PrefillContext(ChecklistSchemaDefinition Schema, IChecklistAnswerKeyResolver Resolver);
}
