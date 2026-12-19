using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Infrastructure.Repositories.Generic;

namespace KinkConsentManager.Core.Domain.Interfaces.Repositories;

/// <summary>Repositório do texto versionado dos Termos (<see cref="TermsDocumentVersion"/>).</summary>
public interface ITermsDocumentVersionRepository : IGenericRepository<TermsDocumentVersion>
{
    /// <summary>Busca (somente leitura) o texto de uma versão e idioma.</summary>
    /// <param name="consentType">Categoria do documento.</param>
    /// <param name="version">Versão.</param>
    /// <param name="language">Idioma na grafia canônica.</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    Task<TermsDocumentVersion?> GetAsync(
        TermsConsentType consentType,
        TermsConsentVersionType version,
        string language,
        CancellationToken cancellationToken = default);

    /// <summary>Desanexa do contexto uma linha cuja gravação falhou, para não ser regravada por um <c>SaveChanges</c> posterior.</summary>
    /// <param name="row">Linha que falhou ao ser inserida.</param>
    void Detach(TermsDocumentVersion row);
}
