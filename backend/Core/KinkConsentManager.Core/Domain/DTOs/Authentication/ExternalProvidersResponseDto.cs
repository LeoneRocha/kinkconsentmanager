using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>
/// Lista os provedores de identidade externa habilitados na API para o frontend.
/// </summary>
/// <param name="Providers">Provedores ativos no ambiente atual.</param>
public sealed record ExternalProvidersResponseDto(IReadOnlyList<ExternalIdentityProvider> Providers);
