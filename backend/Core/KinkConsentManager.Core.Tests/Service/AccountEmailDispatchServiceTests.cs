using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Notifications;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Models;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Resilience;
using SmartCoreHub.Core.SDK.Infrastructure.Resilience;
using SmartCoreHub.Core.SDK.Service.Localization;
using SmartCoreHub.Core.SDK.Client.Notifications;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class AccountEmailDispatchServiceTests
{
    private Mock<INotificationDispatchClient> _clientMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;

    [SetUp]
    public void SetUp()
    {
        _clientMock = new Mock<INotificationDispatchClient>();
        _loggerMock = new Mock<IAppLogger>();
    }

    [Test]
    public async Task SendActivationAsync_ShouldEnqueueWelcomeTemplateWithExpectedVariables()
    {
        // Cenário: Envio de ativação com URL pública configurada.
        // Objetivo: TemplateKey kcm_UserRegisteredWelcome, variáveis AppName/UserName/ActivationUrl/ExpiryMinutes (24h = 1440) e cultura repassada.
        IReadOnlyDictionary<string, string?>? captured = null;
        string? capturedTemplate = null;
        string? capturedRecipient = null;
        string? capturedCulture = null;
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, IReadOnlyDictionary<string, string?>, EInboundValueProtection, string?, CancellationToken>(
                (template, recipient, variables, _, culture, _) =>
                {
                    capturedTemplate = template;
                    capturedRecipient = recipient;
                    captured = variables;
                    capturedCulture = culture;
                })
            .ReturnsAsync(ServiceResponse<InboundNotificationDispatchResultDto>.Ok(
                new InboundNotificationDispatchResultDto { MessageId = "m-1", GatewaySuccess = true },
                "queued",
                "ok",
                202));

        var sut = CreateSut(baseUrl: "https://app.example.com/");

        var result = await sut.SendActivationAsync("alex@example.com", "Alex_Silva", "tok-en_123", "pt-BR");

        result.Success.Should().BeTrue();
        capturedTemplate.Should().Be("kcm_UserRegisteredWelcome");
        capturedRecipient.Should().Be("alex@example.com");
        capturedCulture.Should().Be("pt-BR");
        captured.Should().NotBeNull();
        captured!["AppName"].Should().Be("Kink Consent Manager");
        captured["UserName"].Should().Be("Alex_Silva");
        captured["ActivationUrl"].Should().Be("https://app.example.com/auth/activate?token=tok-en_123");
        captured["ExpiryMinutes"].Should().Be("1440");
        captured["ExpiryLabel"].Should().Be("1 dia");
    }

    [Test]
    public async Task SendTemporaryPasswordAsync_ShouldEnqueueRecoveryTemplateWithLoginUrl()
    {
        // Cenário: Envio de senha temporária.
        // Objetivo: TemplateKey kcm_UserPasswordRecovery, variáveis AppName/Login/SenhaTemporaria/UrlLogin (base + /signin) e expiração formatada.
        IReadOnlyDictionary<string, string?>? captured = null;
        string? capturedTemplate = null;
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, IReadOnlyDictionary<string, string?>, EInboundValueProtection, string?, CancellationToken>(
                (template, _, variables, _, _, _) =>
                {
                    capturedTemplate = template;
                    captured = variables;
                })
            .ReturnsAsync(ServiceResponse<InboundNotificationDispatchResultDto>.Ok(
                new InboundNotificationDispatchResultDto(),
                "queued",
                "ok",
                202));

        var sut = CreateSut(baseUrl: "https://app.example.com");

        var result = await sut.SendTemporaryPasswordAsync("alex@example.com", "Alex_Silva", "Tmp#Pass1234", null);

        result.Success.Should().BeTrue();
        capturedTemplate.Should().Be("kcm_UserPasswordRecovery");
        captured.Should().NotBeNull();
        captured!["AppName"].Should().Be("Kink Consent Manager");
        captured["Login"].Should().Be("Alex_Silva");
        captured["SenhaTemporaria"].Should().Be("Tmp#Pass1234");
        captured["UrlLogin"].Should().Be("https://app.example.com/signin");
        captured["ExpiryMinutes"].Should().Be("30");
        captured["ExpiryLabel"].Should().Be("30 minutos");
    }

    [Test]
    public async Task SendPasswordChangedConfirmationAsync_ShouldEnqueueConfirmationTemplateEvenWithoutFrontendBaseUrl()
    {
        // Cenário: Envio de confirmação de alteração de senha com FrontendPublicBaseUrl vazio (template não usa links do frontend).
        // Objetivo: TemplateKey kcm_PasswordChangedConfirmation, variáveis AppName/Year/UserName/ChangedAt/IpAddress/SupportEmail e cultura repassada.
        IReadOnlyDictionary<string, string?>? captured = null;
        string? capturedTemplate = null;
        string? capturedRecipient = null;
        string? capturedCulture = null;
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, IReadOnlyDictionary<string, string?>, EInboundValueProtection, string?, CancellationToken>(
                (template, recipient, variables, _, culture, _) =>
                {
                    capturedTemplate = template;
                    capturedRecipient = recipient;
                    captured = variables;
                    capturedCulture = culture;
                })
            .ReturnsAsync(ServiceResponse<InboundNotificationDispatchResultDto>.Ok(
                new InboundNotificationDispatchResultDto { MessageId = "m-2", GatewaySuccess = true },
                "queued",
                "ok",
                202));

        var sut = CreateSut(baseUrl: string.Empty);
        var changedAtUtc = new DateTime(2026, 12, 3, 22, 15, 30, DateTimeKind.Utc);

        var result = await sut.SendPasswordChangedConfirmationAsync(
            "alex@example.com",
            "Alex_Silva",
            changedAtUtc,
            "203.0.113.10",
            "pt-BR");

        result.Success.Should().BeTrue();
        capturedTemplate.Should().Be("kcm_PasswordChangedConfirmation");
        capturedRecipient.Should().Be("alex@example.com");
        capturedCulture.Should().Be("pt-BR");
        captured.Should().NotBeNull();
        captured!["AppName"].Should().Be("Kink Consent Manager");
        captured["Year"].Should().Be("2026");
        captured["UserName"].Should().Be("Alex_Silva");
        captured["ChangedAt"].Should().Be("2026-12-03T22:15:30.0000000Z");
        captured["IpAddress"].Should().Be("203.0.113.10");
        captured["SupportEmail"].Should().Be("support@kinkconsentmanager.local");
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("   ")]
    public async Task SendPasswordChangedConfirmationAsync_WhenIpAddressIsMissing_ShouldFallbackToNA(string? ipAddress)
    {
        // Cenário: Alteração de senha sem IP remoto identificável.
        // Objetivo: Preencher IpAddress com fallback "N/A".
        IReadOnlyDictionary<string, string?>? captured = null;
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, IReadOnlyDictionary<string, string?>, EInboundValueProtection, string?, CancellationToken>(
                (_, _, variables, _, _, _) => captured = variables)
            .ReturnsAsync(ServiceResponse<InboundNotificationDispatchResultDto>.Ok(
                new InboundNotificationDispatchResultDto(),
                "queued",
                "ok",
                202));

        var sut = CreateSut(baseUrl: "https://app.example.com");

        var result = await sut.SendPasswordChangedConfirmationAsync(
            "alex@example.com",
            "Alex_Silva",
            DateTime.UtcNow,
            ipAddress,
            "en-US");

        result.Success.Should().BeTrue();
        captured.Should().NotBeNull();
        captured!["IpAddress"].Should().Be("N/A");
    }

    [Test]
    public async Task SendPasswordChangedConfirmationAsync_WhenClientFailsOrThrows_ShouldReturnFailureWithoutLoggingRecipient()
    {
        // Cenário: Client retorna falha 503 ou lança exceção no envio da confirmação de alteração de senha.
        // Objetivo: Retornar Success=false sem lançar exceção e sem registrar o e-mail em log.
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<InboundNotificationDispatchResultDto>.Fail("Some.Key", 503));

        var sut = CreateSut(baseUrl: "https://app.example.com");

        var failResult = await sut.SendPasswordChangedConfirmationAsync(
            "secret-reset@example.com",
            "Alex_Silva",
            DateTime.UtcNow,
            "203.0.113.10",
            "pt-BR");

        failResult.Success.Should().BeFalse();
        failResult.StatusCode.Should().Be(503);
        AssertNothingSensitiveWasLogged("secret-reset@example.com");

        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .ThrowsAsync(new HttpRequestException("boom"));

        var throwResult = await sut.SendPasswordChangedConfirmationAsync(
            "secret-reset@example.com",
            "Alex_Silva",
            DateTime.UtcNow,
            "203.0.113.10",
            "pt-BR");

        throwResult.Success.Should().BeFalse();
        AssertNothingSensitiveWasLogged("secret-reset@example.com");
    }

    [TestCase(1, "pt-BR", "1 minuto")]
    [TestCase(30, "pt-BR", "30 minutos")]
    [TestCase(45, "es-ES", "45 minutos")]
    [TestCase(1, "en-US", "1 minute")]
    [TestCase(30, "en-US", "30 minutes")]
    [TestCase(60, "pt-BR", "1 hora")]
    [TestCase(120, "es-ES", "2 horas")]
    [TestCase(480, "en-US", "8 hours")]
    [TestCase(1440, "pt-BR", "1 dia")]
    [TestCase(1440, "es-ES", "1 día")]
    [TestCase(1440, "en-US", "1 day")]
    [TestCase(2880, "pt-BR", "2 dias")]
    [TestCase(2880, "es-ES", "2 días")]
    [TestCase(2880, "en-US", "2 days")]
    [TestCase(90, "pt-BR", "1 hora e 30 minutos")]
    [TestCase(90, "es-ES", "1 hora y 30 minutos")]
    [TestCase(90, "en-US", "1 hour and 30 minutes")]
    public void EmailExpirationFormatter_Format_ShouldUseHumanReadableUnitsByCulture(
        int minutes,
        string culture,
        string expected)
    {
        ExpirationDurationFormatter.Format(minutes, culture).Should().Be(expected);
    }

    [Test]
    public async Task SendActivationAsync_WhenClientFails_ShouldReturnFailureWithoutThrowingAndWithoutLoggingSecrets()
    {
        // Cenário: SmartCoreHub devolve falha (ex.: 503) para o despacho.
        // Objetivo: Retornar Success=false sem relançar e sem registrar e-mail/token nos logs.
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<InboundNotificationDispatchResultDto>.Fail("Some.Key", 503));

        var sut = CreateSut(baseUrl: "https://app.example.com");

        var result = await sut.SendActivationAsync("secret@example.com", "Alex_Silva", "SECRET-TOKEN", "pt-BR");

        result.Success.Should().BeFalse();
        result.StatusCode.Should().Be(503);
        AssertNothingSensitiveWasLogged("secret@example.com", "SECRET-TOKEN");
    }

    [Test]
    public async Task SendActivationAsync_WhenClientThrows_ShouldReturnFailureWithoutThrowing()
    {
        // Cenário: Exceção inesperada no client HTTP.
        // Objetivo: Serviço captura e devolve Success=false.
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .ThrowsAsync(new HttpRequestException("boom"));

        var sut = CreateSut(baseUrl: "https://app.example.com");

        var result = await sut.SendActivationAsync("alex@example.com", "Alex_Silva", "tok", "pt-BR");

        result.Success.Should().BeFalse();
    }

    [Test]
    public async Task SendActivationAsync_WhenTransient503ThenSuccess_ShouldRetryAndSucceed()
    {
        // Cenário: Cold start do App Service — primeiro Enqueue retorna 503 e o segundo aceita.
        // Objetivo: Política Polly (RetryCount=2) reexecuta e devolve Success=true sem logar e-mail/token.
        var calls = 0;
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(() =>
            {
                calls++;
                return calls == 1
                    ? ServiceResponse<InboundNotificationDispatchResultDto>.Fail("Gateway.Unavailable", 503)
                    : ServiceResponse<InboundNotificationDispatchResultDto>.Ok(
                        new InboundNotificationDispatchResultDto { MessageId = "m-retry", GatewaySuccess = true },
                        "queued",
                        "ok",
                        202);
            });

        var sut = CreateSut(
            baseUrl: "https://app.example.com",
            resilience: new ResiliencePolicyConfig
            {
                PolicyName = "CustomRetryPolicy",
                RetryCount = 2,
                RetryDelayInSeconds = 1
            });

        var result = await sut.SendActivationAsync("secret@example.com", "Alex_Silva", "SECRET-TOKEN", "pt-BR");

        using (Assert.EnterMultipleScope())
        {
            result.Success.Should().BeTrue();
            result.StatusCode.Should().Be(202);
            calls.Should().Be(2);
        }

        AssertNothingSensitiveWasLogged("secret@example.com", "SECRET-TOKEN");
    }

    [Test]
    public async Task SendActivationAsync_WhenNotConfigured_ShouldNotRetry()
    {
        // Cenário: NullNotificationDispatchClient (despacho não configurado) devolve 503 com MessageKey NotConfigured.
        // Objetivo: Não tratar como cold start — uma única tentativa e Success=false.
        var nullClient = new NullNotificationDispatchClient();
        var sut = new AccountEmailDispatchService(
            nullClient,
            Options.Create(new AccountActivationOptions()),
            Options.Create(new PasswordRecoveryOptions()),
            Options.Create(new ApplicationUrlsOptions { FrontendPublicBaseUrl = "https://app.example.com" }),
            new ResiliencePolicyConfig
            {
                PolicyName = "CustomRetryPolicy",
                RetryCount = 3,
                RetryDelayInSeconds = 1
            },
            _loggerMock.Object);

        var result = await sut.SendActivationAsync("alex@example.com", "Alex_Silva", "tok", "pt-BR");

        result.Success.Should().BeFalse();
        result.MessageKey.Should().Be(NullNotificationDispatchClient.NotConfiguredMessageKey);
        result.StatusCode.Should().Be(503);
    }

    [Test]
    public async Task SendActivationAsync_WhenFrontendBaseUrlIsMissing_ShouldNotCallClient()
    {
        // Cenário: ApplicationUrls:FrontendPublicBaseUrl ausente.
        // Objetivo: Não despachar link inválido; retornar Success=false.
        var sut = CreateSut(baseUrl: string.Empty);

        var result = await sut.SendActivationAsync("alex@example.com", "Alex_Silva", "tok", "pt-BR");

        result.Success.Should().BeFalse();
        _clientMock.Verify(
            c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    [Test]
    public async Task NullNotificationDispatchClient_ShouldReturnFailureWithoutThrowing()
    {
        // Cenário: Despacho não configurado (ServiceEndpointUrl/ApiKey vazios).
        // Objetivo: O client nulo devolve Success=false em todas as operações, sem lançar exceção.
        var sut = new NullNotificationDispatchClient();

        var enqueueEmail = await sut.EnqueueEmailAsync("t", "a@b.com", new Dictionary<string, string?>());
        var enqueue = await sut.EnqueueAsync(new NotificationDispatchCall());
        var sync = await sut.SendSyncAsync(new NotificationDispatchCall());

        enqueueEmail.Success.Should().BeFalse();
        enqueue.Success.Should().BeFalse();
        sync.Success.Should().BeFalse();
        enqueueEmail.MessageKey.Should().Be(NullNotificationDispatchClient.NotConfiguredMessageKey);
    }

    private AccountEmailDispatchService CreateSut(
        string baseUrl,
        IResiliencePolicyConfig? resilience = null) =>
        new(
            _clientMock.Object,
            Options.Create(new AccountActivationOptions()),
            Options.Create(new PasswordRecoveryOptions()),
            Options.Create(new ApplicationUrlsOptions { FrontendPublicBaseUrl = baseUrl }),
            resilience ?? new ResiliencePolicyConfig
            {
                PolicyName = "CustomRetryPolicy",
                RetryCount = 0,
                RetryDelayInSeconds = 1
            },
            _loggerMock.Object);

    private void AssertNothingSensitiveWasLogged(params string[] secrets)
    {
        foreach (var invocation in _loggerMock.Invocations)
        {
            var text = string.Join(" ", invocation.Arguments.Select(a => a?.ToString() ?? string.Empty));
            foreach (var secret in secrets)
            {
                text.Should().NotContain(secret);
            }
        }
    }
}
