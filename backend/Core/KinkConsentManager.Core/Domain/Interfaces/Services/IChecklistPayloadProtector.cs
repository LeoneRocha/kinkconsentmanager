using KinkConsentManager.Core.Domain.Security;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Contrato para proteção em repouso (envelope <c>KCM1</c>)
/// do conteúdo armazenado em <c>AnswersJsonProtected</c> na tabela <c>kink_consent.UserKinkCheclists</c>.
/// </summary>
public interface IChecklistPayloadProtector
{
    /// <summary>
    /// Cifra <paramref name="plainAnswersJson"/> no envelope <c>KCM1</c> (DEK por registro + AAD com <paramref name="context"/>).
    /// </summary>
    string ProtectEnvelope(string plainAnswersJson, PayloadContext context, out short kekVersion);

    /// <summary>
    /// Decifra <paramref name="storedAnswersJson"/> no formato envelope <c>KCM1</c> usando <paramref name="context"/>.
    /// </summary>
    string Unprotect(string storedAnswersJson, PayloadContext context);
}
