using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.EntityFrameworkCore.Repositories;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Repositório EF Core da tabela única de aceites dos Termos de Uso (vigente 0..1 por usuário e linhas arquivadas).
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
    public async Task<UserKinkAcceptedTerm?> GetWithContentAsync(
        long acceptedTermId,
        CancellationToken cancellationToken = default)
    {
        if (acceptedTermId <= 0)
        {
            return null;
        }

        return await _dbSet
            .AsNoTracking()
            .Include(t => t.Content)
            .FirstOrDefaultAsync(t => t.Id == acceptedTermId, cancellationToken);
    }
    /// <inheritdoc />
    public async Task<UserKinkAcceptedTerm?> RecordAcceptanceAsync(
        UserKinkAcceptedTerm acceptance,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(acceptance);
        if (acceptance.UserKinkId is not > 0)
        {
            return null;
        }

        return await UserKinkRowLock.RunAsync(
            _context,
            acceptance.UserKinkId.Value,
            token => RecordLockedAsync(acceptance, acceptance.UserKinkId.Value, token),
            cancellationToken);
    }

    private async Task<UserKinkAcceptedTerm?> RecordLockedAsync(UserKinkAcceptedTerm acceptance, long userKinkId, CancellationToken cancellationToken)
    {
        var userStillExists = await _context.Set<UserKink>().AsNoTracking()
            .AnyAsync(u => u.Id == userKinkId, cancellationToken);
        if (!userStillExists)
        {
            return null;
        }

        // Leitura depois do bloqueio: enxerga o aceite vigente mais recente, inclusive o gravado por outra requisição.
        // Linha arquivada tem UserKinkId nulo, então só o vigente é encontrado.
        var existing = await _dbSet.AsNoTracking()
            .FirstOrDefaultAsync(t => t.UserKinkId == userKinkId, cancellationToken);

        if (existing is not null && IsSameOrNewerAcceptance(existing, acceptance))
        {
            // Repetir o aceite não gera linha arquivada nem altera a prova original (data, IP, login e hash).
            return existing;
        }

        // A linha nova nasce sempre como vigente, mesmo que o chamador tenha enviado campos de arquivo.
        acceptance.OriginalUserKinkId = null;
        acceptance.ArchiveReason = null;
        acceptance.ArchivedAtUtc = null;
        acceptance.AccountDeletedAtUtc = null;
        acceptance.IsActive = true;
        acceptance.Accepted = true;

        try
        {
            if (existing is not null)
            {
                // Versão mais nova: a linha antiga é solta do usuário (prova intacta) e a nova é inserida no mesmo SaveChanges.
                // O EF ordena o UPDATE antes do INSERT por causa do índice único de UserKinkId.
                _dbSet.Attach(existing);
                AcceptedTermArchiving.Release(
                    existing, TermsArchiveReasonType.SupersededByNewVersion, userKinkId, DateTime.UtcNow);
            }

            await _dbSet.AddAsync(acceptance, cancellationToken);
            _context.AllowAcceptedTermWrites = true;
            try
            {
                await _context.SaveChangesAsync(cancellationToken);
            }
            finally
            {
                _context.AllowAcceptedTermWrites = false;
            }
        }
        finally
        {
            // Evita que o fixup do EF religue um grafo antigo a estas instâncias em um SaveChanges posterior.
            _context.Entry(acceptance).State = EntityState.Detached;
            if (acceptance.Content is not null)
            {
                _context.Entry(acceptance.Content).State = EntityState.Detached;
            }

            if (existing is not null)
            {
                _context.Entry(existing).State = EntityState.Detached;
            }
        }

        return acceptance;
    }

    private static bool IsSameOrNewerAcceptance(UserKinkAcceptedTerm existing, UserKinkAcceptedTerm incoming) =>
        existing.IsActive &&
        existing.Accepted &&
        existing.ConsentType == incoming.ConsentType &&
        existing.ConsentVersion >= incoming.ConsentVersion;
}
