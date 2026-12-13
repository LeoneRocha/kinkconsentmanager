using System.IdentityModel.Tokens.Jwt;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Emite uma sessão (access token JWT + refresh token persistido como hash) para um usuário já autenticado.
/// </summary>
public interface IUserSessionIssuer
{
    /// <summary>Emite a sessão (JWT + refresh token); o chamador deve atualizar <see cref="UserKink.LastLoginAt"/> quando aplicável.</summary>
    /// <param name="user">Usuário autenticado e ativo.</param>
    /// <param name="remoteIp">IP de origem (opcional).</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<LoginResponseDto> IssueAsync(UserKink user, string? remoteIp, CancellationToken cancellationToken = default);
}

/// <summary>
/// Implementação padrão de <see cref="IUserSessionIssuer"/> (mesmas regras de expiração do login por senha).
/// </summary>
public sealed class UserSessionIssuer : IUserSessionIssuer
{
    private const int DefaultAccessTokenMinutes = 60;
    private const int DefaultRefreshTokenDays = 7;
    private static readonly JwtSecurityTokenHandler TokenHandler = new();

    private readonly IJwtTokenService _jwtTokenService;
    private readonly ITokenConfigurationDto _tokenConfig;
    private readonly IUserKinkRefreshTokenRepository _refreshTokenRepository;
    private readonly ISmartCoreHubMapper _mapper;
    private readonly IRefreshTokenCleanupScheduler? _cleanupScheduler;
    private readonly IUserIdentityProtectionService? _identityProtection;
    private readonly TermsOfUseOptions _termsOptions;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserSessionIssuer"/>.
    /// </summary>
    public UserSessionIssuer(
        IJwtTokenService jwtTokenService,
        ITokenConfigurationDto tokenConfig,
        IUserKinkRefreshTokenRepository refreshTokenRepository,
        ISmartCoreHubMapper mapper,
        IRefreshTokenCleanupScheduler? cleanupScheduler = null,
        IUserIdentityProtectionService? identityProtection = null,
        IOptions<TermsOfUseOptions>? termsOptions = null)
    {
        _jwtTokenService = jwtTokenService ?? throw new ArgumentNullException(nameof(jwtTokenService));
        _tokenConfig = tokenConfig ?? throw new ArgumentNullException(nameof(tokenConfig));
        _refreshTokenRepository = refreshTokenRepository ?? throw new ArgumentNullException(nameof(refreshTokenRepository));
        _mapper = mapper ?? throw new ArgumentNullException(nameof(mapper));
        _cleanupScheduler = cleanupScheduler;
        _identityProtection = identityProtection;
        _termsOptions = termsOptions?.Value ?? new TermsOfUseOptions();
    }

    /// <inheritdoc />
    public async Task<LoginResponseDto> IssueAsync(
        UserKink user,
        string? remoteIp,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(user);

        var utcNow = DateTime.UtcNow;
        var (rawRefreshToken, refreshTokenHash) = _jwtTokenService.GenerateSecureRefreshToken();
        var refreshDays = _tokenConfig.DaysToExpiry > 0 ? _tokenConfig.DaysToExpiry : DefaultRefreshTokenDays;
        var refreshExpiresAtUtc = utcNow.AddDays(refreshDays);

        await _refreshTokenRepository.AddAsync(
            new UserKinkRefreshToken
            {
                UserKinkId = user.Id,
                TokenHash = refreshTokenHash,
                ExpiresAtUtc = refreshExpiresAtUtc,
                CreatedByIp = remoteIp
            },
            cancellationToken);

        _cleanupScheduler?.ScheduleTrimUserActiveTokens(user.Id);
        _cleanupScheduler?.TrySchedule();

        _identityProtection?.HydrateLogin(user);

        var accessToken = _jwtTokenService.GenerateAccessToken(user);

        return new LoginResponseDto(
            AccessToken: accessToken,
            RefreshToken: rawRefreshToken,
            ExpiresAtUtc: ResolveAccessTokenExpiryUtc(accessToken, utcNow),
            RefreshTokenExpiresAtUtc: refreshExpiresAtUtc,
            User: TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions));
    }

    private DateTime ResolveAccessTokenExpiryUtc(string accessToken, DateTime utcNow)
    {
        if (!string.IsNullOrWhiteSpace(accessToken) && TokenHandler.CanReadToken(accessToken))
        {
            var validTo = TokenHandler.ReadJwtToken(accessToken).ValidTo;
            if (validTo != DateTime.MinValue)
            {
                return DateTime.SpecifyKind(validTo, DateTimeKind.Utc);
            }
        }

        var minutes = _tokenConfig.Minutes > 0 ? _tokenConfig.Minutes : DefaultAccessTokenMinutes;
        return utcNow.AddMinutes(minutes);
    }
}
