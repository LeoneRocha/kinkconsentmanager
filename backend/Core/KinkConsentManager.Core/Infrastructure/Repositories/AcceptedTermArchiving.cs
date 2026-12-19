using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Infrastructure.Repositories;

/// <summary>
/// Arquivamento do aceite dos Termos na tabela única <c>UserKinkAcceptedTerms</c>: a linha é solta do usuário (sem cópia e sem
/// exclusão), compartilhado pela exclusão da conta (<c>AccountDeleted</c>) e pela troca de versão (<c>SupersededByNewVersion</c>).
/// </summary>
internal static class AcceptedTermArchiving
{
    /// <summary>
    /// Solta a linha do usuário e registra o motivo. Preserva data, IP, login, idioma, hash e versão do aceite.
    /// <c>AccountDeletedAtUtc</c> só é preenchida quando o motivo é a exclusão da conta. Não salva.
    /// </summary>
    /// <param name="term">Linha vigente (rastreada pelo contexto).</param>
    /// <param name="reason">Motivo do arquivamento.</param>
    /// <param name="originalUserKinkId">Conta a que o aceite pertencia.</param>
    /// <param name="now">Momento do arquivamento (UTC).</param>
    internal static void Release(
        UserKinkAcceptedTerm term,
        TermsArchiveReasonType reason,
        long originalUserKinkId,
        DateTime now)
    {
        term.UserKinkId = null;
        term.OriginalUserKinkId = originalUserKinkId;
        term.ArchiveReason = reason;
        term.ArchivedAtUtc = now;
        term.AccountDeletedAtUtc = reason == TermsArchiveReasonType.AccountDeleted ? now : null;
        term.UpdatedAt = now;
    }
}
