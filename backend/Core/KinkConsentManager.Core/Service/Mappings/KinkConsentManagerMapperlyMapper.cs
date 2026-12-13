using System.Diagnostics.CodeAnalysis;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Security;
using Riok.Mapperly.Abstractions;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Service.Mappings;

/// <summary>
/// Mapeador gerado em tempo de compilação via <c>Riok.Mapperly</c> (licença Apache-2.0, zero reflection).
/// Encapsulado por <see cref="MapperlySmartCoreHubMapperAdapter"/> para manter desacoplamento total
/// e compatibilidade direta com <c>SmartCoreHub.Core.SDK</c>.
/// </summary>
[Mapper(RequiredMappingStrategy = RequiredMappingStrategy.Target)]
public sealed partial class KinkConsentManagerMapperlyMapper
{
    /// <summary>Mapeia <see cref="UserKink"/> para <see cref="UserKinkDto"/>.</summary>
    /// <param name="source">Entidade de usuário.</param>
    /// <returns>DTO público do usuário (somente provedores vinculados e status dos termos; nunca o identificador externo).</returns>
    [MapProperty(nameof(UserKink.ExternalLogins), nameof(UserKinkDto.LinkedProviders), Use = nameof(MapLinkedProviders))]
    [MapProperty(nameof(UserKink.AcceptedTerm), nameof(UserKinkDto.HasAcceptedCurrentTerms), Use = nameof(MapHasAcceptedCurrentTerms))]
    [MapProperty(nameof(UserKink.AcceptedTerm), nameof(UserKinkDto.AcceptedTermsVersion), Use = nameof(MapAcceptedTermsVersion))]
    [MapProperty(nameof(UserKink.AcceptedTerm), nameof(UserKinkDto.TermsAcceptedAtUtc), Use = nameof(MapTermsAcceptedAtUtc))]
    public partial UserKinkDto MapToUserKinkDto(UserKink source);

    [SuppressMessage(
        "Performance",
        "CA1859:Use concrete types when possible for improved performance",
        Justification = "Riok.Mapperly (RMG073) exige que o tipo de retorno do método referenciado em Use= corresponda exatamente ao tipo da propriedade de destino (IReadOnlyList<ExternalIdentityProvider>).")]
    private static IReadOnlyList<ExternalIdentityProvider> MapLinkedProviders(ICollection<UserKinkExternalLogin>? externalLogins)
    {
        if (externalLogins is null || externalLogins.Count == 0)
        {
            return [];
        }

        return externalLogins
            .Select(login => login.Provider)
            .Where(provider => provider != ExternalIdentityProvider.None)
            .Distinct()
            .Order()
            .ToArray();
    }

    private static bool MapHasAcceptedCurrentTerms(UserKinkAcceptedTerm? acceptedTerm)
    {
        return IsActiveTermsAcceptance(acceptedTerm) &&
               acceptedTerm!.ConsentVersion == TermsConsentVersion.V1_0_0;
    }

    private static string? MapAcceptedTermsVersion(UserKinkAcceptedTerm? acceptedTerm) =>
        IsActiveTermsAcceptance(acceptedTerm) ? TermsConsentHelper.ToVersionString(acceptedTerm!.ConsentVersion) : null;

    private static DateTime? MapTermsAcceptedAtUtc(UserKinkAcceptedTerm? acceptedTerm) =>
        IsActiveTermsAcceptance(acceptedTerm) ? acceptedTerm!.AcceptedAtUtc : null;

    private static bool IsActiveTermsAcceptance(UserKinkAcceptedTerm? acceptedTerm) =>
        acceptedTerm is not null &&
        acceptedTerm.IsActive &&
        acceptedTerm.Accepted &&
        acceptedTerm.ConsentType == TermsConsentType.TermsOfUse &&
        acceptedTerm.ConsentVersion != TermsConsentVersion.None;

    /// <summary>Mapeia <see cref="UserKinkCheclist"/> para <see cref="UserKinkChecklistDto"/>.</summary>
    /// <param name="source">Entidade de checklist persistido.</param>
    /// <returns>DTO completo do checklist com status de completude calculado.</returns>
    [MapProperty(nameof(UserKinkCheclist.Status), nameof(UserKinkChecklistDto.IsComplete), Use = nameof(MapIsComplete))]
    [MapProperty(nameof(UserKinkCheclist.AnswersJsonProtected), nameof(UserKinkChecklistDto.AnswersJson))]
    [MapperIgnoreTarget(nameof(UserKinkChecklistDto.ShareLabel))]
    [MapperIgnoreTarget(nameof(UserKinkChecklistDto.ShareExpiresAtUtc))]
    [MapperIgnoreTarget(nameof(UserKinkChecklistDto.CanEditShareMetadata))]
    [MapperIgnoreTarget(nameof(UserKinkChecklistDto.ShareIncludeProfile))]
    [MapperIgnoreTarget(nameof(UserKinkChecklistDto.ShareStatus))]
    [MapperIgnoreTarget(nameof(UserKinkChecklistDto.ShareExpiredAtUtc))]
    [MapperIgnoreTarget(nameof(UserKinkChecklistDto.ServerUtcNow))]
    public partial UserKinkChecklistDto MapToUserKinkChecklistDto(UserKinkCheclist source);

    private static bool MapIsComplete(ChecklistCompletionStatus status) =>
        status == ChecklistCompletionStatus.Completed;
}
