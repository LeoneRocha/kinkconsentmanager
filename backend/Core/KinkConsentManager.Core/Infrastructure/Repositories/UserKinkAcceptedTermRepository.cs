using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório EF Core para registros únicos (0..1 por usuário) de aceitação dos Termos de Uso.
/// </summary>
public sealed class UserKinkAcceptedTermRepository
    : GenericRepository<UserKinkAcceptedTerm, KinkConsentManagerDbContext>, IUserKinkAcceptedTermRepository
{
    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkAcceptedTermRepository"/>.
    /// </summary>
    /// <param name="dbScope">Escopo EF Core do contexto <see cref="KinkConsentManagerDbContext"/>.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public UserKinkAcceptedTermRepository(
        IKinkConsentManagerDbScope dbScope,
        IAppLogger logger)
        : base(dbScope, logger)
    {
    }

    /// <inheritdoc />
    public async Task<UserKinkAcceptedTerm?> GetByUserKinkIdAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        if (userKinkId <= 0)
        {
            return null;
        }

        return await _dbSet
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.UserKinkId == userKinkId, cancellationToken);
    }

    /// <inheritdoc />
    public async Task<UserKinkAcceptedTerm?> RecordAcceptanceAsync(
        UserKinkAcceptedTerm acceptance,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(acceptance);
        if (acceptance.UserKinkId <= 0)
        {
            return null;
        }

        return await UserKinkRowLock.RunAsync(
            _context,
            acceptance.UserKinkId,
            token => RecordLockedAsync(acceptance, token),
            cancellationToken);
    }

    private async Task<UserKinkAcceptedTerm?> RecordLockedAsync(UserKinkAcceptedTerm acceptance, CancellationToken cancellationToken)
    {
        var userStillExists = await _context.Set<UserKink>().AsNoTracking()
            .AnyAsync(u => u.Id == acceptance.UserKinkId, cancellationToken);
        if (!userStillExists)
        {
            return null;
        }

        // Leitura depois do bloqueio: enxerga o aceite mais recente, inclusive o gravado por outra requisição.
        var existing = await _dbSet.AsNoTracking()
            .FirstOrDefaultAsync(t => t.UserKinkId == acceptance.UserKinkId, cancellationToken);

        if (existing is null)
        {
            await _dbSet.AddAsync(acceptance, cancellationToken);
            await _context.SaveChangesAsync(cancellationToken);
            _context.Entry(acceptance).State = EntityState.Detached;
            return acceptance;
        }

        if (IsSameOrNewerAcceptance(existing, acceptance))
        {
            // Repetir o aceite não gera arquivo nem altera a prova original (data, IP, login e hash).
            return existing;
        }

        await AcceptedTermArchiving.StageArchiveAsync(
            _context, existing, TermsArchiveReasonType.SupersededByNewVersion, cancellationToken);

        existing.ConsentType = acceptance.ConsentType;
        existing.ConsentVersion = acceptance.ConsentVersion;
        existing.Accepted = true;
        existing.AcceptedAtUtc = acceptance.AcceptedAtUtc;
        existing.AcceptedIp = acceptance.AcceptedIp;
        existing.Source = acceptance.Source;
        existing.LoginSnapshot = acceptance.LoginSnapshot;
        existing.TermsLanguage = acceptance.TermsLanguage;
        existing.TermsContentSha256 = acceptance.TermsContentSha256;
        existing.TermsPublishedAtUtc = acceptance.TermsPublishedAtUtc;
        existing.IsActive = true;
        existing.UpdateTimestamp();

        _dbSet.Update(existing);
        _context.AllowAcceptedTermWrites = true;
        try
        {
            await _context.SaveChangesAsync(cancellationToken);
        }
        finally
        {
            _context.AllowAcceptedTermWrites = false;
        }

        _context.Entry(existing).State = EntityState.Detached;
        return existing;
    }

    private static bool IsSameOrNewerAcceptance(UserKinkAcceptedTerm existing, UserKinkAcceptedTerm incoming) =>
        existing.IsActive &&
        existing.Accepted &&
        existing.ConsentType == incoming.ConsentType &&
        existing.ConsentVersion >= incoming.ConsentVersion;
}
