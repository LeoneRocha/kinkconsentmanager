using KinkConsentManager.Core.Domain.DTOs.Checklists;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Serviço isolado responsável por avaliar se todas as questões do schema foram respondidas.
/// </summary>
public interface IChecklistCompletionService
{
    /// <summary>
    /// Avalia a completude do <paramref name="plainAnswersJson"/> para a <paramref name="schemaVersion"/> informada.
    /// </summary>
    /// <param name="schemaVersion">Versão SemVer do schema.</param>
    /// <param name="plainAnswersJson">Payload JSON em texto plano das respostas.</param>
    /// <param name="cancellationToken">Token para cancelamento assíncrono.</param>
    /// <returns>Resultado com status de completude e pendências.</returns>
    Task<ChecklistCompletionResult> EvaluateAsync(
        string schemaVersion,
        string plainAnswersJson,
        CancellationToken cancellationToken = default);
}
