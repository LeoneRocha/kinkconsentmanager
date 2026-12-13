using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Helpers compartilhados para resolução de versão vigente dos Termos de Uso, sanitização de IP e mapeamento de aceite.
/// </summary>
internal static class TermsConsentHelper
{
    internal static TermsConsentVersion ResolveVersion(string? requestedVersion, TermsOfUseOptions? options)
    {
        if (TryParseVersion(requestedVersion, out var requested))
        {
            return requested;
        }

        return ResolveCurrentVersion(options);
    }

    internal static TermsConsentVersion ResolveCurrentVersion(TermsOfUseOptions? options) =>
        TryParseVersion(options?.CurrentVersion, out var configured)
            ? configured
            : TermsConsentVersion.V1_0_0;

    internal static bool TryParseVersion(string? raw, out TermsConsentVersion version)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            version = TermsConsentVersion.None;
            return false;
        }

        if (string.Equals(trimmed, TermsOfUseOptions.DefaultVersion, StringComparison.OrdinalIgnoreCase) ||
            string.Equals(trimmed, $"v{TermsOfUseOptions.DefaultVersion}", StringComparison.OrdinalIgnoreCase))
        {
            version = TermsConsentVersion.V1_0_0;
            return true;
        }

        if (Enum.TryParse<TermsConsentVersion>(trimmed, ignoreCase: true, out var parsed) &&
            Enum.IsDefined(parsed) &&
            parsed != TermsConsentVersion.None)
        {
            version = parsed;
            return true;
        }

        version = TermsConsentVersion.None;
        return false;
    }

    internal static string? ToVersionString(TermsConsentVersion version) => version switch
    {
        TermsConsentVersion.V1_0_0 => TermsOfUseOptions.DefaultVersion,
        TermsConsentVersion.None => null,
        _ => null
    };

    internal static string? TruncateIp(string? remoteIp)
    {
        var trimmed = remoteIp?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return trimmed.Length > 64 ? trimmed[..64] : trimmed;
    }

    internal static UserKinkDto MapWithCurrentTerms(
        ISmartCoreHubMapper mapper,
        UserKink user,
        TermsOfUseOptions? options)
    {
        var dto = mapper.Map<UserKinkDto>(user);
        var currentVersion = ResolveCurrentVersion(options);
        if (currentVersion == TermsConsentVersion.V1_0_0)
        {
            return dto;
        }

        var acceptedTerm = user.AcceptedTerm;
        var hasAccepted = acceptedTerm is not null &&
            acceptedTerm.IsActive &&
            acceptedTerm.Accepted &&
            acceptedTerm.ConsentType == TermsConsentType.TermsOfUse &&
            acceptedTerm.ConsentVersion == currentVersion;

        return dto with { HasAcceptedCurrentTerms = hasAccepted };
    }
}
