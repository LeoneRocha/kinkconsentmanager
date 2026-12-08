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

    /// <summary>Nick / nome de exibição (legado em texto; mantido intacto até a Onda 11).</summary>
    public string DisplayName { get; set; } = string.Empty;

    /// <summary>Nome de exibição cifrado no formato <c>KCM1</c> (Onda 4).</summary>
    public string? DisplayNameProtected { get; set; }

    /// <summary>Status de migração do <c>DisplayName</c>: 0 pendente, 1 migrado e verificado, 2 falhou.</summary>
    public short DisplayNameMigrationStatus { get; set; }

    /// <summary>Preferências tipadas persistidas como jsonb (legado até a Onda 11).</summary>
    public UserKinkProfileMetadata Metadata { get; set; } = new();

    /// <summary>Coluna nova (Onda 3) com <c>Metadata</c> cifrada em <c>KCM1</c> (<c>jsonb</c>).</summary>
    public string? MetadataProtected { get; set; }

    /// <summary>Formato do payload: 0 = legado, 1 = <c>KCM1</c> em <see cref="MetadataProtected"/>.</summary>
    public short PayloadFormat { get; set; }

    /// <summary>Versão da KEK usada em <see cref="MetadataProtected"/> / <see cref="DisplayNameProtected"/>.</summary>
    public short? KekVersion { get; set; }

    /// <summary>Status de migração de <c>Metadata</c>: 0 pendente, 1 migrado e verificado, 2 falhou.</summary>
    public short MigrationStatus { get; set; }

    /// <summary>Usuário dono.</summary>
    public virtual UserKink UserKink { get; set; } = null!;
}
