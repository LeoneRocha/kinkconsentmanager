using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity;
using KinkConsentManager.Core.Service.Security;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Service.Validation;
using SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSql;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Login por identidade externa sem e-mail: identidade vinculada ⇒ sessão; identidade nova ⇒ cria conta ativa
/// sem e-mail e sem senha com login gerado. Somente o identificador imutável do provedor é persistido.
/// </summary>
public sealed class ExternalAuthenticationService : IExternalAuthenticationService
{
    private readonly IExternalIdentityService _externalIdentityService;
    private readonly IUserKinkRepository _userKinkRepository;
    private readonly IUserKinkExternalLoginRepository _externalLoginRepository;
    private readonly IAuthIdentityCacheService? _authIdentityCache;
    private readonly IUserIdentityProtectionService _identityProtection;
    private readonly IUserSessionIssuer _sessionIssuer;
    private readonly IValidator<ExternalLoginRequestDto> _validator;
    private readonly LocalizedResponseBuilder _responses;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalAuthenticationService"/>.
    /// </summary>
    public ExternalAuthenticationService(ExternalAuthenticationDependencies dependencies, IAppLogger logger)
    {
        ArgumentNullException.ThrowIfNull(dependencies);

        _externalIdentityService = dependencies.ExternalIdentityService;
        _userKinkRepository = dependencies.UserKinkRepository;
        _externalLoginRepository = dependencies.ExternalLoginRepository;
        _authIdentityCache = dependencies.AuthIdentityCache;
        _identityProtection = dependencies.IdentityProtection;
        _sessionIssuer = dependencies.SessionIssuer;
        _validator = dependencies.ExternalLoginValidator;
        _responses = new LocalizedResponseBuilder(
            dependencies.ValidationMessages,
            dependencies.ErrorLocalizationService,
            ValidationMessageKeys.Failed);
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ExternalLoginResponseDto>> LoginAsync(
        ExternalIdentityProvider provider,
        ExternalLoginRequestDto request,
        string? remoteIp = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            if (provider == ExternalIdentityProvider.None || !Enum.IsDefined(provider))
            {
                return _responses.ExternalFailure<ExternalLoginResponseDto>(ExternalIdentityFailureMapping.NotSupported);
            }

            var validationResult = await _validator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await _responses.ValidationAsync<ExternalLoginResponseDto>(validationResult.Errors, 400, cancellationToken);
            }

            var validation = await _externalIdentityService.ValidateAsync(provider, request.IdToken, cancellationToken);
            if (!validation.Succeeded || validation.Principal is null)
            {
                return _responses.ExternalFailure<ExternalLoginResponseDto>(ExternalIdentityFailureMapping.Map(validation.FailureReason));
            }

            var principal = validation.Principal;
            return await CompleteSignInAsync(principal, remoteIp, cancellationToken);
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
            _logger.LogError(ex, "Error during external sign-in for {Provider}.", provider);
            return _responses.Fail<ExternalLoginResponseDto>(
                AuthenticationMessageKeys.ExternalOperationFailed,
                "Unable to complete the external sign-in operation.",
                500);
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<ExternalLoginResponseDto>> LoginWithValidatedPrincipalAsync(
        ExternalIdentityPrincipal principal,
        string? remoteIp = null,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(principal);

        try
        {
            if (principal.Provider == ExternalIdentityProvider.None || !Enum.IsDefined(principal.Provider))
            {
                return _responses.ExternalFailure<ExternalLoginResponseDto>(ExternalIdentityFailureMapping.NotSupported);
            }

            if (string.IsNullOrWhiteSpace(principal.Subject) || principal.Subject.Length > 255)
            {
                return _responses.ExternalFailure<ExternalLoginResponseDto>(
                    ExternalIdentityFailureMapping.Map(ExternalIdentityFailureReason.InvalidToken));
            }

            return await CompleteSignInAsync(principal, remoteIp, cancellationToken);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error during external sign-in for {Provider}.", principal.Provider);
            return _responses.Fail<ExternalLoginResponseDto>(
                AuthenticationMessageKeys.ExternalOperationFailed,
                "Unable to complete the external sign-in operation.",
                500);
        }
    }

    private async Task<ServiceResponse<ExternalLoginResponseDto>> CompleteSignInAsync(
        ExternalIdentityPrincipal principal,
        string? remoteIp,
        CancellationToken cancellationToken)
    {
        var utcNow = DateTime.UtcNow;

        var subjectHashes = _identityProtection.ComputeExternalSubjectHashes(principal.Provider, principal.Subject);
        if (_authIdentityCache is { IsEnabled: true } identityCache)
        {
            return await SignInWithIdentityCacheAsync(identityCache, principal, subjectHashes, remoteIp, utcNow, cancellationToken);
        }

        var existingLink = await _externalLoginRepository.GetByProviderSubjectHashesAsync(
            principal.Provider,
            subjectHashes,
            cancellationToken);

        if (existingLink is not null)
        {
            return await SignInLinkedAccountAsync(
                existingLink.UserKinkId, principal.Provider, remoteIp, utcNow, principal.Subject, cancellationToken);
        }

        return await CreateAccountAndSignInAsync(principal, remoteIp, utcNow, cancellationToken);
    }

    /// <summary>
    /// Com o perfil ligado: o banco identifica o vínculo; o cache só completa a resposta quando nada precisa ser gravado.
    /// </summary>
    private async Task<ServiceResponse<ExternalLoginResponseDto>> SignInWithIdentityCacheAsync(
        IAuthIdentityCacheService identityCache,
        ExternalIdentityPrincipal principal,
        IReadOnlyCollection<string> subjectHashes,
        string? remoteIp,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        var identity = await _userKinkRepository.GetIdentityByExternalSubjectHashesAsync(
            principal.Provider,
            subjectHashes,
            cancellationToken);
        if (identity is null)
        {
            return await CreateAccountAndSignInAsync(principal, remoteIp, utcNow, cancellationToken);
        }

        if (identity.IsActive && AuthIdentityCacheHelper.IsLastLoginRecent(identity, utcNow))
        {
            var entry = await identityCache.TryGetAsync(identity.Id, cancellationToken);
            if (entry is not null)
            {
                return await SignInFromCacheAsync(identity, entry, principal.Provider, remoteIp, cancellationToken);
            }
        }

        return await SignInLinkedAccountAsync(
            identity.Id, principal.Provider, remoteIp, utcNow, principal.Subject, cancellationToken);
    }

    private async Task<ServiceResponse<ExternalLoginResponseDto>> SignInFromCacheAsync(
        UserKink identity,
        AuthIdentityCacheEntry entry,
        ExternalIdentityProvider provider,
        string? remoteIp,
        CancellationToken cancellationToken)
    {
        // A entidade completada pelo cache serve só para a sessão: nunca vai para UpdateAsync.
        AuthIdentityCacheHelper.Apply(identity, entry);
        _identityProtection.HydrateLogin(identity);

        var session = await _sessionIssuer.IssueAsync(identity, remoteIp, cancellationToken);
        _logger.LogInfo("External sign-in succeeded (cache hit) for UserKinkId {UserKinkId} via {Provider}.", identity.Id, provider);

        return _responses.Ok(
            ToResponse(session, isNewAccount: false),
            AuthenticationMessageKeys.ExternalLoginSucceeded,
            "Signed in successfully.");
    }

    private async Task<ServiceResponse<ExternalLoginResponseDto>> SignInLinkedAccountAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        string? remoteIp,
        DateTime utcNow,
        string? subjectForHashBackfill,
        CancellationToken cancellationToken)
    {
        var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(userKinkId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            _logger.LogWarning("External sign-in blocked for UserKinkId {UserKinkId}: account inactive.", userKinkId);
            return _responses.Fail<ExternalLoginResponseDto>(
                AuthenticationMessageKeys.UserInactive,
                "User account is inactive.",
                403);
        }

        _identityProtection.HydrateLogin(user);
        user.LastLoginAt = utcNow;
        user.UpdateTimestamp();
        var link = user.ExternalLogins.FirstOrDefault(l => l.Provider == provider);
        if (link is null)
        {
            _logger.LogWarning("External sign-in aborted for UserKinkId {UserKinkId}: {Provider} link was concurrently removed.", userKinkId, provider);
            return _responses.ExternalFailure<ExternalLoginResponseDto>(
                ExternalIdentityFailureMapping.Map(ExternalIdentityFailureReason.InvalidToken));
        }

        link.LastUsedAtUtc = utcNow;
        link.UpdateTimestamp();
        if (subjectForHashBackfill is not null)
        {
            _identityProtection.ApplyExternalSubjectHash(link, subjectForHashBackfill);
        }

        await _userKinkRepository.UpdateAsync(user, cancellationToken);
        if (_authIdentityCache is { IsEnabled: true })
        {
            await _authIdentityCache.SetAsync(user, cancellationToken);
        }

        var session = await _sessionIssuer.IssueAsync(user, remoteIp, cancellationToken);
        _logger.LogInfo("External sign-in succeeded for UserKinkId {UserKinkId} via {Provider}.", user.Id, provider);

        return _responses.Ok(
            ToResponse(session, isNewAccount: false),
            AuthenticationMessageKeys.ExternalLoginSucceeded,
            "Signed in successfully.");
    }

    private async Task<ServiceResponse<ExternalLoginResponseDto>> CreateAccountAndSignInAsync(
        ExternalIdentityPrincipal principal,
        string? remoteIp,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < GeneratedLoginFactory.MaxAttempts; attempt++)
        {
            var login = await GenerateUniqueLoginAsync(cancellationToken);
            if (login is null)
            {
                _logger.LogError("Unable to generate a unique login for a new {Provider} account.", principal.Provider);
                return LoginGenerationFailed();
            }

            var user = new UserKink
            {
                IsActive = true,
                AccountKind = AccountKind.General,
                PlanTier = PlanTier.Free,
                EmailHash = null,
                PasswordHash = null,
                LastLoginAt = utcNow
            };
            user.SetLogin(login);
            _identityProtection.ApplyLoginProtection(user);
            var newLink = new UserKinkExternalLogin
            {
                Provider = principal.Provider,
                LinkedAtUtc = utcNow,
                LastUsedAtUtc = utcNow
            };
            _identityProtection.ApplyExternalSubjectHash(newLink, principal.Subject);
            user.ExternalLogins.Add(newLink);

            try
            {
                // Usuário e vínculo no mesmo SaveChanges (atômico).
                var persisted = await _userKinkRepository.AddAsync(user, cancellationToken);
                var session = await _sessionIssuer.IssueAsync(persisted, remoteIp, cancellationToken);
                _logger.LogInfo("External account created with UserKinkId {UserKinkId} via {Provider}.", persisted.Id, principal.Provider);

                return _responses.Ok(
                    ToResponse(session, isNewAccount: true),
                    AuthenticationMessageKeys.ExternalAccountCreated,
                    "Account created and signed in successfully. You can change your login in your profile.");
            }
            catch (DbUpdateException ex) when (PostgresUniqueViolationHelper.IsUniqueViolation(ex, out var constraintName))
            {
                _logger.LogWarning(
                    "Unique constraint race during external account creation for {Provider} ({Constraint}).",
                    principal.Provider,
                    constraintName ?? "unknown");

                // Corrida de primeiro login simultâneo para o mesmo (Provider, Subject): entra na conta recém-criada.
                var concurrentHashes = _identityProtection.ComputeExternalSubjectHashes(principal.Provider, principal.Subject);
                var concurrentLink = await _externalLoginRepository.GetByProviderSubjectHashesAsync(
                    principal.Provider,
                    concurrentHashes,
                    cancellationToken);
                if (concurrentLink is not null)
                {
                    return await SignInLinkedAccountAsync(
                        concurrentLink.UserKinkId, principal.Provider, remoteIp, utcNow, principal.Subject, cancellationToken);
                }

                // Caso contrário houve colisão no login gerado; tenta outro login até o limite de tentativas.
            }
        }

        _logger.LogError("Exhausted login generation retries due to concurrent collisions for {Provider}.", principal.Provider);
        return LoginGenerationFailed();
    }

    private async Task<string?> GenerateUniqueLoginAsync(CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < GeneratedLoginFactory.MaxAttempts; attempt++)
        {
            var candidate = GeneratedLoginFactory.Create();
            var blindIndexes = _identityProtection.ComputeLoginBlindIndexes(candidate);
            if (!await _userKinkRepository.LoginBlindIndexExistsAsync(blindIndexes, cancellationToken))
            {
                return candidate;
            }
        }

        return null;
    }

    private ServiceResponse<ExternalLoginResponseDto> LoginGenerationFailed() =>
        _responses.Fail<ExternalLoginResponseDto>(
            AuthenticationMessageKeys.ExternalLoginGenerationFailed,
            "Unable to create your account right now. Please try again.",
            500);

    private static ExternalLoginResponseDto ToResponse(LoginResponseDto session, bool isNewAccount) =>
        new(
            session.AccessToken,
            session.RefreshToken,
            session.ExpiresAtUtc,
            session.RefreshTokenExpiresAtUtc,
            session.User,
            isNewAccount,
            session.TokenType);
}
