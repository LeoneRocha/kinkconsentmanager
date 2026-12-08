using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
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

    /// <summary>HMAC-SHA256 (pepper versionado) hexadecimal de <c>{provider}|{sub}</c> (Onda 1).</summary>
    public string ProviderSubjectHash { get; set; } = string.Empty;

    /// <summary>Versão do pepper usada em <see cref="ProviderSubjectHash"/>.</summary>
    public short ProviderSubjectHashVersion { get; set; } = 1;

    /// <summary>Data e hora (UTC) da criação do vínculo.</summary>
    public DateTime LinkedAtUtc { get; set; }

    /// <summary>Data e hora (UTC) do último login por este vínculo.</summary>
    public DateTime? LastUsedAtUtc { get; set; }

    /// <summary>Usuário proprietário do vínculo.</summary>
    public virtual UserKink UserKink { get; set; } = null!;

    /// <inheritdoc />
    public override string ToString() => $"UserKinkExternalLogin {{ Id = {Id}, Provider = {Provider} }}";
}
