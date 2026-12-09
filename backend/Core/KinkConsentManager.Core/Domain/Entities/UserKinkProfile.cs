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

    /// <summary>Cópia visual sem criptografia do nome de exibição apenas para inspeção manual no banco (nunca usada em respostas da API ou regra de negócio).</summary>
    public string? DisplayNameUnProtected { get; set; }

    /// <summary>Nome de exibição cifrado no formato <c>KCM1</c> (Onda 4).</summary>
    public string? DisplayNameProtected { get; set; }

    /// <summary>Preferências tipadas cifradas em <c>KCM1</c> (<c>jsonb</c>).</summary>
    public string MetadataProtected { get; set; } = string.Empty;

    /// <summary>Formato do payload: 1 = <c>KCM1</c> em <see cref="MetadataProtected"/>.</summary>
    public short PayloadFormat { get; set; } = 1;

    /// <summary>Versão da KEK usada em <see cref="MetadataProtected"/> / <see cref="DisplayNameProtected"/>.</summary>
    public short? KekVersion { get; set; }

    /// <summary>Usuário dono.</summary>
    public virtual UserKink UserKink { get; set; } = null!;
}
