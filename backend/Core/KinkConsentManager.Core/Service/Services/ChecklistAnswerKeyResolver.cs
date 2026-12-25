using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models.Checklists;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Fachada fina sobre <see cref="IChecklistSchemaCatalog"/> que resolve chaves de resposta por UID ou ID legado.
/// </summary>
public sealed class ChecklistAnswerKeyResolver : IChecklistAnswerKeyResolver
{
    private readonly IChecklistSchemaCatalog _catalog;
    private readonly ChecklistVersionType _versionType;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ChecklistAnswerKeyResolver"/> ligada ao catálogo da Mínima.
    /// </summary>
    public ChecklistAnswerKeyResolver(IChecklistSchemaCatalog catalog)
        : this(catalog, ChecklistVersionType.Minimal)
    {
    }

    private ChecklistAnswerKeyResolver(IChecklistSchemaCatalog catalog, ChecklistVersionType versionType)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
        _versionType = versionType;
    }

    /// <inheritdoc />
    public IChecklistAnswerKeyResolver ForVersion(ChecklistVersionType versionType)
    {
        return versionType == _versionType ? this : new ChecklistAnswerKeyResolver(_catalog, versionType);
    }

    /// <inheritdoc />
    public bool TryResolveQuestion(string schemaVersion, string? uidOrLegacyId, [NotNullWhen(true)] out ChecklistSchemaItemDefinition? question)
    {
        question = null;
        return !string.IsNullOrWhiteSpace(schemaVersion)
            && !string.IsNullOrWhiteSpace(uidOrLegacyId)
            && _catalog.TryResolveItem(_versionType, schemaVersion, uidOrLegacyId.Trim(), out question);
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
            && _catalog.TryResolveOption(_versionType, schemaVersion, questionUidOrLegacyId.Trim(), optionUidOrLegacyId.Trim(), out option);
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

    /// <inheritdoc />
    public bool OptionExistsInAnyQuestion(string schemaVersion, string? optionUidOrLegacyId) =>
        !string.IsNullOrWhiteSpace(schemaVersion)
        && !string.IsNullOrWhiteSpace(optionUidOrLegacyId)
        && _catalog.OptionExistsInAnyEdition(schemaVersion, optionUidOrLegacyId.Trim());
}
