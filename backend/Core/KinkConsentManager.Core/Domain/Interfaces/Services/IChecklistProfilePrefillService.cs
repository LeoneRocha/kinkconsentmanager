using KinkConsentManager.Core.Domain.Models.Checklists;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Monta as respostas pré-preenchidas (<c>reviewStatus = prefilled</c>) de um checklist novo a partir
/// das respostas padrão guardadas no perfil do usuário. O resultado é uma cópia (D-14).
/// </summary>
public interface IChecklistProfilePrefillService
{
    /// <summary>
    /// Lê o perfil do usuário e devolve as respostas padrão ainda válidas no schema informado.
    /// Padrões obsoletos, inelegíveis ou com opção inválida são descartados em silêncio e apenas contados.
    /// Nunca lança por falha de leitura do perfil: devolve resultado vazio.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário dono do perfil.</param>
    /// <param name="schemaVersion">Versão do schema do checklist que será criado.</param>
    /// <param name="cancellationToken">Token para cancelar a operação assíncrona.</param>
    Task<ChecklistProfilePrefillResult> BuildAsync(
        long userKinkId,
        string schemaVersion,
        CancellationToken cancellationToken = default);
}
