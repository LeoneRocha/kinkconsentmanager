using KinkConsentManager.Core.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>Dados públicos resumidos do usuário autenticado (sem exposição de nome, e-mail, hash ou identificador externo por LGPD).</summary>
/// <param name="Id">Identificador numérico único do usuário.</param>
/// <param name="Login">Identificador único de login.</param>
/// <param name="IsActive">Indica se a conta está ativa.</param>
/// <param name="CreatedAt">Data de criação em UTC.</param>
/// <param name="LastLoginAt">Data do último login em UTC, quando houver.</param>
public sealed record UserKinkDto(
    long Id,
    string Login,
    bool IsActive,
    DateTime CreatedAt,
    DateTime? LastLoginAt
)
{
    /// <summary>Indica se a conta possui senha local.</summary>
    public bool HasPassword { get; init; }

    /// <summary>Indica se a conta possui e-mail cadastrado (recuperação por e-mail disponível).</summary>
    public bool HasEmail { get; init; }

    /// <summary>Provedores externos vinculados (somente o provedor; o identificador nunca é exposto).</summary>
    public IReadOnlyList<ExternalIdentityProvider> LinkedProviders { get; init; } = [];
}
