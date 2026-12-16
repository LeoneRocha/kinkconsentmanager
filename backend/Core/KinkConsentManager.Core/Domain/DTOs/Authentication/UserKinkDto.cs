using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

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

    /// <summary>Indica que a conta foi excluída pela remoção da última forma de login (D-09).</summary>
    public bool AccountDeleted { get; init; }

    /// <summary>Indica se o usuário já aceitou a versão vigente dos Termos de Uso.</summary>
    public bool HasAcceptedCurrentTerms { get; init; }

    /// <summary>Versão dos Termos de Uso aceita mais recentemente pelo usuário, quando houver.</summary>
    public string? AcceptedTermsVersion { get; init; }

    /// <summary>Data e hora (UTC) do aceite dos Termos de Uso mais recente, quando houver.</summary>
    public DateTime? TermsAcceptedAtUtc { get; init; }
}
