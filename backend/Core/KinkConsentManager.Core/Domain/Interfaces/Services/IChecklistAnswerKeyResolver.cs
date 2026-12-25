using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Fachada de resolução de chaves de resposta (UID ou ID legado) sobre o catálogo. Nunca lança para chave desconhecida.
/// </summary>
public interface IChecklistAnswerKeyResolver
{
    /// <summary>
    /// Devolve um resolvedor ligado ao catálogo da edição informada (cada versão do checklist tem o seu arquivo). Sem esta chamada,
    /// os métodos abaixo resolvem pelo catálogo da Mínima.
    /// </summary>
    /// <param name="versionType">Versão do checklist inteiro.</param>
    IChecklistAnswerKeyResolver ForVersion(ChecklistVersionType versionType);

    /// <summary>Resolve uma pergunta por UID ou ID legado.</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="uidOrLegacyId">UID ou ID legado da pergunta.</param>
    /// <param name="question">Pergunta resolvida.</param>
    bool TryResolveQuestion(string schemaVersion, string? uidOrLegacyId, [NotNullWhen(true)] out ChecklistSchemaItemDefinition? question);

    /// <summary>Resolve uma opção por UID ou ID legado, dentro da pergunta informada.</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="questionUidOrLegacyId">Pergunta pai (UID ou ID legado).</param>
    /// <param name="optionUidOrLegacyId">Opção (UID ou ID legado).</param>
    /// <param name="option">Opção resolvida.</param>
    bool TryResolveOption(
        string schemaVersion,
        string? questionUidOrLegacyId,
        string? optionUidOrLegacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option);

    /// <summary>
    /// Normaliza o par pergunta (<c>questionUid</c>, <c>legacyId</c>): o UID vale quando resolve (R-08);
    /// senão vale o ID legado. O resultado traz o par canônico do catálogo.
    /// </summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="questionUid">UID informado (pode ser nulo).</param>
    /// <param name="legacyId">ID legado informado (pode ser nulo).</param>
    /// <param name="question">Pergunta canônica.</param>
    bool TryNormalizeQuestionPair(
        string schemaVersion,
        string? questionUid,
        string? legacyId,
        [NotNullWhen(true)] out ChecklistSchemaItemDefinition? question);

    /// <summary>Normaliza o par opção (<c>optionUid</c>, <c>legacyId</c>) dentro de uma pergunta, com a mesma regra do par de pergunta.</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="questionUidOrLegacyId">Pergunta pai (UID ou ID legado).</param>
    /// <param name="optionUid">UID da opção informado (pode ser nulo).</param>
    /// <param name="legacyId">ID legado da opção informado (pode ser nulo).</param>
    /// <param name="option">Opção canônica.</param>
    bool TryNormalizeOptionPair(
        string schemaVersion,
        string? questionUidOrLegacyId,
        string? optionUid,
        string? legacyId,
        [NotNullWhen(true)] out ChecklistSchemaOptionDefinition? option);

    /// <summary>Indica se a opção existe em alguma pergunta de alguma edição registrada (UID ou ID legado).</summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="optionUidOrLegacyId">UID ou ID legado da opção.</param>
    bool OptionExistsInAnyQuestion(string schemaVersion, string? optionUidOrLegacyId);
}
