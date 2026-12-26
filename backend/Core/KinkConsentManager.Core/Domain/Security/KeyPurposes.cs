namespace KinkConsentManager.Core.Domain.Security;

/// <summary>Finalidades usadas na derivação de pepper por HKDF (blind index do KCM).</summary>
public static class KeyPurposes
{
    /// <summary>Identidade externa (provedor + subject).</summary>
    public const string ExternalLogin = "external-login";

    /// <summary>E-mail.</summary>
    public const string Email = "email";

    /// <summary>Login.</summary>
    public const string Login = "login";

    /// <summary>Embrulho de DEK com a KEK (mesmo valor de <c>ConfigurationVersionedKeyProvider.KekWrapPurpose</c> do SDK).</summary>
    public const string KekWrap = "kek-wrap";

    /// <summary>Assinatura do desafio anti-bot do formulário de contato.</summary>
    public const string ContactChallenge = "contact-challenge";

    /// <summary>Fingerprint de origem (IP normalizado) do formulário de contato.</summary>
    public const string ContactOrigin = "contact-origin";

    /// <summary>Fingerprint de conteúdo normalizado do formulário de contato.</summary>
    public const string ContactContent = "contact-content";
}
