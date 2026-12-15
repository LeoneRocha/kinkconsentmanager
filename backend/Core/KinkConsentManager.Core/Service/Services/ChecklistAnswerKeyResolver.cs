using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Fachada fina sobre <see cref="IChecklistSchemaCatalog"/> que resolve chaves de resposta por UID ou ID legado.
/// </summary>
public sealed class ChecklistAnswerKeyResolver : IChecklistAnswerKeyResolver
{
    private readonly IChecklistSchemaCatalog _catalog;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistAnswerKeyResolver"/>.
    /// </summary>
    public ChecklistAnswerKeyResolver(IChecklistSchemaCatalog catalog)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
    }

    /// <inheritdoc />
    public bool TryResolveQuestion(string schemaVersion, string? uidOrLegacyId, [NotNullWhen(true)] out ChecklistSchemaItemDefinition? question)
    {
        question = null;
        return !string.IsNullOrWhiteSpace(schemaVersion)
            && !string.IsNullOrWhiteSpace(uidOrLegacyId)
            && _catalog.TryResolveItem(schemaVersion, uidOrLegacyId.Trim(), out question);
    }

    /// <inheritdoc />
    public bool TryResolveOption(
        string schemaVersion,
        string? questionUidOrLegacyId,
        string? optionUidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option)
    {
        option = null;
        return !string.IsNullOrWhiteSpace(schemaVersion)
            && !string.IsNullOrWhiteSpace(questionUidOrLegacyId)
            && !string.IsNullOrWhiteSpace(optionUidOrLegacyId)
            && _catalog.TryResolveOption(schemaVersion, questionUidOrLegacyId.Trim(), optionUidOrLegacyId.Trim(), out option);
    }

    /// <inheritdoc />
    public bool TryNormalizeQuestionPair(
        string schemaVersion,
        string? questionUid,
        string? legacyId,
        [NotNullWhen(true)] out ChecklistSchemaItemDefinition? question)
    {
        // O UID vale quando resolve; o ID legado é só o plano B (R-08).
        return TryResolveQuestion(schemaVersion, questionUid, out question)
            || TryResolveQuestion(schemaVersion, legacyId, out question);
    }

    /// <inheritdoc />
    public bool TryNormalizeOptionPair(
        string schemaVersion,
        string? questionUidOrLegacyId,
        string? optionUid,
        string? legacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option)
    {
        return TryResolveOption(schemaVersion, questionUidOrLegacyId, optionUid, out option)
            || TryResolveOption(schemaVersion, questionUidOrLegacyId, legacyId, out option);
    }
}
