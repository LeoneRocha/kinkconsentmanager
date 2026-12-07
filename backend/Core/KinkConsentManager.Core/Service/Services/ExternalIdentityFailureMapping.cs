using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Tradução uniforme de <see cref="ExternalIdentityFailureReason"/> para chave de mensagem e status HTTP.
/// </summary>
internal static class ExternalIdentityFailureMapping
{
    /// <summary>Resultado da tradução.</summary>
    /// <param name="MessageKey">Chave localizada.</param>
    /// <param name="FallbackMessage">Mensagem padrão em inglês.</param>
    /// <param name="StatusCode">Status HTTP.</param>
    internal readonly record struct Mapped(string MessageKey, string FallbackMessage, int StatusCode);

    /// <summary>Traduz o motivo de falha (provedor desabilitado é indistinguível de não suportado).</summary>
    /// <param name="reason">Motivo retornado pela facade.</param>
    internal static Mapped Map(ExternalIdentityFailureReason reason) => reason switch
    {
        ExternalIdentityFailureReason.ProviderUnavailable => new(
            AuthenticationMessageKeys.ExternalProviderUnavailable,
            "The external sign-in provider is temporarily unavailable. Please try again later.",
            503),
        ExternalIdentityFailureReason.ProviderDisabled or ExternalIdentityFailureReason.ProviderNotSupported => new(
            AuthenticationMessageKeys.ExternalProviderNotSupported,
            "This sign-in provider is not available.",
            404),
        _ => new(
            AuthenticationMessageKeys.ExternalTokenInvalid,
            "Unable to verify your sign-in with the external provider. Please try again.",
            401)
    };

    /// <summary>Mapeamento para provedor desconhecido/desabilitado.</summary>
    internal static Mapped NotSupported => Map(ExternalIdentityFailureReason.ProviderNotSupported);
}
