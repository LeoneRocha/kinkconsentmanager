using KinkConsentManager.Core.Domain.Models;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Perfil opcional 1:1 do usuário (preferências kink). Só existe após o primeiro save.
/// </summary>
public class UserKinkProfile : LongEntityBase
{
    /// <summary>Conta dona do perfil.</summary>
    public long UserKinkId { get; set; }

    /// <summary>Nick / nome de exibição (independente do Login).</summary>
    public string DisplayName { get; set; } = string.Empty;

    /// <summary>Preferências tipadas persistidas como jsonb.</summary>
    public UserKinkProfileMetadata Metadata { get; set; } = new();

    /// <summary>Usuário dono.</summary>
    public virtual UserKink UserKink { get; set; } = null!;
}
