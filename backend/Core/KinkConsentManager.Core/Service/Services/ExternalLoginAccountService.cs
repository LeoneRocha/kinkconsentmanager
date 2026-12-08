using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Service.Security;
using Microsoft.EntityFrameworkCore;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Gestão, pela conta autenticada, das identidades externas vinculadas (vincular/desvincular) e do login.
/// </summary>
public sealed class ExternalLoginAccountService : IExternalLoginAccountService
{
    private readonly IExternalIdentityService _externalIdentityService;
    private readonly IUserKinkRepository _userKinkRepository;
    private readonly IUserKinkExternalLoginRepository _externalLoginRepository;
    private readonly IUserIdentityProtectionService _identityProtection;
    private readonly IUserKinkRefreshTokenRepository _refreshTokenRepository;
    private readonly IExecutionStrategyTransactionExecutor _transactionExecutor;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IValidator<LinkExternalLoginRequestDto> _linkValidator;
    private readonly IValidator<ChangeLoginRequestDto> _changeLoginValidator;
    private readonly ISmartCoreHubMapper _mapper;
    private readonly LocalizedResponseBuilder _responses;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalLoginAccountService"/>.
    /// </summary>
    public ExternalLoginAccountService(
        ExternalAuthenticationDependencies dependencies,
        ISmartCoreHubMapper mapper,
        IAppLogger logger)
    {
        ArgumentNullException.ThrowIfNull(dependencies);

        _externalIdentityService = dependencies.ExternalIdentityService;
        _userKinkRepository = dependencies.UserKinkRepository;
        _externalLoginRepository = dependencies.ExternalLoginRepository;
        _identityProtection = dependencies.IdentityProtection;
        _refreshTokenRepository = dependencies.RefreshTokenRepository;
        _transactionExecutor = dependencies.TransactionExecutor;
        _jwtTokenService = dependencies.JwtTokenService;
        _linkValidator = dependencies.LinkValidator;
        _changeLoginValidator = dependencies.ChangeLoginValidator;
        _responses = new LocalizedResponseBuilder(dependencies.ValidationMessages, dependencies.ErrorLocalizationService);
        _mapper = mapper ?? throw new ArgumentNullException(nameof(mapper));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkDto>> LinkAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        LinkExternalLoginRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var (user, error) = await ValidateLinkTargetAsync(userKinkId, provider, request, cancellationToken);
            if (error is not null || user is null)
            {
                return error ?? UserNotFound();
            }

            var validation = await _externalIdentityService.ValidateAsync(provider, request.IdToken, cancellationToken);
            if (!validation.Succeeded || validation.Principal is null)
            {
                return _responses.ExternalFailure<UserKinkDto>(ExternalIdentityFailureMapping.Map(validation.FailureReason));
            }

            var principal = validation.Principal;
            var providerName = principal.Provider.ToString();

            var subjectHashes = _identityProtection.ComputeExternalSubjectHashes(principal.Provider, principal.Subject);
            var existing = await _externalLoginRepository.GetByProviderSubjectHashesAsync(
                principal.Provider,
                subjectHashes,
                cancellationToken);

            if (existing is not null)
            {
                return existing.UserKinkId == user.Id
                    ? Linked(user, providerName)
                    : AlreadyLinkedToAnotherAccount(providerName);
            }

            if (user.ExternalLogins.Any(l => l.Provider == principal.Provider))
            {
                return ProviderAlreadyLinked(providerName);
            }

            return await PersistExternalLinkAsync(user, principal, providerName, cancellationToken);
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
            _logger.LogError(ex, "Error linking {Provider} to UserKinkId {UserKinkId}.", provider, userKinkId);
            return OperationFailed();
        }
    }

    private async Task<(UserKink? User, ServiceResponse<UserKinkDto>? Error)> ValidateLinkTargetAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        LinkExternalLoginRequestDto request,
        CancellationToken cancellationToken)
    {
        if (provider == ExternalIdentityProvider.None || !Enum.IsDefined(provider))
        {
            return (null, _responses.ExternalFailure<UserKinkDto>(ExternalIdentityFailureMapping.NotSupported));
        }

        var validationResult = await _linkValidator.ValidateAsync(request, cancellationToken);
        if (!validationResult.IsValid)
        {
            return (null, await _responses.ValidationAsync<UserKinkDto>(validationResult.Errors, 400, cancellationToken));
        }

        var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(userKinkId, cancellationToken);
        if (user is null || !user.IsActive)
        {
            return (null, UserNotFound());
        }

        _identityProtection.HydrateLogin(user);
        return (user, null);
    }

    private async Task<ServiceResponse<UserKinkDto>> PersistExternalLinkAsync(
        UserKink user,
        ExternalIdentityPrincipal principal,
        string providerName,
        CancellationToken cancellationToken)
    {
        var link = new UserKinkExternalLogin
        {
            UserKinkId = user.Id,
            Provider = principal.Provider,
            LinkedAtUtc = DateTime.UtcNow
        };
        _identityProtection.ApplyExternalSubjectHash(link, principal.Subject);

        try
        {
            await _externalLoginRepository.AddAsync(link, cancellationToken);
        }
        catch (DbUpdateException ex) when (PostgresUniqueViolationHelper.IsUniqueViolation(ex, out var constraintName))
        {
            _logger.LogWarning(
                "Concurrent external link for {Provider} on UserKinkId {UserKinkId} ({Constraint}).",
                principal.Provider,
                user.Id,
                constraintName ?? "unknown");

            return await ResolveConcurrentLinkAsync(user, principal, providerName, cancellationToken);
        }

        user.ExternalLogins.Add(link);
        _logger.LogInfo("External identity {Provider} linked to UserKinkId {UserKinkId}.", principal.Provider, user.Id);
        return Linked(user, providerName);
    }

    private async Task<ServiceResponse<UserKinkDto>> ResolveConcurrentLinkAsync(
        UserKink user,
        ExternalIdentityPrincipal principal,
        string providerName,
        CancellationToken cancellationToken)
    {
        var concurrentHashes = _identityProtection.ComputeExternalSubjectHashes(principal.Provider, principal.Subject);
        var concurrent = await _externalLoginRepository.GetByProviderSubjectHashesAsync(
            principal.Provider,
            concurrentHashes,
            cancellationToken);

        if (concurrent is null)
        {
            return ProviderAlreadyLinked(providerName);
        }

        if (concurrent.UserKinkId == user.Id)
        {
            user.ExternalLogins.Add(concurrent);
            return Linked(user, providerName);
        }

        return AlreadyLinkedToAnotherAccount(providerName);
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkDto>> UnlinkAsync(
        long userKinkId,
        ExternalIdentityProvider provider,
        string? currentRefreshToken,
        CancellationToken cancellationToken = default)
    {
        try
        {
            if (provider == ExternalIdentityProvider.None || !Enum.IsDefined(provider))
            {
                return _responses.ExternalFailure<UserKinkDto>(ExternalIdentityFailureMapping.NotSupported);
            }

            var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return UserNotFound();
            }

            _identityProtection.HydrateLogin(user);
            var providerName = provider.ToString();
            var link = user.ExternalLogins.FirstOrDefault(l => l.Provider == provider);
            if (link is null)
            {
                return _responses.Fail<UserKinkDto>(
                    AuthenticationMessageKeys.ExternalNotLinked,
                    "No {0} account is linked to your account.",
                    404,
                    providerName);
            }

            if (!user.HasPassword && user.ExternalLogins.All(l => l.Provider == provider))
            {
                return _responses.Fail<UserKinkDto>(
                    AuthenticationMessageKeys.ExternalUnlinkWouldLockAccount,
                    "Set a password or link another provider before unlinking, otherwise you would lose access to your account.",
                    422);
            }

            var keepTokenHash = string.IsNullOrWhiteSpace(currentRefreshToken)
                ? null
                : _jwtTokenService.ComputeTokenHash(currentRefreshToken.Trim());

            await _transactionExecutor.ExecuteAsync(
                async ct =>
                {
                    await _externalLoginRepository.RemoveAsync(link, ct);
                    await _refreshTokenRepository.RevokeAllActiveExceptAsync(user.Id, keepTokenHash, DateTime.UtcNow, ct);
                    return true;
                },
                cancellationToken: cancellationToken);

            user.ExternalLogins.Remove(link);
            _logger.LogInfo("External identity {Provider} unlinked from UserKinkId {UserKinkId}.", provider, user.Id);

            return _responses.Ok(
                _mapper.Map<UserKinkDto>(user),
                AuthenticationMessageKeys.ExternalUnlinked,
                "{0} account unlinked successfully.",
                providerName);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error unlinking {Provider} from UserKinkId {UserKinkId}.", provider, userKinkId);
            return OperationFailed();
        }
    }

    /// <inheritdoc />
    public async Task<ServiceResponse<UserKinkDto>> ChangeLoginAsync(
        long userKinkId,
        ChangeLoginRequestDto request,
        CancellationToken cancellationToken = default)
    {
        try
        {
            ArgumentNullException.ThrowIfNull(request);

            var validationResult = await _changeLoginValidator.ValidateAsync(request, cancellationToken);
            if (!validationResult.IsValid)
            {
                return await _responses.ValidationAsync<UserKinkDto>(validationResult.Errors, 422, cancellationToken);
            }

            var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return UserNotFound();
            }

            var newLogin = request.Login.Trim();
            var currentLogin = _identityProtection.ReadLogin(user);
            var isSameAccountLogin = string.Equals(
                newLogin.ToLowerInvariant(),
                currentLogin.Trim().ToLowerInvariant(),
                StringComparison.Ordinal);

            if (!isSameAccountLogin
                && await _userKinkRepository.LoginBlindIndexExistsAsync(
                    _identityProtection.ComputeLoginBlindIndexes(newLogin),
                    cancellationToken))
            {
                return LoginAlreadyExists();
            }

            var linkedProviders = _mapper.Map<UserKinkDto>(user).LinkedProviders;
            user.ExternalLogins.Clear();
            user.SetLogin(newLogin);
            _identityProtection.ApplyLoginProtection(user);
            user.UpdateTimestamp();

            try
            {
                await _userKinkRepository.UpdateAsync(user, cancellationToken);
            }
            catch (DbUpdateException ex) when (PostgresUniqueViolationHelper.IsUniqueViolation(ex, out var constraintName))
            {
                _logger.LogWarning(
                    "Concurrent login change collision for UserKinkId {UserKinkId} ({Constraint}).",
                    user.Id,
                    constraintName ?? "unknown");
                return LoginAlreadyExists();
            }

            _logger.LogInfo("Login changed for UserKinkId {UserKinkId}.", user.Id);

            return _responses.Ok(
                _mapper.Map<UserKinkDto>(user) with { LinkedProviders = linkedProviders },
                AccountMessageKeys.LoginChanged,
                "Login changed successfully.");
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
            _logger.LogError(ex, "Error changing login for UserKinkId {UserKinkId}.", userKinkId);
            return _responses.Fail<UserKinkDto>(AccountMessageKeys.LoginChangeFailed, "Unable to change your login.", 500);
        }
    }

    private ServiceResponse<UserKinkDto> Linked(UserKink user, string providerName) =>
        _responses.Ok(
            _mapper.Map<UserKinkDto>(user),
            AuthenticationMessageKeys.ExternalLinked,
            "{0} account linked successfully.",
            providerName);

    private ServiceResponse<UserKinkDto> ProviderAlreadyLinked(string providerName) =>
        _responses.Fail<UserKinkDto>(
            AuthenticationMessageKeys.ExternalProviderAlreadyLinked,
            "Your account is already linked to another {0} identity.",
            409,
            providerName);

    private ServiceResponse<UserKinkDto> AlreadyLinkedToAnotherAccount(string providerName) =>
        _responses.Fail<UserKinkDto>(
            AuthenticationMessageKeys.ExternalAlreadyLinkedToAnotherAccount,
            "This {0} identity is already linked to another account.",
            409,
            providerName);

    private ServiceResponse<UserKinkDto> LoginAlreadyExists() =>
        _responses.Fail<UserKinkDto>(AuthenticationMessageKeys.LoginAlreadyExists, "Login is already in use.", 409);

    private ServiceResponse<UserKinkDto> UserNotFound() =>
        _responses.Fail<UserKinkDto>(
            AccountMessageKeys.UserNotFound,
            "Authenticated account was not found or is inactive.",
            404);

    private ServiceResponse<UserKinkDto> OperationFailed() =>
        _responses.Fail<UserKinkDto>(
            AuthenticationMessageKeys.ExternalOperationFailed,
            "Unable to complete the external sign-in operation.",
            500);
}
