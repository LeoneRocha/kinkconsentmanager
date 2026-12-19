using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>Repositório EF Core do texto versionado dos Termos.</summary>
public sealed class TermsDocumentVersionRepository
    : GenericRepository<TermsDocumentVersion, KinkConsentManagerDbContext>, ITermsDocumentVersionRepository
{
    /// <summary>Inicializa uma nova instância de <see cref="TermsDocumentVersionRepository"/>.</summary>
    /// <param name="dbScope">Escopo EF Core do contexto.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public TermsDocumentVersionRepository(IKinkConsentManagerDbScope dbScope, IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public async Task<TermsDocumentVersion?> GetAsync(
        TermsConsentType consentType,
        TermsConsentVersionType version,
        string language,
        CancellationToken cancellationToken = default)
    {
        return await _dbSet
            .AsNoTracking()
            .FirstOrDefaultAsync(
                t => t.ConsentType == consentType && t.ConsentVersion == version && t.Language == language,
                cancellationToken);
    }

    /// <inheritdoc />
    public void Detach(TermsDocumentVersion row)
    {
        ArgumentNullException.ThrowIfNull(row);
        _context.Entry(row).State = EntityState.Detached;
    }
}
