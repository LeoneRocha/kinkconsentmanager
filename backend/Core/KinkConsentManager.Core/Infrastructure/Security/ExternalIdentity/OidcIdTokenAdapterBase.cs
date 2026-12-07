using KinkConsentManager.Core.Domain.Security.ExternalIdentity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace KinkConsentManager.Core.Infrastructure.Security.ExternalIdentity;

/// <summary>
/// Template Method para provedores OIDC: valida assinatura (JWKS), emissor, audiência e tempo de vida do ID token
/// e extrai somente o identificador imutável. Subclasses informam o provedor e podem acrescentar regras específicas.
/// </summary>
/// <remarks>Zero-PII: nem o token nem claims de perfil são registrados em log ou retornados.</remarks>
[Obsolete(ExternalIdentitySdkMigration.InfrastructureMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public abstract class OidcIdTokenAdapterBase : IExternalIdentityProviderAdapter
{
    /// <summary>Tamanho máximo do identificador externo persistido.</summary>
    public const int MaxSubjectLength = 255;

    private static readonly string[] DefaultValidAlgorithms = [SecurityAlgorithms.RsaSha256];

    private readonly IOptionsMonitor<ExternalIdentityOptions> _options;
    private readonly IOidcConfigurationManagerProvider _configurationManagerProvider;
    private readonly JsonWebTokenHandler _tokenHandler = new() { MapInboundClaims = false };

    /// <summary>
    /// Inicializa o adapter base.
    /// </summary>
    /// <param name="options">Opções de identidade externa.</param>
    /// <param name="configurationManagerProvider">Fonte de metadados OIDC/JWKS por provedor.</param>
    /// <param name="logger">Logger do adapter concreto.</param>
    protected OidcIdTokenAdapterBase(
        IOptionsMonitor<ExternalIdentityOptions> options,
        IOidcConfigurationManagerProvider configurationManagerProvider,
        ILogger logger)
    {
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _configurationManagerProvider = configurationManagerProvider
            ?? throw new ArgumentNullException(nameof(configurationManagerProvider));
        Logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public abstract ExternalIdentityProvider Provider { get; }

    /// <summary>Logger do adapter (nunca registrar token, subject ou claims de perfil).</summary>
    protected ILogger Logger { get; }

    /// <summary>Algoritmos de assinatura aceitos. Padrão: <c>RS256</c>.</summary>
    protected virtual IEnumerable<string> ValidAlgorithms => DefaultValidAlgorithms;

    /// <inheritdoc />
    public async Task<ExternalIdentityValidationResult> ValidateIdTokenAsync(
        string idToken,
        CancellationToken cancellationToken = default)
    {
        var providerOptions = _options.CurrentValue.Get(Provider);
        if (providerOptions is null || !providerOptions.IsUsable)
        {
            return ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.ProviderDisabled);
        }

        if (string.IsNullOrWhiteSpace(idToken) || idToken.Length > providerOptions.MaxTokenLength)
        {
            return ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.InvalidToken);
        }

        var configurationManager = _configurationManagerProvider.GetConfigurationManager(Provider, providerOptions);

        var validation = await ValidateWithConfigurationAsync(configurationManager, idToken, providerOptions, cancellationToken);
        if (validation is { IsValid: false, Exception: SecurityTokenSignatureKeyNotFoundException })
        {
            // Rotação de chaves: força um único refresh do JWKS e tenta novamente.
            configurationManager.RequestRefresh();
            validation = await ValidateWithConfigurationAsync(configurationManager, idToken, providerOptions, cancellationToken);
        }

        if (validation is null)
        {
            return ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.ProviderUnavailable);
        }

        if (!validation.IsValid || validation.SecurityToken is not JsonWebToken token)
        {
            Logger.LogInformation(
                "External ID token rejected for {Provider}: {ErrorType}",
                Provider,
                validation.Exception?.GetType().Name ?? "Unknown");
            return ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.InvalidToken);
        }

        var subject = validation.ClaimsIdentity is null ? null : ExtractSubject(validation.ClaimsIdentity, providerOptions);
        if (string.IsNullOrWhiteSpace(subject) || subject.Length > MaxSubjectLength)
        {
            Logger.LogInformation("External ID token rejected for {Provider}: missing or invalid subject claim", Provider);
            return ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.InvalidToken);
        }

        if (!ValidateProviderSpecific(token, providerOptions))
        {
            Logger.LogInformation("External ID token rejected for {Provider}: provider-specific rule", Provider);
            return ExternalIdentityValidationResult.Failure(ExternalIdentityFailureReason.InvalidToken);
        }

        var issuedAt = token.IssuedAt != DateTime.MinValue ? token.IssuedAt : token.ValidFrom;
        return ExternalIdentityValidationResult.Success(
            new ExternalIdentityPrincipal(Provider, subject, new DateTimeOffset(DateTime.SpecifyKind(issuedAt, DateTimeKind.Utc))));
    }

    /// <summary>
    /// Ponto de extensão para regras específicas do provedor (executado após a validação criptográfica).
    /// </summary>
    /// <param name="token">Token já validado.</param>
    /// <param name="options">Opções do provedor.</param>
    /// <returns><see langword="true"/> para aceitar o token.</returns>
    protected virtual bool ValidateProviderSpecific(JsonWebToken token, OidcProviderOptions options) => true;

    /// <summary>
    /// Ponto de extensão que extrai o identificador imutável persistido. Padrão: claim <see cref="OidcProviderOptions.SubjectClaimType"/>.
    /// </summary>
    /// <param name="identity">Claims do token já validado.</param>
    /// <param name="options">Opções do provedor.</param>
    /// <returns>Identificador (até <see cref="MaxSubjectLength"/> caracteres) ou <see langword="null"/> para rejeitar o token.</returns>
    protected virtual string? ExtractSubject(System.Security.Claims.ClaimsIdentity identity, OidcProviderOptions options)
    {
        ArgumentNullException.ThrowIfNull(identity);
        ArgumentNullException.ThrowIfNull(options);
        return identity.FindFirst(options.SubjectClaimType)?.Value;
    }

    /// <summary>Monta os parâmetros de validação a partir das opções e dos metadados OIDC.</summary>
    /// <param name="options">Opções do provedor.</param>
    /// <param name="configuration">Metadados OIDC (emissor e chaves de assinatura).</param>
    protected virtual TokenValidationParameters BuildValidationParameters(
        OidcProviderOptions options,
        OpenIdConnectConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(options);
        ArgumentNullException.ThrowIfNull(configuration);

        var issuers = options.ValidIssuers.Where(i => !string.IsNullOrWhiteSpace(i)).ToArray();
        if (issuers.Length == 0 && !string.IsNullOrWhiteSpace(configuration.Issuer))
        {
            issuers = [configuration.Issuer];
        }

        return new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuers = issuers,
            ValidateAudience = true,
            ValidAudiences = options.ClientIds.Where(id => !string.IsNullOrWhiteSpace(id)).ToArray(),
            ValidateLifetime = true,
            RequireExpirationTime = true,
            RequireSignedTokens = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKeys = configuration.SigningKeys,
            ValidAlgorithms = ValidAlgorithms,
            ClockSkew = options.ClockSkew
        };
    }

    private async Task<TokenValidationResult?> ValidateWithConfigurationAsync(
        Microsoft.IdentityModel.Protocols.IConfigurationManager<OpenIdConnectConfiguration> configurationManager,
        string idToken,
        OidcProviderOptions providerOptions,
        CancellationToken cancellationToken)
    {
        OpenIdConnectConfiguration configuration;
        try
        {
            configuration = await configurationManager.GetConfigurationAsync(cancellationToken);
        }
        catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception ex)
        {
            Logger.LogWarning(ex, "OIDC metadata unavailable for {Provider}", Provider);
            return null;
        }

        return await _tokenHandler.ValidateTokenAsync(idToken, BuildValidationParameters(providerOptions, configuration));
    }
}
