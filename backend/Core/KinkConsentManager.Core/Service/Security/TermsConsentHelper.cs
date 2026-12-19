using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Helpers compartilhados para resolução de versão vigente dos Termos de Uso, sanitização de IP e mapeamento de aceite.
/// </summary>
internal static class TermsConsentHelper
{
    /// <summary>
    /// Versão a gravar: a enviada, quando conhecida; senão a vigente. Quem chama deve recusar antes
    /// qualquer versão explícita diferente da vigente (ver os validadores de aceite e de cadastro).
    /// </summary>
    internal static TermsConsentVersionType ResolveVersion(string? requestedVersion, TermsOfUseOptions? options)
    {
        if (TryParseVersion(requestedVersion, out var requested))
        {
            return requested;
        }

        return ResolveCurrentVersion(options);
    }

    internal static TermsConsentVersionType ResolveCurrentVersion(TermsOfUseOptions? options)
    {
        var configured = (options ?? new TermsOfUseOptions()).ResolveCurrentVersion();
        return configured == TermsConsentVersionType.None ? TermsVersions.Latest : configured;
    }

    internal static TermsConsentVersionType ResolveMinimumRequiredVersion(TermsOfUseOptions? options)
    {
        var minimum = (options ?? new TermsOfUseOptions()).ResolveMinimumRequiredVersion();
        return minimum == TermsConsentVersionType.None ? ResolveCurrentVersion(options) : minimum;
    }

    internal static bool TryParseVersion(string? raw, out TermsConsentVersionType version) =>
        TermsVersions.TryParse(raw, out version);

    internal static string? ToVersionString(TermsConsentVersionType version) => TermsVersions.ToText(version);

    /// <summary>Aceite ativo dos Termos de Uso em alguma versão conhecida (independe da versão exigida).</summary>
    internal static bool IsActiveTermsAcceptance(UserKinkAcceptedTerm? acceptedTerm) =>
        acceptedTerm is not null &&
        acceptedTerm.IsActive &&
        acceptedTerm.Accepted &&
        acceptedTerm.ConsentType == TermsConsentType.TermsOfUse &&
        acceptedTerm.ConsentVersion != TermsConsentVersionType.None;

    /// <summary>Aceite ativo de versão igual ou superior à mínima exigida pelas opções.</summary>
    internal static bool HasAcceptedRequiredTerms(UserKinkAcceptedTerm? acceptedTerm, TermsOfUseOptions? options) =>
        IsActiveTermsAcceptance(acceptedTerm) &&
        acceptedTerm!.ConsentVersion >= ResolveMinimumRequiredVersion(options);

    internal static void ApplyEvidence(UserKinkAcceptedTerm term, TermsAcceptanceEvidence? evidence)
    {
        term.TermsLanguage = evidence?.Language;
        term.TermsContentSha256 = evidence?.ContentSha256;
        term.TermsPublishedAtUtc = evidence?.PublishedAtUtc;
        // O conteúdo comprimido só acompanha a evidência quando há idioma válido; linhas sem evidência ficam sem conteúdo.
        term.Content = evidence?.ContentCompressed is null
            ? null
            : new UserKinkAcceptedTermContent
            {
                AcceptedContentCompressed = evidence.ContentCompressed,
                AcceptedContentCompression = evidence.Compression
            };
    }

    internal static string? TruncateIp(string? remoteIp)
    {
        var trimmed = remoteIp?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return trimmed.Length > 64 ? trimmed[..64] : trimmed;
    }

    /// <summary>
    /// Mapeia o usuário e calcula <c>HasAcceptedCurrentTerms</c> com as opções. É o único caminho que preenche esse
    /// campo: o mapper o deixa falso (nunca presume uma versão).
    /// </summary>
    internal static UserKinkDto MapWithCurrentTerms(
        ISmartCoreHubMapper mapper,
        UserKink user,
        TermsOfUseOptions? options)
    {
        var dto = mapper.Map<UserKinkDto>(user);
        return dto with { HasAcceptedCurrentTerms = HasAcceptedRequiredTerms(user.AcceptedTerm, options) };
    }
}
