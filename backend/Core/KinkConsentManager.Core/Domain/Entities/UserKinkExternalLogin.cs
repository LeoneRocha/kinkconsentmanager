using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Vínculo entre um usuário e uma identidade externa (OIDC). Armazena somente o identificador imutável
/// do provedor; e-mail, nome, foto e tokens do provedor nunca são persistidos.
/// </summary>
public class UserKinkExternalLogin : LongEntityBase
{
    /// <summary>Identificador do usuário proprietário do vínculo.</summary>
    public long UserKinkId { get; set; }

    /// <summary>Provedor de identidade externa.</summary>
    public ExternalIdentityProvider Provider { get; set; }

    /// <summary>Identificador imutável do usuário no provedor (claim <c>sub</c>).</summary>
    public string ProviderSubject { get; set; } = string.Empty;

    /// <summary>Data e hora (UTC) da criação do vínculo.</summary>
    public DateTime LinkedAtUtc { get; set; }

    /// <summary>Data e hora (UTC) do último login por este vínculo.</summary>
    public DateTime? LastUsedAtUtc { get; set; }

    /// <summary>Usuário proprietário do vínculo.</summary>
    public virtual UserKink UserKink { get; set; } = null!;

    /// <inheritdoc />
    /// <remarks>Não expõe o <see cref="ProviderSubject"/> para evitar vazamento acidental em logs.</remarks>
    public override string ToString() => $"UserKinkExternalLogin {{ Id = {Id}, Provider = {Provider} }}";
}
