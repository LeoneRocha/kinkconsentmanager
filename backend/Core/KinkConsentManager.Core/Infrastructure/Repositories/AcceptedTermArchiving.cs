using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Montagem e gravação da cópia imutável do aceite em <c>UserKinkAcceptedTermArchives</c>, compartilhada pela exclusão da conta
/// (<c>AccountDeleted</c>) e pela troca de versão do aceite (<c>SupersededByNewVersion</c>).
/// </summary>
internal static class AcceptedTermArchiving
{
    /// <summary>Monta a cópia do aceite. <c>AccountDeletedAtUtc</c> só é preenchida quando o motivo é a exclusão da conta.</summary>
    internal static UserKinkAcceptedTermArchive BuildArchive(UserKinkAcceptedTerm term, TermsArchiveReasonType reason)
    {
        var now = DateTime.UtcNow;
        return new UserKinkAcceptedTermArchive
        {
            OriginalUserKinkId = term.UserKinkId,
            OriginalAcceptedTermId = term.Id,
            ConsentType = term.ConsentType,
            ConsentVersion = term.ConsentVersion,
            AcceptedAtUtc = term.AcceptedAtUtc,
            AcceptedIp = term.AcceptedIp,
            Source = term.Source,
            LoginSnapshot = term.LoginSnapshot,
            TermsPublishedAtUtc = term.TermsPublishedAtUtc,
            TermsLanguage = term.TermsLanguage,
            TermsContentSha256 = term.TermsContentSha256,
            ArchiveReason = reason,
            ArchivedAtUtc = now,
            AccountDeletedAtUtc = reason == TermsArchiveReasonType.AccountDeleted ? now : null,
            CreatedAt = now,
            UpdatedAt = now,
            IsActive = true
        };
    }

    /// <summary>Indica se o aceite já tem cópia (mesma chave do índice único: conta, versão e data do aceite).</summary>
    internal static async Task<bool> IsArchivedAsync(
        KinkConsentManagerDbContext context,
        UserKinkAcceptedTerm term,
        CancellationToken cancellationToken) =>
        await context.Set<UserKinkAcceptedTermArchive>().AsNoTracking().AnyAsync(
            a => a.OriginalUserKinkId == term.UserKinkId
                 && a.ConsentVersion == term.ConsentVersion
                 && a.AcceptedAtUtc == term.AcceptedAtUtc,
            cancellationToken);

    /// <summary>Acrescenta a cópia ao contexto (sem salvar) quando ela ainda não existe.</summary>
    internal static async Task StageArchiveAsync(
        KinkConsentManagerDbContext context,
        UserKinkAcceptedTerm term,
        TermsArchiveReasonType reason,
        CancellationToken cancellationToken)
    {
        if (await IsArchivedAsync(context, term, cancellationToken))
        {
            return;
        }

        await context.Set<UserKinkAcceptedTermArchive>().AddAsync(BuildArchive(term, reason), cancellationToken);
    }
}
