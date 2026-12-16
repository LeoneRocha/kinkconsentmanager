using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Options;
using Polly.Retry;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Models;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Resilience;
using SmartCoreHub.Core.SDK.Infrastructure.Resilience;
using SmartCoreHub.Core.SDK.Service.Localization;
using SmartCoreHub.Core.SDK.Client.Notifications;

namespace KinkConsentManager.Core.Service.Notifications;

/// <summary>
/// Despacha e-mails de conta (ativação, senha temporária e confirmação de alteração de senha) via <see cref="INotificationDispatchClient"/>
/// (SmartCoreHub Notification Dispatch), com retry Polly do SDK para cold start do App Service.
/// Nunca registra e-mail, token, senha ou ApiKey em log.
/// </summary>
public sealed class AccountEmailDispatchService : IAccountEmailDispatchService
{
    /// <summary>Nome da aplicação exibido nos templates de e-mail.</summary>
    public const string AppName = "Kink Consent Manager";

    private const string UnknownIpAddressFallback = "N/A";
    private const int DefaultRetryCount = 3;
    private const int DefaultRetryDelayInSeconds = 5;

    private readonly INotificationDispatchClient _notificationClient;
    private readonly AccountActivationOptions _activationOptions;
    private readonly PasswordRecoveryOptions _recoveryOptions;
    private readonly ApplicationUrlsOptions _urlOptions;
    private readonly AsyncRetryPolicy _retryPolicy;
    private readonly IAppLogger _logger;

    /// <summary>
    /// Inicializa uma nova instância de <see cref="AccountEmailDispatchService"/>.
    /// </summary>
    /// <param name="notificationClient">Client de despacho do SmartCoreHub.</param>
    /// <param name="activationOptions">Opções de ativação de conta.</param>
    /// <param name="recoveryOptions">Opções de recuperação de senha.</param>
    /// <param name="urlOptions">Opções de URLs públicas da aplicação.</param>
    /// <param name="resiliencePolicyConfig">Política Polly (<c>ResiliencePolicyConfig</c> no appsettings).</param>
    /// <param name="logger">Logger transversal da aplicação.</param>
    public AccountEmailDispatchService(
        INotificationDispatchClient notificationClient,
        IOptions<AccountActivationOptions> activationOptions,
        IOptions<PasswordRecoveryOptions> recoveryOptions,
        IOptions<ApplicationUrlsOptions> urlOptions,
        IResiliencePolicyConfig resiliencePolicyConfig,
        IAppLogger logger)
    {
        _notificationClient = notificationClient ?? throw new ArgumentNullException(nameof(notificationClient));
        _activationOptions = activationOptions?.Value ?? throw new ArgumentNullException(nameof(activationOptions));
        _recoveryOptions = recoveryOptions?.Value ?? throw new ArgumentNullException(nameof(recoveryOptions));
        _urlOptions = urlOptions?.Value ?? throw new ArgumentNullException(nameof(urlOptions));
        ArgumentNullException.ThrowIfNull(resiliencePolicyConfig);
        _retryPolicy = BuildRetryPolicy(resiliencePolicyConfig);
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public Task<AccountEmailDispatchResult> SendActivationAsync(
        string email,
        string login,
        string rawToken,
        string? cultureCode,
        CancellationToken cancellationToken = default)
    {
        var baseUrl = NormalizeBaseUrl();
        if (baseUrl is null)
        {
            _logger.LogWarning("Activation e-mail was not dispatched because ApplicationUrls:FrontendPublicBaseUrl is not configured.");
            return Task.FromResult(new AccountEmailDispatchResult(false));
        }

        var path = NormalizePath(_activationOptions.FrontendActivationPath);
        var activationUrl = $"{baseUrl}{path}?token={Uri.EscapeDataString(rawToken)}";
        var expiryMinutes = Math.Max(1, _activationOptions.LinkExpirationHours) * 60;

        var variables = new Dictionary<string, string?>
        {
            ["AppName"] = AppName,
            ["UserName"] = login,
            ["ActivationUrl"] = activationUrl,
            ["ExpiryMinutes"] = expiryMinutes.ToString(CultureInfo.InvariantCulture),
            ["ExpiryLabel"] = ExpirationDurationFormatter.Format(expiryMinutes, cultureCode)
        };

        return DispatchAsync(_activationOptions.TemplateKey, "activation", email, variables, cultureCode, cancellationToken);
    }

    /// <inheritdoc />
    public Task<AccountEmailDispatchResult> SendTemporaryPasswordAsync(
        string email,
        string login,
        string temporaryPassword,
        string? cultureCode,
        CancellationToken cancellationToken = default)
    {
        var baseUrl = NormalizeBaseUrl();
        if (baseUrl is null)
        {
            _logger.LogWarning("Password recovery e-mail was not dispatched because ApplicationUrls:FrontendPublicBaseUrl is not configured.");
            return Task.FromResult(new AccountEmailDispatchResult(false));
        }

        var expiryMinutes = _recoveryOptions.TemporaryPasswordExpirationMinutes > 0
            ? _recoveryOptions.TemporaryPasswordExpirationMinutes
            : 30;

        var variables = new Dictionary<string, string?>
        {
            ["AppName"] = AppName,
            ["Login"] = login,
            ["SenhaTemporaria"] = temporaryPassword,
            ["UrlLogin"] = $"{baseUrl}{ApplicationUrlsOptions.LoginPath}",
            ["ExpiryMinutes"] = expiryMinutes.ToString(CultureInfo.InvariantCulture),
            ["ExpiryLabel"] = ExpirationDurationFormatter.Format(expiryMinutes, cultureCode)
        };

        return DispatchAsync(_recoveryOptions.TemplateKey, "password-recovery", email, variables, cultureCode, cancellationToken);
    }

    /// <inheritdoc />
    public Task<AccountEmailDispatchResult> SendPasswordChangedConfirmationAsync(
        string email,
        string login,
        DateTime changedAtUtc,
        string? ipAddress,
        string? cultureCode,
        CancellationToken cancellationToken = default)
    {
        var utcChangedAt = changedAtUtc.Kind == DateTimeKind.Utc
            ? changedAtUtc
            : changedAtUtc.ToUniversalTime();

        var templateKey = string.IsNullOrWhiteSpace(_recoveryOptions.PasswordChangedTemplateKey)
            ? PasswordRecoveryOptions.DefaultPasswordChangedTemplateKey
            : _recoveryOptions.PasswordChangedTemplateKey.Trim();

        var supportEmail = string.IsNullOrWhiteSpace(_recoveryOptions.SupportEmail)
            ? PasswordRecoveryOptions.DefaultSupportEmail
            : _recoveryOptions.SupportEmail.Trim();

        var normalizedIp = string.IsNullOrWhiteSpace(ipAddress)
            ? UnknownIpAddressFallback
            : ipAddress.Trim();

        var variables = new Dictionary<string, string?>
        {
            ["AppName"] = AppName,
            ["Year"] = utcChangedAt.Year.ToString(CultureInfo.InvariantCulture),
            ["UserName"] = login,
            ["ChangedAt"] = utcChangedAt.ToString("O", CultureInfo.InvariantCulture),
            ["IpAddress"] = normalizedIp,
            ["SupportEmail"] = supportEmail
        };

        return DispatchAsync(templateKey, "password-changed", email, variables, cultureCode, cancellationToken);
    }

    private async Task<AccountEmailDispatchResult> DispatchAsync(
        string templateKey,
        string purpose,
        string email,
        IReadOnlyDictionary<string, string?> variables,
        string? cultureCode,
        CancellationToken cancellationToken)
    {
        try
        {
            var response = await _retryPolicy.ExecuteAsync(
                ct => EnqueueWithTransientRetrySignalAsync(
                    templateKey,
                    purpose,
                    email,
                    variables,
                    cultureCode,
                    ct),
                cancellationToken);

            if (!response.Success)
            {
                // Nunca registrar corpo da resposta, destinatário ou variáveis (podem conter token/senha).
                _logger.LogWarning(
                    "Account e-mail dispatch ({Purpose}) was not accepted. StatusCode {StatusCode}, MessageKey {MessageKey}.",
                    purpose,
                    response.StatusCode,
                    response.MessageKey);
            }

            return new AccountEmailDispatchResult(response.Success, response.StatusCode, response.MessageKey);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (NotificationDispatchTransientException ex)
        {
            _logger.LogWarning(
                "Account e-mail dispatch ({Purpose}) exhausted retries. StatusCode {StatusCode}, MessageKey {MessageKey}.",
                purpose,
                ex.StatusCode,
                ex.MessageKey);
            return new AccountEmailDispatchResult(false, ex.StatusCode, ex.MessageKey);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Account e-mail dispatch ({Purpose}) failed unexpectedly after retries.", purpose);
            return new AccountEmailDispatchResult(false);
        }
    }

    private async Task<ServiceResponse<InboundNotificationDispatchResultDto>> EnqueueWithTransientRetrySignalAsync(
        string templateKey,
        string purpose,
        string email,
        IReadOnlyDictionary<string, string?> variables,
        string? cultureCode,
        CancellationToken cancellationToken)
    {
        var response = await _notificationClient.EnqueueEmailAsync(
            templateKey,
            email,
            variables,
            EInboundValueProtection.Plain,
            string.IsNullOrWhiteSpace(cultureCode) ? null : cultureCode,
            cancellationToken);

        if (response.Success || !IsTransientDispatchFailure(response))
        {
            return response;
        }

        _logger.LogWarning(
            "Account e-mail dispatch ({Purpose}) transient failure; will retry if attempts remain. StatusCode {StatusCode}, MessageKey {MessageKey}.",
            purpose,
            response.StatusCode,
            response.MessageKey);

        throw new NotificationDispatchTransientException(response.StatusCode, response.MessageKey);
    }

    private static AsyncRetryPolicy BuildRetryPolicy(IResiliencePolicyConfig config)
    {
        // CreateRetryPolicy: RetryCount = tentativas após a primeira; atraso linear delay * attempt.
        // RetryCount=3 => até 4 execuções (útil para cold start do App Service).
        var retryCount = config.RetryCount;
        var delaySeconds = config.RetryDelayInSeconds;

        if (retryCount <= 0 && delaySeconds <= 0)
        {
            retryCount = DefaultRetryCount;
            delaySeconds = DefaultRetryDelayInSeconds;
        }
        else
        {
            retryCount = Math.Max(0, retryCount);
            delaySeconds = delaySeconds > 0 ? delaySeconds : DefaultRetryDelayInSeconds;
        }

        return ResiliencePolicies.CreateRetryPolicy(retryCount, delaySeconds);
    }

    private static bool IsTransientDispatchFailure(
        ServiceResponse<InboundNotificationDispatchResultDto> response)
    {
        if (string.Equals(
                response.MessageKey,
                NullNotificationDispatchClient.NotConfiguredMessageKey,
                StringComparison.Ordinal))
        {
            return false;
        }

        var statusCode = response.StatusCode;
        return statusCode is 0 or >= 500 or 408 or 429;
    }

    private string? NormalizeBaseUrl()
    {
        var baseUrl = _urlOptions.FrontendPublicBaseUrl?.Trim();
        return string.IsNullOrEmpty(baseUrl) ? null : baseUrl.TrimEnd('/');
    }

    private static string NormalizePath(string? path)
    {
        var trimmed = (path ?? string.Empty).Trim();
        if (trimmed.Length == 0)
        {
            return string.Empty;
        }

        return trimmed.StartsWith('/') ? trimmed : "/" + trimmed;
    }

    /// <summary>
    /// Sinaliza falha transitória do despacho (ex.: 503 por cold start) para a política Polly reexecutar.
    /// </summary>
    public sealed class NotificationDispatchTransientException : Exception
    {
        /// <summary>
        /// Inicializa uma nova instância de <see cref="NotificationDispatchTransientException"/>.
        /// </summary>
        /// <param name="statusCode">Código HTTP (ou 0) da falha transitória.</param>
        /// <param name="messageKey">Chave de mensagem opcional retornada pelo despacho.</param>
        public NotificationDispatchTransientException(int? statusCode, string? messageKey)
            : base("Transient notification dispatch failure.")
        {
            StatusCode = statusCode;
            MessageKey = messageKey;
        }

        /// <summary>Código HTTP associado à falha transitória.</summary>
        public int? StatusCode { get; }

        /// <summary>MessageKey opcional retornada pelo client de despacho.</summary>
        public string? MessageKey { get; }
    }
}
