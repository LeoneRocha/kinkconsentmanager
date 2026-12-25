using System.IdentityModel.Tokens.Jwt;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Service.Security;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.DTOs.Entities;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.ValueObjects;
using SmartCoreHub.Core.SDK.Infrastructure.Helpers.Security;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Serviço de autenticação responsável por cadastro, login dual (login ou e-mail),
/// rotação de refresh token com Reuse Detection, logout e consulta do usuário autenticado.
/// </summary>
public sealed partial class AuthenticationService : IAuthenticationService
{
    private const int DefaultAccessTokenMinutes = 60;
    private const int DefaultRefreshTokenDays = 7;
    private static readonly Lazy<string> DummyPasswordHash = new(
        () => PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(Guid.NewGuid().ToString("N")),
        LazyThreadSafetyMode.ExecutionAndPublication);

    private readonly IUserKinkRepository _userKinkRepository;
    private readonly IUserKinkRefreshTokenRepository _refreshTokenRepository;
    private readonly IAuthIdentityCacheService? _authIdentityCache;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly ITokenConfigurationDto _tokenConfig;
    private readonly IRefreshTokenCleanupScheduler _refreshTokenCleanupScheduler;
    private readonly IUserIdentityProtectionService _identityProtection;
    private readonly ISmartCoreHubMapper _mapper;
    private readonly IAppLogger _logger;
    private readonly IExecutionStrategyTransactionExecutor _transactionExecutor;
    private readonly IValidator<RegisterUserKinkRequestDto> _registerValidator;
    private readonly IValidator<LoginDto> _loginValidator;
    private readonly IValidator<RefreshTokenDto> _refreshTokenValidator;
    private readonly IValidator<PasswordVerificationInput> _passwordVerificationValidator;
    private readonly IValidationMessageService _validationMessages;
    private readonly IErrorGetLocalizationService _errorLocalizationService;
    private readonly AuthenticationAccountDependencies _account;
    private readonly AuthenticationAccountValidationDependencies _accountValidation;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AuthenticationService"/>.
    /// </summary>
    /// <param name="persistence">Dependências de persistência e transação.</param>
    /// <param name="security">Dependências de JWT e configuração de tokens.</param>
    /// <param name="validation">Dependências de validação e localização.</param>
    /// <param name="account">Dependências de ativação de conta, recuperação de senha e e-mail.</param>
    /// <param name="accountValidation">Validadores dos fluxos de ativação e recuperação de senha.</param>
    /// <param name="mapper">Mapeador de objetos do SDK.</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public AuthenticationService(
        AuthenticationPersistenceDependencies persistence,
        AuthenticationSecurityDependencies security,
        AuthenticationValidationDependencies validation,
        AuthenticationAccountDependencies account,
        AuthenticationAccountValidationDependencies accountValidation,
        ISmartCoreHubMapper mapper,
        IAppLogger logger)
    {
        ArgumentNullException.ThrowIfNull(persistence);
        ArgumentNullException.ThrowIfNull(security);
        ArgumentNullException.ThrowIfNull(validation);

        _account = account ?? throw new ArgumentNullException(nameof(account));
        _accountValidation = accountValidation ?? throw new ArgumentNullException(nameof(accountValidation));

        _userKinkRepository = persistence.UserKinkRepository;
        _refreshTokenRepository = persistence.RefreshTokenRepository;
        _authIdentityCache = persistence.AuthIdentityCache;
        _transactionExecutor = persistence.TransactionExecutor;
        _jwtTokenService = security.JwtTokenService;
        _tokenConfig = security.TokenConfig;
        _refreshTokenCleanupScheduler = security.RefreshTokenCleanupScheduler;
        _identityProtection = security.IdentityProtection;
        _registerValidator = validation.RegisterValidator;
        _loginValidator = validation.LoginValidator;
        _refreshTokenValidator = validation.RefreshTokenValidator;
        _passwordVerificationValidator = validation.PasswordVerificationValidator;
        _validationMessages = validation.ValidationMessages;
        _errorLocalizationService = validation.ErrorLocalizationService;
        _mapper = mapper ?? throw new ArgumentNullException(nameof(mapper));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkDto>> RegisterAsync(
        RegisterUserKinkRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _registerValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                if (AreAllFailuresUniquenessConflicts(validationResult.Errors))
                {
                    return await BuildConflictResponseAsync<UserKinkDto>(validationResult.Errors, cancellationToken);
                }

                return await BuildValidationErrorResponseAsync<UserKinkDto>(validationResult.Errors, cancellationToken);
            }

            var plainEmail = request.Email.Trim();
            var email = new Email(plainEmail);

            var pendingConflict = await TryHandlePendingActivationConflictAsync(request, email, cancellationToken);
            if (pendingConflict is not null)
            {
                return pendingConflict;
            }

            var passwordHash = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt).HashPassword(request.Password);
            var user = new UserKink
            {
                PasswordHash = passwordHash,
                IsActive = false,
                AccountKind = Domain.Enums.AccountKind.General,
                PlanTier = Domain.Enums.PlanTier.Free
            };
            user.SetLogin(request.Login);
            _identityProtection.ApplyLoginProtection(user);
            user.SetEmail(email);
            // Onda 1: dual-write do hash com pepper (EmailHash legado permanece).
            _identityProtection.ApplyEmailPepper(user, email);
            var rawActivationToken = ApplyNewActivationToken(user);

            // Onda 9 (LGPD): grava aceite explícito dos Termos de Uso no cadastro por e-mail,
            // registrando login em texto claro, IP e data/hora UTC.
            if (_account.TermsOptions.Enabled && request.AcceptTerms)
            {
                var utcNow = DateTime.UtcNow;
                var acceptedVersion = TermsConsentHelper.ResolveVersion(request.TermsVersion, _account.TermsOptions);
                // Versão ausente: o cliente não declarou qual texto exibiu, então idioma, hash e data ficam nulos.
                var evidence = _account.TermsDocuments is null || string.IsNullOrWhiteSpace(request.TermsVersion)
                    ? null
                    : await _account.TermsDocuments.ResolveEvidenceAsync(
                        acceptedVersion, request.TermsLanguage, cancellationToken);
                user.AcceptedTerm = new UserKinkAcceptedTerm
                {
                    ConsentType = TermsConsentType.TermsOfUse,
                    ConsentVersion = acceptedVersion,
                    Accepted = true,
                    AcceptedAtUtc = utcNow,
                    AcceptedIp = TermsConsentHelper.TruncateIp(remoteIp),
                    Source = TermsAcceptanceSourceType.EmailRegistration,
                    LoginSnapshot = user.Login
                };
                TermsConsentHelper.ApplyEvidence(user.AcceptedTerm, evidence);
            }

            var persisted = await _userKinkRepository.AddAsync(user, cancellationToken);
            _identityProtection.HydrateLogin(persisted);
            var dto = TermsConsentHelper.MapWithCurrentTerms(_mapper, persisted, _account.TermsOptions);

            _logger.LogInfo("UserKink registered with ID {UserKinkId} and is pending activation.", persisted.Id);

            // Falha no despacho não remove o usuário: o fluxo de reenvio cobre a recuperação.
            await DispatchActivationEmailAsync(plainEmail, persisted.Login, rawActivationToken, cancellationToken);

            return ServiceResponse<UserKinkDto>.Ok(
                dto,
                _validationMessages.GetMessage(
                    AuthenticationMessageKeys.UserRegisteredPendingActivation,
                    "Account created. Check your e-mail to activate it."),
                AuthenticationMessageKeys.UserRegisteredPendingActivation,
                201);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error registering UserKink.");
            return BuildUnexpectedErrorResponse<UserKinkDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<LoginResponseDto>> LoginAsync(
        LoginDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _loginValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<LoginResponseDto>(validationResult.Errors, cancellationToken);
            }

            var identityCache = ResolveEnabledIdentityCache();
            var user = await AuthenticateUserForLoginAsync(
                request.LoginOrEmail,
                request.Password,
                identityOnly: identityCache is not null,
                cancellationToken);
            if (user is null)
            {
                _logger.LogWarning("Authentication failed due to invalid credentials.");
                return BuildInvalidCredentialsResponse();
            }

            if (!user.IsActive)
            {
                // Só diferencia "pendente de ativação" depois de a senha ter sido validada (anti-enumeração).
                await ResendActivationOnPendingLoginAsync(user, request.LoginOrEmail, cancellationToken);
                _logger.LogWarning("Login blocked for UserKinkId {UserKinkId}: account is pending activation.", user.Id);
                return BuildLocalizedFailResponse<LoginResponseDto>(
                    AuthenticationMessageKeys.AccountPendingActivation,
                    "This account has not been activated yet. Check your e-mail or request a new activation link.",
                    403);
            }

            var utcNow = DateTime.UtcNow;
            var validatedEmail = ResolveValidatedEmail(request.LoginOrEmail);
            var sessionUser = identityCache is null
                ? await UpdateLastLoginAsync(user, validatedEmail, utcNow, cancellationToken)
                : await LoadSessionUserWithCacheAsync(identityCache, user, validatedEmail, utcNow, cancellationToken);
            if (sessionUser is null)
            {
                return BuildInvalidCredentialsResponse();
            }

            user = sessionUser;

            var (rawRefreshToken, refreshTokenHash) = _jwtTokenService.GenerateSecureRefreshToken();
            var refreshExpiresAtUtc = CalculateRefreshTokenExpiryUtc(utcNow);

            var refreshTokenEntity = new UserKinkRefreshToken
            {
                UserKinkId = user.Id,
                TokenHash = refreshTokenHash,
                ExpiresAtUtc = refreshExpiresAtUtc,
                CreatedByIp = remoteIp
            };
            await _refreshTokenRepository.AddAsync(refreshTokenEntity, cancellationToken);

            _refreshTokenCleanupScheduler.ScheduleTrimUserActiveTokens(user.Id);
            _refreshTokenCleanupScheduler.TrySchedule();

            var accessToken = _jwtTokenService.GenerateAccessToken(user);
            var loginResponse = BuildLoginResponseDto(user, accessToken, rawRefreshToken, refreshExpiresAtUtc, utcNow);

            _logger.LogInfo("UserKink authenticated successfully with ID {UserKinkId}.", user.Id);

            return ServiceResponse<LoginResponseDto>.Ok(
                loginResponse,
                _validationMessages.GetMessage(AuthenticationMessageKeys.LoginSuccessful, "Login successful."),
                AuthenticationMessageKeys.LoginSuccessful);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error authenticating UserKink login.");
            return BuildUnexpectedErrorResponse<LoginResponseDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<LoginResponseDto>> RefreshTokenAsync(
        RefreshTokenDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _refreshTokenValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await BuildValidationErrorResponseAsync<LoginResponseDto>(validationResult.Errors, cancellationToken);
            }

            var utcNow = DateTime.UtcNow;
            var tokenHash = _jwtTokenService.ComputeTokenHash(request.Token.Trim());
            var existingToken = await _refreshTokenRepository.GetByTokenHashAsync(tokenHash, cancellationToken);

            if (existingToken is null)
            {
                return BuildUnauthorizedResponse<LoginResponseDto>(
                    AuthenticationMessageKeys.InvalidRefreshToken,
                    "Refresh token is invalid or expired.");
            }

            if (existingToken.RevokedAtUtc is not null)
            {
                _logger.LogWarning(
                    "Refresh token reuse detected for UserKinkId {UserKinkId}. Revoking all active sessions.",
                    existingToken.UserKinkId);

                await _refreshTokenRepository.RevokeAllActiveByUserKinkIdAsync(
                    existingToken.UserKinkId,
                    utcNow,
                    cancellationToken);

                return BuildUnauthorizedResponse<LoginResponseDto>(
                    AuthenticationMessageKeys.RefreshTokenReused,
                    "Refresh token reuse detected. All active sessions have been revoked.");
            }

            if (!existingToken.IsActive || existingToken.ExpiresAtUtc <= utcNow)
            {
                return BuildUnauthorizedResponse<LoginResponseDto>(
                    AuthenticationMessageKeys.InvalidRefreshToken,
                    "Refresh token is invalid or expired.");
            }

            var user = existingToken.UserKink ?? await _userKinkRepository.GetByIdWithExternalLoginsAsync(existingToken.UserKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return BuildUnauthorizedResponse<LoginResponseDto>(
                    AuthenticationMessageKeys.UserInactive,
                    "User account is inactive.");
            }

            _identityProtection.HydrateLogin(user);

            var (newRawRefreshToken, newRefreshTokenHash) = _jwtTokenService.GenerateSecureRefreshToken();
            var refreshExpiresAtUtc = CalculateRefreshTokenExpiryUtc(utcNow);

            // Instância criada fora da operação: uma retentativa transitória reaproveita a mesma entidade rastreada.
            var rotatedToken = new UserKinkRefreshToken
            {
                UserKinkId = user.Id,
                TokenHash = newRefreshTokenHash,
                ExpiresAtUtc = refreshExpiresAtUtc,
                CreatedByIp = remoteIp
            };

            await _transactionExecutor.ExecuteAsync(
                async ct =>
                {
                    existingToken.RevokedAtUtc = utcNow;
                    existingToken.ReplacedByTokenHash = newRefreshTokenHash;
                    existingToken.Deactivate();
                    await _refreshTokenRepository.UpdateAsync(existingToken, ct);
                    await _refreshTokenRepository.AddAsync(rotatedToken, ct);
                    return true;
                },
                cancellationToken: cancellationToken);

            var accessToken = _jwtTokenService.GenerateAccessToken(user);
            var loginResponse = BuildLoginResponseDto(user, accessToken, newRawRefreshToken, refreshExpiresAtUtc, utcNow);

            _logger.LogInfo("Refresh token rotated successfully for UserKinkId {UserKinkId}.", user.Id);

            // Fire-and-forget: não aguarda o purge e não impacta a latência/resultado do refresh.
            _refreshTokenCleanupScheduler.TrySchedule();

            return ServiceResponse<LoginResponseDto>.Ok(
                loginResponse,
                _validationMessages.GetMessage(AuthenticationMessageKeys.TokenRefreshed, "Token refreshed successfully."),
                AuthenticationMessageKeys.TokenRefreshed);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error refreshing authentication token.");
            return BuildUnexpectedErrorResponse<LoginResponseDto>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<bool>> LogoutAsync(
        long userKinkId,
        LogoutRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var utcNow = DateTime.UtcNow;

            if (request.RevokeAllSessions)
            {
                await _refreshTokenRepository.RevokeAllActiveByUserKinkIdAsync(userKinkId, utcNow, cancellationToken);
            }
            else if (!string.IsNullOrWhiteSpace(request.RefreshToken))
            {
                var tokenHash = _jwtTokenService.ComputeTokenHash(request.RefreshToken.Trim());
                var token = await _refreshTokenRepository.GetByTokenHashAsync(tokenHash, cancellationToken);

                if (token is not null && token.UserKinkId == userKinkId && token.RevokedAtUtc is null)
                {
                    token.RevokedAtUtc = utcNow;
                    token.Deactivate();
                    await _refreshTokenRepository.UpdateAsync(token, cancellationToken);
                }
            }

            _logger.LogInfo("Logout processed for UserKinkId {UserKinkId}.", userKinkId);
            _refreshTokenCleanupScheduler.TrySchedule();

            return ServiceResponse<bool>.Ok(
                true,
                _validationMessages.GetMessage(AuthenticationMessageKeys.LogoutSuccessful, "Logout successful."),
                AuthenticationMessageKeys.LogoutSuccessful);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (ArgumentNullException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error processing logout for UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<bool>();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkDto>> GetCurrentUserAsync(
        long userKinkId,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return BuildUnauthorizedResponse<UserKinkDto>(
                    AuthenticationMessageKeys.UserInactive,
                    "User account is inactive.");
            }

            _identityProtection.HydrateLogin(user);
            var dto = TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _account.TermsOptions);

            return ServiceResponse<UserKinkDto>.Ok(
                dto,
                _validationMessages.GetMessage(
                    AuthenticationMessageKeys.CurrentUserRetrieved,
                    "Authenticated user retrieved successfully."),
                AuthenticationMessageKeys.CurrentUserRetrieved);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error retrieving current UserKinkId {UserKinkId}.", userKinkId);
            return BuildUnexpectedErrorResponse<UserKinkDto>();
        }
    }

    private Email? ResolveValidatedEmail(string loginOrEmail)
    {
        var trimmed = loginOrEmail.Trim();
        return trimmed.Contains('@') && _identityProtection.TryParseEmail(trimmed, out var email)
            ? email
            : null;
    }

    private ServiceResponse<LoginResponseDto> BuildInvalidCredentialsResponse() =>
        BuildUnauthorizedResponse<LoginResponseDto>(
            AuthenticationMessageKeys.InvalidCredentials,
            "Invalid login credentials.");

    private IAuthIdentityCacheService? ResolveEnabledIdentityCache() =>
        _authIdentityCache is { IsEnabled: true } ? _authIdentityCache : null;

    private async Task<UserKink> UpdateLastLoginAsync(
        UserKink user,
        Email? validatedEmail,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        user.LastLoginAt = utcNow;
        if (validatedEmail is not null)
        {
            _identityProtection.ApplyEmailPepper(user, validatedEmail);
        }

        user.UpdateTimestamp();
        await _userKinkRepository.UpdateAsync(user, cancellationToken);
        return user;
    }

    /// <summary>
    /// Com o perfil ligado: usa o cache quando nada precisa ser gravado; senão relê a conta completa.
    /// Retorna <c>null</c> se a conta deixou de existir ou ficou inativa entre as leituras.
    /// </summary>
    private async Task<UserKink?> LoadSessionUserWithCacheAsync(
        IAuthIdentityCacheService identityCache,
        UserKink identity,
        Email? validatedEmail,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        // A entidade completada pelo cache serve só para a sessão: nunca vai para UpdateAsync.
        if (await TryApplyCachedIdentityAsync(identityCache, identity, validatedEmail, utcNow, cancellationToken))
        {
            return identity;
        }

        var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(identity.Id, cancellationToken);
        // A senha foi validada contra a primeira leitura: se o hash mudou desde então, a credencial não vale mais.
        if (user is null
            || !user.IsActive
            || !string.Equals(user.PasswordHash, identity.PasswordHash, StringComparison.Ordinal))
        {
            return null;
        }

        _identityProtection.HydrateLogin(user);
        var isPepperOutdated = IsEmailPepperOutdated(user, validatedEmail);
        if (isPepperOutdated || !AuthIdentityCacheHelper.IsLastLoginRecent(user, utcNow))
        {
            await UpdateLastLoginAsync(user, validatedEmail, utcNow, cancellationToken);
        }

        await identityCache.SetAsync(user, cancellationToken);
        return user;
    }

    private async Task<bool> TryApplyCachedIdentityAsync(
        IAuthIdentityCacheService identityCache,
        UserKink identity,
        Email? validatedEmail,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        if (!AuthIdentityCacheHelper.IsLastLoginRecent(identity, utcNow)
            || IsEmailPepperOutdated(identity, validatedEmail))
        {
            return false;
        }

        var entry = await identityCache.TryGetAsync(identity.Id, cancellationToken);
        if (entry is null)
        {
            return false;
        }

        AuthIdentityCacheHelper.Apply(identity, entry);
        return true;
    }

    // ApplyEmailPepper altera só a instância em memória e informa se o hash gravado estava desatualizado.
    private bool IsEmailPepperOutdated(UserKink user, Email? validatedEmail) =>
        validatedEmail is not null && _identityProtection.ApplyEmailPepper(user, validatedEmail);

    private async Task<UserKink?> AuthenticateUserForLoginAsync(
        string loginOrEmail,
        string password,
        bool identityOnly,
        CancellationToken cancellationToken)
    {
        // Retorna usuários ativos e pendentes de ativação; o chamador decide o desfecho após validar a senha.
        var user = await FindUserForLoginAsync(loginOrEmail, identityOnly, cancellationToken);
        if (user is null)
        {
            // Verificação dummy mantém tempo de resposta constante para evitar enumeração por latência.
            VerifyPassword(password, DummyPasswordHash.Value);
            return null;
        }

        if (!user.HasPassword)
        {
            // Contas criadas por identidade externa não têm senha: verificação dummy mantém tempo de resposta constante.
            VerifyPassword(password, DummyPasswordHash.Value);
            return null;
        }

        return VerifyPassword(password, user.PasswordHash!) ? user : null;
    }

    private async Task<UserKink?> FindUserForLoginAsync(
        string loginOrEmail,
        bool identityOnly,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(loginOrEmail))
        {
            return null;
        }

        var trimmed = loginOrEmail.Trim();

        // Como Login nunca aceita '@', a presença de '@' identifica e-mail deterministicamente.
        if (!trimmed.Contains('@'))
        {
            return identityOnly
                ? await FindIdentityByLoginAsync(trimmed, cancellationToken)
                : await FindUserByLoginAsync(trimmed, cancellationToken);
        }

        if (!_identityProtection.TryParseEmail(trimmed, out var email))
        {
            return null;
        }

        return identityOnly
            ? await FindIdentityByEmailAsync(email!, cancellationToken)
            : await FindUserByEmailAsync(email!, cancellationToken);
    }

    private async Task<UserKink?> FindIdentityByLoginAsync(string login, CancellationToken cancellationToken)
    {
        var blindIndexes = _identityProtection.ComputeLoginBlindIndexes(login);
        if (blindIndexes.Count == 0)
        {
            return null;
        }

        var user = await _userKinkRepository.GetIdentityByLoginBlindIndexesAsync(blindIndexes, cancellationToken);
        return _identityProtection.HydrateLogin(user);
    }

    private async Task<UserKink?> FindIdentityByEmailAsync(Email email, CancellationToken cancellationToken)
    {
        var pepperedHashes = _identityProtection.ComputePepperedEmailHashes(email);
        var legacyHash = _identityProtection.ComputeLegacyEmailHash(email);
        var user = await _userKinkRepository.GetIdentityByEmailHashesAsync(pepperedHashes, legacyHash, cancellationToken);

        return _identityProtection.HydrateLogin(user);
    }

    private async Task<UserKink?> FindUserByLoginAsync(string login, CancellationToken cancellationToken)
    {
        var blindIndexes = _identityProtection.ComputeLoginBlindIndexes(login);
        if (blindIndexes.Count == 0)
        {
            return null;
        }

        var user = await _userKinkRepository.GetByLoginBlindIndexesAsync(blindIndexes, cancellationToken);
        return _identityProtection.HydrateLogin(user);
    }

    private async Task<UserKink?> FindUserByEmailAsync(Email email, CancellationToken cancellationToken)
    {
        var pepperedHashes = _identityProtection.ComputePepperedEmailHashes(email);
        var legacyHash = _identityProtection.ComputeLegacyEmailHash(email);
        var user = await _userKinkRepository.GetByEmailHashesAsync(pepperedHashes, legacyHash, cancellationToken);

        return _identityProtection.HydrateLogin(user);
    }

    private bool VerifyPassword(string password, string hash)
    {
        var verificationInput = new PasswordVerificationInput
        {
            Password = password,
            Hash = hash
        };

        var verificationValidation = _passwordVerificationValidator.Validate(verificationInput);
        if (!verificationValidation.IsValid)
        {
            return false;
        }

        try
        {
            var hasher = PasswordHasherFactory.GetHasher(PasswordAlgorithm.Bcrypt);
            return hasher.VerifyPassword(password, hash);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error verifying password hash.");
            return false;
        }
    }

    private DateTime CalculateRefreshTokenExpiryUtc(DateTime utcNow)
    {
        var days = _tokenConfig.DaysToExpiry > 0 ? _tokenConfig.DaysToExpiry : DefaultRefreshTokenDays;
        return utcNow.AddDays(days);
    }

    private DateTime ResolveAccessTokenExpiryUtc(string accessToken, DateTime utcNow)
    {
        if (!string.IsNullOrWhiteSpace(accessToken))
        {
            var handler = new JwtSecurityTokenHandler();
            if (handler.CanReadToken(accessToken))
            {
                var validTo = handler.ReadJwtToken(accessToken).ValidTo;
                if (validTo != DateTime.MinValue)
                {
                    return DateTime.SpecifyKind(validTo, DateTimeKind.Utc);
                }
            }
        }

        var minutes = _tokenConfig.Minutes > 0 ? _tokenConfig.Minutes : DefaultAccessTokenMinutes;
        return utcNow.AddMinutes(minutes);
    }

    private LoginResponseDto BuildLoginResponseDto(
        UserKink user,
        string accessToken,
        string rawRefreshToken,
        DateTime refreshExpiresAtUtc,
        DateTime utcNow)
    {
        var userDto = TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _account.TermsOptions);
        var accessExpiresAtUtc = ResolveAccessTokenExpiryUtc(accessToken, utcNow);

        return new LoginResponseDto(
            AccessToken: accessToken,
            RefreshToken: rawRefreshToken,
            ExpiresAtUtc: accessExpiresAtUtc,
            RefreshTokenExpiresAtUtc: refreshExpiresAtUtc,
            User: userDto);
    }

    private static bool AreAllFailuresUniquenessConflicts(
        List<FluentValidation.Results.ValidationFailure> failures)
    {
        return failures.Count > 0 && failures.TrueForAll(failure =>
            failure.ErrorCode == RegisterUserKinkRequestValidator.LoginAlreadyExistsErrorCode ||
            failure.ErrorCode == RegisterUserKinkRequestValidator.EmailAlreadyExistsErrorCode);
    }

    private async Task<ServiceResponse<T>> BuildConflictResponseAsync<T>(
        IReadOnlyCollection<FluentValidation.Results.ValidationFailure> failures,
        CancellationToken cancellationToken)
    {
        var errors = await FluentValidationErrorMappingHelper.MapAsync(
            failures,
            _errorLocalizationService,
            "Conflict",
            cancellationToken);

        var hasLoginConflict = failures.Any(f =>
            f.ErrorCode == RegisterUserKinkRequestValidator.LoginAlreadyExistsErrorCode);

        var primaryKey = hasLoginConflict
            ? AuthenticationMessageKeys.LoginAlreadyExists
            : AuthenticationMessageKeys.EmailAlreadyExists;

        var fallbackMessage = hasLoginConflict
            ? "Login is already in use."
            : "Email is already in use.";

        var localized = _validationMessages.GetMessage(primaryKey, fallbackMessage);
        var response = ServiceResponse<T>.Error(errors, localized, 409);
        response.MessageKey = primaryKey;
        return response;
    }

    private async Task<ServiceResponse<T>> BuildValidationErrorResponseAsync<T>(
        IEnumerable<FluentValidation.Results.ValidationFailure> failures,
        CancellationToken cancellationToken)
    {
        var errors = await FluentValidationErrorMappingHelper.MapAsync(
            failures,
            _errorLocalizationService,
            "Validation",
            cancellationToken);

        return ServiceResponse<T>.Error(
            errors,
            _validationMessages.GetMessage(ValidationMessageKeys.Failed, "Validation failed."),
            ValidationMessageKeys.Failed);
    }

    private ServiceResponse<T> BuildLocalizedFailResponse<T>(
        string messageKey,
        string fallbackMessage,
        int statusCode)
    {
        var localized = _validationMessages.GetMessage(messageKey, fallbackMessage);
        var response = ServiceResponse<T>.Fail(messageKey, statusCode);
        response.Message = localized;

        if (response.Errors.Count > 0)
        {
            response.Errors[0].Description = localized;
            response.Errors[0].DefaultMessage = localized;
        }

        return response;
    }

    private ServiceResponse<T> BuildUnauthorizedResponse<T>(string messageKey, string fallbackMessage)
    {
        var localized = _validationMessages.GetMessage(messageKey, fallbackMessage);
        var response = ServiceResponse<T>.UnauthorizedResponse(localized);
        response.MessageKey = messageKey;

        if (response.Errors.Count > 0)
        {
            response.Errors[0].MessageKey = messageKey;
        }

        return response;
    }

    private ServiceResponse<T> BuildUnexpectedErrorResponse<T>() =>
        BuildLocalizedFailResponse<T>(
            ValidationMessageKeys.Failed,
            "An unexpected error occurred while processing the request.",
            500);
}
