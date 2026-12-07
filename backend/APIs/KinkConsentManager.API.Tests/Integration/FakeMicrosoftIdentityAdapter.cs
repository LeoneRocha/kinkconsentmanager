using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.API.Tests.Integration;

/// <summary>
/// Dublê do adapter Microsoft para testes de integração (sem rede/JWKS). Formato do token fake:
/// <c>valid:{sub}</c>, <c>stale:{sub}</c>, <c>unavailable</c>; demais ⇒ inválido.
/// </summary>
public sealed class FakeMicrosoftIdentityAdapter : IExternalIdentityProviderAdapter
{
    public ExternalIdentityProvider Provider => ExternalIdentityProvider.Microsoft;

    public static string Valid(string subject) => $"valid:{subject}";

    public Task<ExternalIdentityValidationResult> ValidateIdTokenAsync(string idToken, CancellationToken cancellationToken = default)
    {
        var parts = idToken.Split(':', 2);
        var result = parts switch
        {
            ["valid", var sub] => Success(sub, DateTimeOffset.UtcNow),
            ["stale", var sub] => Success(sub, DateTimeOffset.UtcNow.AddMinutes(-10)),
            ["unavailable"] => ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.ProviderUnavailable),
            _ => ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.InvalidToken)
        };

        return Task.FromResult(result);
    }

    private static ExternalIdentityValidationResult Success(string subject, DateTimeOffset issuedAt) =>
        ExternalIdentityValidationResult.Success(new ExternalIdentityPrincipal(ExternalIdentityProvider.Microsoft, subject, issuedAt));
}
