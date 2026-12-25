using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Options;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
using KinkConsentManager.Core.Service.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Application.Transactions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Service.Validation;
using SmartCoreHub.Core.SDK.Infrastructure.Data.PostgreSql;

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
    private readonly IOptionsMonitor<ExternalLinkingOptions> _linkingOptions;
    private readonly IAccountService _accountService;
    private readonly TermsOfUseOptions _termsOptions;
    private readonly IUserKinkChecklistShareRepository? _checklistShareRepository;
    private readonly ISharedChecklistCacheService? _sharedChecklistCache;
    private readonly IAuthIdentityCacheService? _authIdentityCache;

    private const string DeleteConfirmationLiteral = "DELETE";

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ExternalLoginAccountService"/>.
    /// </summary>
    public ExternalLoginAccountService(
        ExternalAuthenticationDependencies dependencies,
        ISmartCoreHubMapper mapper,
        IAppLogger logger,
        IOptionsMonitor<ExternalLinkingOptions> linkingOptions,
        IAccountService accountService,
        IOptions<TermsOfUseOptions>? termsOptions = null)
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
        _responses = new LocalizedResponseBuilder(
            dependencies.ValidationMessages,
            dependencies.ErrorLocalizationService,
            ValidationMessageKeys.Failed);
        _mapper = mapper ?? throw new ArgumentNullException(nameof(mapper));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _linkingOptions = linkingOptions ?? throw new ArgumentNullException(nameof(linkingOptions));
        _accountService = accountService ?? throw new ArgumentNullException(nameof(accountService));
        _termsOptions = termsOptions?.Value ?? new TermsOfUseOptions();
        _checklistShareRepository = dependencies.ChecklistShareRepository;
        _sharedChecklistCache = dependencies.SharedChecklistCache;
        _authIdentityCache = dependencies.AuthIdentityCache;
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

            if (!_linkingOptions.CurrentValue.MultipleProvidersEnabled && user.ExternalLogins.Count > 0)
            {
                _logger.LogWarning(
                    "Multiple external providers are disabled; link of {Provider} refused for UserKinkId {UserKinkId}.",
                    principal.Provider,
                    user.Id);
                return MultipleLinksDisabled();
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
        if (_authIdentityCache is not null)
        {
            await _authIdentityCache.InvalidateUserAsync(
                user.LoginBlindIndex,
                [user.EmailHashPeppered, user.EmailHash],
                [(link.Provider, link.ProviderSubjectHash)],
                CancellationToken.None);
        }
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
        AccountDeletionConfirmationDto? accountDeletion = null,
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

            var deletionOutcome = await ResolveLastLoginDeletionAsync(
                user,
                remainingLinks: user.ExternalLogins.Count(l => l.Provider != provider),
                accountDeletion,
                cancellationToken);
            if (deletionOutcome is not null)
            {
                return deletionOutcome;
            }

            await RemoveLinksAndRevokeSessionsAsync(user, [link], currentRefreshToken, cancellationToken);
            if (_authIdentityCache is not null)
            {
                await _authIdentityCache.InvalidateUserAsync(
                    user.LoginBlindIndex,
                    [user.EmailHashPeppered, user.EmailHash],
                    [(link.Provider, link.ProviderSubjectHash)],
                    CancellationToken.None);
            }

            user.ExternalLogins.Remove(link);
            _logger.LogInfo("External identity {Provider} unlinked from UserKinkId {UserKinkId}.", provider, user.Id);

            return _responses.Ok(
                TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions),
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
    public async Task<ServiceResponse<UserKinkDto>> UnlinkAllAsync(
        long userKinkId,
        string? currentRefreshToken,
        AccountDeletionConfirmationDto? accountDeletion = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var user = await _userKinkRepository.GetByIdWithExternalLoginsAsync(userKinkId, cancellationToken);
            if (user is null || !user.IsActive)
            {
                return UserNotFound();
            }

            _identityProtection.HydrateLogin(user);
            if (user.ExternalLogins.Count == 0)
            {
                return _responses.Ok(
                    TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions),
                    AuthenticationMessageKeys.ExternalAllUnlinked,
                    "All linked accounts were unlinked successfully.");
            }

            var deletionOutcome = await ResolveLastLoginDeletionAsync(user, remainingLinks: 0, accountDeletion, cancellationToken);
            if (deletionOutcome is not null)
            {
                return deletionOutcome;
            }

            var providers = string.Join(",", user.ExternalLogins.Select(l => l.Provider));
            var unlinkedKeys = user.ExternalLogins
                .Select(l => (l.Provider, l.ProviderSubjectHash))
                .ToList();
            await RemoveLinksAndRevokeSessionsAsync(user, user.ExternalLogins.ToList(), currentRefreshToken, cancellationToken);
            if (_authIdentityCache is not null)
            {
                await _authIdentityCache.InvalidateUserAsync(
                    user.LoginBlindIndex,
                    [user.EmailHashPeppered, user.EmailHash],
                    unlinkedKeys,
                    CancellationToken.None);
            }

            // D-07: único ponto do código que limpa a coleção de vínculos (espelha o estado já persistido).
            user.ExternalLogins.Clear();
            _logger.LogInfo("All external identities ({Providers}) unlinked from UserKinkId {UserKinkId}.", providers, user.Id);

            return _responses.Ok(
                TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions),
                AuthenticationMessageKeys.ExternalAllUnlinked,
                "All linked accounts were unlinked successfully.");
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error unlinking all external identities from UserKinkId {UserKinkId}.", userKinkId);
            return OperationFailed();
        }
    }

    /// <summary>
    /// D-09: quando a ação deixaria a conta sem nenhuma forma de login (sem senha e zero vínculos), devolve 422 sem a
    /// confirmação, ou exclui a conta (reusando <see cref="IAccountService.DeleteAccountAsync"/>, que exige reautenticação
    /// com ID token recente). Devolve <c>null</c> quando a ação pode seguir como desvínculo comum.
    /// </summary>
    private async Task<ServiceResponse<UserKinkDto>?> ResolveLastLoginDeletionAsync(
        UserKink user,
        int remainingLinks,
        AccountDeletionConfirmationDto? accountDeletion,
        CancellationToken cancellationToken)
    {
        if (user.HasPassword || remainingLinks > 0)
        {
            return null;
        }

        if (accountDeletion is null)
        {
            return _responses.Fail<UserKinkDto>(
                AuthenticationMessageKeys.ExternalUnlinkWouldLockAccount,
                "Set a password or link another provider before unlinking, otherwise you would lose access to your account.",
                422);
        }

        var deleteRequest = new DeleteAccountRequestDto(
            null,
            DeleteConfirmationLiteral,
            accountDeletion.ExternalProvider,
            accountDeletion.ExternalIdToken);
        var deleted = await _accountService.DeleteAccountAsync(user.Id, deleteRequest, cancellationToken);
        if (!deleted.Success)
        {
            return _responses.Fail<UserKinkDto>(
                string.IsNullOrWhiteSpace(deleted.MessageKey) ? AuthenticationMessageKeys.ExternalOperationFailed : deleted.MessageKey,
                string.IsNullOrWhiteSpace(deleted.Message) ? "Unable to complete the external sign-in operation." : deleted.Message,
                deleted.StatusCode);
        }

        _logger.LogInfo("Account deleted by removal of the last sign-in method for UserKinkId {UserKinkId}.", user.Id);
        var dto = TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions) with { AccountDeleted = true, LinkedProviders = [] };
        return _responses.Ok(dto, AccountMessageKeys.Deleted, "Your account, profile, checklists, and links have been deleted. The record of your acceptance of the Terms is kept as proof.");
    }

    private async Task RemoveLinksAndRevokeSessionsAsync(
        UserKink user,
        IReadOnlyList<UserKinkExternalLogin> links,
        string? currentRefreshToken,
        CancellationToken cancellationToken)
    {
        var keepTokenHash = string.IsNullOrWhiteSpace(currentRefreshToken)
            ? null
            : _jwtTokenService.ComputeTokenHash(currentRefreshToken.Trim());

        await _transactionExecutor.ExecuteAsync(
            async ct =>
            {
                foreach (var link in links)
                {
                    await _externalLoginRepository.RemoveAsync(link, ct);
                }

                await _refreshTokenRepository.RevokeAllActiveExceptAsync(user.Id, keepTokenHash, DateTime.UtcNow, ct);
                return true;
            },
            cancellationToken: cancellationToken);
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

            // D-05: a troca de login mantém todos os vínculos externos da conta.
            var previousLoginBlindIndex = user.LoginBlindIndex;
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

            if (_authIdentityCache is not null)
            {
                await _authIdentityCache.InvalidateUserAsync(
                    previousLoginBlindIndex,
                    [user.EmailHashPeppered, user.EmailHash],
                    cancellationToken: CancellationToken.None);
                if (!string.Equals(previousLoginBlindIndex, user.LoginBlindIndex, StringComparison.Ordinal))
                {
                    await _authIdentityCache.InvalidateUserAsync(
                        user.LoginBlindIndex,
                        cancellationToken: CancellationToken.None);
                }
            }

            await InvalidateActiveShareAfterLoginChangeAsync(user.Id);
            _logger.LogInfo("Login changed for UserKinkId {UserKinkId}.", user.Id);

            return _responses.Ok(
                TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions),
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

    private async Task InvalidateActiveShareAfterLoginChangeAsync(long userKinkId)
    {
        if (_checklistShareRepository is null || _sharedChecklistCache is null)
        {
            return;
        }

        try
        {
            var activeShare = await _checklistShareRepository.GetActiveByUserKinkIdAsync(
                userKinkId,
                CancellationToken.None);
            if (activeShare is not null && activeShare.ShareToken != Guid.Empty)
            {
                await _sharedChecklistCache.InvalidateAsync(activeShare.ShareToken, CancellationToken.None);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(
                "Failed to invalidate active share cache after login change for UserKinkId {UserKinkId} ({ExceptionType}).",
                userKinkId,
                ex.GetType().Name);
        }
    }

    private ServiceResponse<UserKinkDto> Linked(UserKink user, string providerName) =>
        _responses.Ok(
            TermsConsentHelper.MapWithCurrentTerms(_mapper, user, _termsOptions),
            AuthenticationMessageKeys.ExternalLinked,
            "{0} account linked successfully.",
            providerName);

    private ServiceResponse<UserKinkDto> ProviderAlreadyLinked(string providerName) =>
        _responses.Fail<UserKinkDto>(
            AuthenticationMessageKeys.ExternalProviderAlreadyLinked,
            "Your account is already linked to another {0} identity.",
            409,
            providerName);

    private ServiceResponse<UserKinkDto> MultipleLinksDisabled() =>
        _responses.Fail<UserKinkDto>(
            AuthenticationMessageKeys.ExternalMultipleLinksDisabled,
            "Linking more than one sign-in provider is disabled in this environment.",
            403);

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
