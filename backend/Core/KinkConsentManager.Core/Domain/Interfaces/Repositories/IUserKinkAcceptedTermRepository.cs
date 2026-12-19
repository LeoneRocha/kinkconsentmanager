using KinkConsentManager.Core.Domain.Entities;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>
/// Contrato de repositório para persistência e consulta da aceitação dos Termos de Uso (<see cref="UserKinkAcceptedTerm"/>).
/// Para gravar ou trocar o aceite use só <see cref="RecordAcceptanceAsync"/>: o <c>UpdateAsync</c> genérico é ignorado pelo contexto.
/// </summary>
public interface IUserKinkAcceptedTermRepository : IGenericRepository<UserKinkAcceptedTerm>
{
    /// <summary>
    /// Busca o registro único (0..1) de aceitação dos Termos de Uso pertencente ao usuário informado.
    /// </summary>
    /// <param name="userKinkId">Identificador do usuário.</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    Task<UserKinkAcceptedTerm?> GetByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Busca (somente leitura) um aceite, vigente ou arquivado, já com o conteúdo comprimido (<c>Include</c> explícito).
    /// Só para leitura interna: login, refresh e consultas de usuário nunca carregam o conteúdo.
    /// </summary>
    /// <param name="acceptedTermId">Identificador do aceite.</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    Task<UserKinkAcceptedTerm?> GetWithContentAsync(
        long acceptedTermId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Grava o aceite do usuário com a linha dele bloqueada (mesma serialização da exclusão da conta).
    /// Sem aceite anterior, insere. Com aceite de outra versão, copia o anterior para o arquivo
    /// (<c>SupersededByNewVersion</c>) e grava o novo no mesmo <c>SaveChanges</c>. Com aceite ativo da mesma versão
    /// (ou de versão posterior), não altera nada: a prova original é preservada.
    /// </summary>
    /// <param name="acceptance">Aceite a gravar (<see cref="UserKinkAcceptedTerm.UserKinkId"/> preenchido).</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    /// <returns>O aceite persistido, ou <see langword="null"/> se a conta deixou de existir.</returns>
    Task<UserKinkAcceptedTerm?> RecordAcceptanceAsync(
        UserKinkAcceptedTerm acceptance,
        CancellationToken cancellationToken = default);
}
