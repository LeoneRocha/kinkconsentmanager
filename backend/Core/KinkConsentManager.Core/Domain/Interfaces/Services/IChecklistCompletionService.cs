using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Serviço isolado responsável por avaliar se todas as questões do schema foram respondidas.
/// </summary>
public interface IChecklistCompletionService
{
    /// <summary>
    /// Avalia a completude do <paramref name="plainAnswersJson"/> para a <paramref name="schemaVersion"/> informada.
    /// </summary>
    /// <param name="schemaVersion">Versão do schema.</param>
    /// <param name="plainAnswersJson">Payload JSON em texto plano das respostas.</param>
    /// <param name="versionType">Versão do checklist inteiro, que define o catálogo usado na contagem (padrão Mínima).</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    /// <returns>Resultado com status de completude e pendências.</returns>
    Task<ChecklistCompletionResult> EvaluateAsync(
        string schemaVersion,
        string plainAnswersJson,
        ChecklistVersionType versionType = ChecklistVersionType.Minimal,
        CancellationToken cancellationToken = default);
}
