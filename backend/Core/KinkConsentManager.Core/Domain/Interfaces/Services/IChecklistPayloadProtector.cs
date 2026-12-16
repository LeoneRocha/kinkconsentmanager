using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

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
    string ProtectEnvelope(string plainAnswersJson, EnvelopeAadContext context, out short kekVersion);

    /// <summary>
    /// Decifra <paramref name="storedAnswersJson"/> no formato envelope <c>KCM1</c> usando <paramref name="context"/>.
    /// </summary>
    string Unprotect(string storedAnswersJson, EnvelopeAadContext context);
}
