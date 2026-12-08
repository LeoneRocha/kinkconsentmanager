using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Entidade de usuário da plataforma KinkConsentManager (somente dados e estado de domínio).
/// </summary>
public class UserKink : LongEntityBase
{
    /// <summary>Identificador único de login (preserva grafia original de exibição).</summary>
    public string Login { get; set; } = string.Empty;

    /// <summary>Tipo de conta (General/Admin). Persistido; sem enforcement nesta fase.</summary>
    public AccountKind AccountKind { get; set; } = AccountKind.General;

    /// <summary>Plano comercial (Free/Paid). Persistido; sem enforcement nesta fase.</summary>
    public PlanTier PlanTier { get; set; } = PlanTier.Free;

    /// <summary>Login normalizado em minúsculas (legado; mantido intacto até a Onda 11).</summary>
    public string NormalizedLogin { get; set; } = string.Empty;

    /// <summary>Identificador estável gerado pela aplicação usado no AAD de <see cref="LoginProtected"/> e <c>DisplayNameProtected</c> (Onda 4).</summary>
    public Guid PayloadId { get; set; } = Guid.NewGuid();

    /// <summary>Apelido de login cifrado no formato <c>KCM1</c> (Onda 4, D-05).</summary>
    public string? LoginProtected { get; set; }

    /// <summary>Índice cego HMAC-SHA256 com pepper do login normalizado (Onda 4).</summary>
    public string? LoginBlindIndex { get; set; }

    /// <summary>Versão do pepper usada em <see cref="LoginBlindIndex"/>.</summary>
    public short? LoginBlindIndexVersion { get; set; }

    /// <summary>Formato da proteção da conta: 0 = legado, 1 = <c>KCM1</c>.</summary>
    public short ProtectionFormat { get; set; }

    /// <summary>Versão da KEK usada em <see cref="LoginProtected"/>.</summary>
    public short? KekVersion { get; set; }

    /// <summary>Status de migração do login: 0 pendente, 1 migrado e verificado, 2 falhou.</summary>
    public short LoginMigrationStatus { get; set; }

    /// <summary>
    /// Hash criptográfico SHA-256 do e-mail normalizado do usuário (LGPD — e-mail em texto plano nunca é persistido).
    /// <see langword="null"/> em contas criadas por identidade externa (sem e-mail).
    /// </summary>
    public string? EmailHash { get; set; }

    /// <summary>
    /// HMAC-SHA256 do e-mail normalizado com pepper versionado (Onda 1, decisão D-06). Preenchido no cadastro
    /// (dual-write) e de forma preguiçosa quando o usuário digita o e-mail; <see cref="EmailHash"/> legado permanece.
    /// </summary>
    public string? EmailHashPeppered { get; set; }

    /// <summary>Versão do pepper usada em <see cref="EmailHashPeppered"/>.</summary>
    public short? EmailHashPepperedVersion { get; set; }

    /// <summary>Status de migração do e-mail: 0 pendente, 1 migrado e verificado, 2 falhou.</summary>
    public short EmailHashMigrationStatus { get; set; }

    /// <summary>
    /// Hash criptográfico BCrypt da senha do usuário (com salt embutido).
    /// <see langword="null"/> em contas criadas por identidade externa sem senha definida.
    /// </summary>
    public string? PasswordHash { get; set; }

    /// <summary>Data e hora (UTC) do último login bem-sucedido.</summary>
    public DateTime? LastLoginAt { get; set; }

    /// <summary>Hash SHA-256 hexadecimal do token de ativação de conta (o token cru nunca é persistido).</summary>
    public string? ActivationTokenHash { get; set; }

    /// <summary>Data e hora (UTC) de expiração do token de ativação de conta.</summary>
    public DateTime? ActivationTokenExpiresAtUtc { get; set; }

    /// <summary>Hash BCrypt da senha temporária de recuperação (não substitui <see cref="PasswordHash"/> até o reset).</summary>
    public string? TemporaryPasswordHash { get; set; }

    /// <summary>Data e hora (UTC) de expiração da senha temporária de recuperação.</summary>
    public DateTime? TemporaryPasswordExpiresAtUtc { get; set; }

    /// <summary>Coleção de refresh tokens emitidos para as sessões do usuário.</summary>
    public virtual ICollection<UserKinkRefreshToken> RefreshTokens { get; set; } = new List<UserKinkRefreshToken>();

    /// <summary>Checklists sincronizados na nuvem (histórico; um marcado como current).</summary>
    public virtual ICollection<UserKinkCheclist> Checklists { get; set; } = new List<UserKinkCheclist>();

    /// <summary>Perfil opcional 0..1 (criado no primeiro save).</summary>
    public virtual UserKinkProfile? Profile { get; set; }

    /// <summary>Identidades externas vinculadas (no máximo uma por provedor).</summary>
    public virtual ICollection<UserKinkExternalLogin> ExternalLogins { get; set; } = new List<UserKinkExternalLogin>();

    /// <summary>Indica se a conta possui senha local definida.</summary>
    public bool HasPassword => !string.IsNullOrEmpty(PasswordHash);

    /// <summary>Indica se a conta possui e-mail (hash) cadastrado; sem e-mail não há ativação nem recuperação por e-mail.</summary>
    public bool HasEmail => !string.IsNullOrEmpty(EmailHash);

    /// <summary>Indica se a conta possui ao menos um meio de acesso (senha ou identidade externa carregada).</summary>
    public bool HasAnySignInMethod => HasPassword || ExternalLogins.Count > 0;

    /// <summary>Define o login de exibição e mantém <see cref="NormalizedLogin"/> sincronizado.</summary>
    /// <param name="login">Login informado pelo usuário.</param>
    public void SetLogin(string login)
    {
        Login = (login ?? string.Empty).Trim();
        NormalizedLogin = Login.ToLowerInvariant();
    }

    /// <summary>Calcula e armazena apenas o hash irreversível do Value Object <see cref="Email"/> (LGPD).</summary>
    /// <param name="email">Value Object de e-mail validado e normalizado.</param>
    public void SetEmail(Email email)
    {
        EmailHash = EmailHashHelper.ComputeHash(email);
    }

    /// <summary>Valida, normaliza e armazena apenas o hash irreversível do e-mail informado (LGPD).</summary>
    /// <param name="rawEmail">Endereço de e-mail em texto plano.</param>
    public void SetEmail(string rawEmail)
    {
        EmailHash = EmailHashHelper.ComputeHash(rawEmail);
    }
}
