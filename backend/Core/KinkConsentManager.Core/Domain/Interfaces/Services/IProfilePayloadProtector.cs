using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Protege em repouso os payloads de perfil (<c>MetadataProtected</c>, <c>ProfileSnapshotProtected</c>)
/// e textos curtos cifrados (<c>DisplayNameProtected</c>, <c>LoginProtected</c>) no formato <c>KCM1</c>.
/// </summary>
public interface IProfilePayloadProtector
{
    /// <summary>Cifra os metadados do perfil no formato <c>KCM1</c> (string JSON escalar para coluna <c>jsonb</c>).</summary>
    string ProtectMetadata(UserKinkProfileMetadata metadata, long userKinkId, out short kekVersion);

    /// <summary>Decifra <c>MetadataProtected</c> para <see cref="UserKinkProfileMetadata"/>.</summary>
    UserKinkProfileMetadata UnprotectMetadata(string storedProtected, long userKinkId);

    /// <summary>Cifra o snapshot de perfil do link no formato <c>KCM1</c>.</summary>
    string ProtectSnapshot(SharedProfileSnapshot snapshot, Guid payloadId, long userKinkId, out short kekVersion);

    /// <summary>Decifra <c>ProfileSnapshotProtected</c> para <see cref="SharedProfileSnapshot"/>.</summary>
    SharedProfileSnapshot? UnprotectSnapshot(string storedProtected, Guid payloadId, long userKinkId);

    /// <summary>Cifra um texto curto (<c>Login</c> ou <c>DisplayName</c>) no formato <c>KCM1</c>.</summary>
    string ProtectText(string plainText, EnvelopeAadContext context, out short kekVersion);

    /// <summary>Decifra um texto curto (<c>LoginProtected</c> ou <c>DisplayNameProtected</c>).</summary>
    string UnprotectText(string storedProtected, EnvelopeAadContext context);
}
