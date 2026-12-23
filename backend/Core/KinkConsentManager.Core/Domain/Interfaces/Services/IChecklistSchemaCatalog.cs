using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Orquestrador do catálogo estrutural do checklist: ninguém lê o JSON do catálogo diretamente.
/// </summary>
public interface IChecklistSchemaCatalog
{
    /// <summary>
    /// Obtém a definição estrutural da versão de schema informada.
    /// </summary>
    /// <param name="schemaVersion">Versão do schema (ex.: "3.1"; "3.0", "2.0", "1.0.0" e "1.1.0" são visões de compatibilidade).</param>
    /// <returns>Definição cacheada ou <c>null</c> quando a versão não for suportada.</returns>
    ChecklistSchemaDefinition? GetSchema(string schemaVersion);

    /// <summary>
    /// Obtém a definição do catálogo da versão do checklist (cada versão tem seu próprio arquivo de catálogo).
    /// </summary>
    /// <param name="versionType">Versão do checklist inteiro.</param>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <returns>Definição cacheada ou <c>null</c> quando a versão do checklist não tem catálogo ou o schema não é suportado.</returns>
    ChecklistSchemaDefinition? GetSchema(ChecklistVersionType versionType, string schemaVersion);

    /// <summary>Indica se a versão do checklist tem catálogo registrado no backend (hoje só a Mínima).</summary>
    /// <param name="versionType">Versão do checklist inteiro.</param>
    bool HasCatalog(ChecklistVersionType versionType);

    /// <summary>
    /// Indica se a versão é suportada pelo catálogo (corrente mais as substituídas). Uma versão de duas partes
    /// (ex.: "1.0") equivale à de três partes com patch zero ("1.0.0").
    /// </summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    bool IsSupportedVersion(string schemaVersion);

    /// <summary>Resolve uma pergunta por UID ou ID legado.</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="uidOrLegacyId"><c>question_&lt;guid&gt;</c> ou ID legado.</param>
    /// <param name="item">Pergunta resolvida.</param>
    bool TryResolveItem(string schemaVersion, string uidOrLegacyId, [NotNullWhen(true)] out ChecklistSchemaItemDefinition? item);

    /// <summary>Resolve uma pergunta por UID ou ID legado no catálogo da versão do checklist informada.</summary>
    /// <param name="versionType">Versão do checklist inteiro (escolhe o arquivo de catálogo).</param>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="uidOrLegacyId"><c>question_&lt;guid&gt;</c> ou ID legado.</param>
    /// <param name="item">Pergunta resolvida.</param>
    bool TryResolveItem(
        ChecklistVersionType versionType,
        string schemaVersion,
        string uidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaItemDefinition? item);

    /// <summary>Resolve uma opção por UID ou ID legado no catálogo da versão do checklist informada.</summary>
    /// <param name="versionType">Versão do checklist inteiro (escolhe o arquivo de catálogo).</param>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="questionUidOrLegacyId">Pergunta pai (UID ou ID legado).</param>
    /// <param name="optionUidOrLegacyId">Opção (UID ou ID legado).</param>
    /// <param name="option">Opção resolvida.</param>
    bool TryResolveOption(
        ChecklistVersionType versionType,
        string schemaVersion,
        string questionUidOrLegacyId,
        string optionUidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option);

    /// <summary>Resolve uma opção de uma pergunta, por UID ou ID legado de ambas.</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="questionUidOrLegacyId">Pergunta pai (UID ou ID legado).</param>
    /// <param name="optionUidOrLegacyId">Opção (UID ou ID legado).</param>
    /// <param name="option">Opção resolvida.</param>
    bool TryResolveOption(
        string schemaVersion,
        string questionUidOrLegacyId,
        string optionUidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option);

    /// <summary>Converte um ID legado (grupo, pergunta ou opção) em UID; <c>null</c> se desconhecido.</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="legacyId">ID legado.</param>
    string? ToUid(string schemaVersion, string legacyId);

    /// <summary>Converte um UID (grupo, pergunta ou opção) em ID legado; <c>null</c> se desconhecido.</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="uid">UID.</param>
    string? ToLegacyId(string schemaVersion, string uid);
}
