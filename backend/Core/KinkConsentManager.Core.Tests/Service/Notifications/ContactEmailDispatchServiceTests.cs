using System.Diagnostics;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Notifications;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Client.Notifications;
using SmartCoreHub.Core.SDK.Client.Notifications.Abstractions;
using SmartCoreHub.Core.SDK.Client.Notifications.Models;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Service.Notifications;

[TestFixture]
public sealed class ContactEmailDispatchServiceTests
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
    public async Task SendContactSupportMessageAsync_WhenAccepted_ShouldSendAllVariablesUnencoded()
    {
        // Cenário: Envio válido com &, <, >, acentos e quebras de linha.
        // Objetivo: Template kcm_ContactSupportMessage, cultura pt-BR e nenhuma variável codificada (o Hub codifica).
        string? capturedTemplate = null;
        string? capturedRecipient = null;
        string? capturedCulture = null;
        IReadOnlyDictionary<string, string?>? capturedVars = null;

        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .Callback<string, string, IReadOnlyDictionary<string, string?>, EInboundValueProtection, string?, CancellationToken>(
                (t, r, v, _, c, _) =>
                {
                    capturedTemplate = t;
                    capturedRecipient = r;
                    capturedVars = v;
                    capturedCulture = c;
                })
            .ReturnsAsync(ServiceResponse<InboundNotificationDispatchResultDto>.Ok(
                new InboundNotificationDispatchResultDto(),
                "queued",
                "ok",
                202));

        var sut = CreateSut(recipient: "support@example.com");
        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        result.Status.Should().Be(ContactEmailDispatchStatus.Accepted);
        capturedTemplate.Should().Be("kcm_ContactSupportMessage");
        capturedRecipient.Should().Be("support@example.com");
        capturedCulture.Should().Be("pt-BR");
        capturedVars!["Subject"].Should().Be("Assunto <script>");
        capturedVars["SenderIdentity"].Should().Be("Nome & Perfil");
        capturedVars["CategoryLabel"].Should().Be("Sugestão");
        capturedVars["MessageText"].Should().Be("Conteúdo & <b>\nsegunda linha");
        capturedVars.Should().NotContainKey("MessageHtml");
        capturedVars["CultureCode"].Should().Be("es-ES");
    }

    [Test]
    public async Task SendContactSupportMessageAsync_WhenRecipientIsEmpty_ShouldReturnRejected()
    {
        // Cenário: Destinatário não configurado.
        // Objetivo: Retornar Rejected sem chamar o cliente HTTP.
        var sut = CreateSut(recipient: "");

        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        result.Status.Should().Be(ContactEmailDispatchStatus.Rejected);
        _clientMock.Verify(c => c.EnqueueEmailAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<IReadOnlyDictionary<string, string?>>(),
            It.IsAny<EInboundValueProtection>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task SendContactSupportMessageAsync_WhenNullNotificationClient_ShouldReturnRejected()
    {
        // Cenário: Serviço de despacho não configurado (NullNotificationDispatchClient).
        // Objetivo: Retornar Rejected (não Uncertain).
        var sut = new ContactEmailDispatchService(
            new NullNotificationDispatchClient(),
            Options.Create(new ContactSupportOptions { RecipientEmail = "support@example.com" }),
            _loggerMock.Object);

        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        result.Status.Should().Be(ContactEmailDispatchStatus.Rejected);
    }

    [Test]
    public async Task SendContactSupportMessageAsync_WhenInternalTimeoutOccurs_ShouldReturnUncertainWithoutThrowing()
    {
        // Cenário: Cliente trava além do orçamento de tempo (1 s no teste).
        // Objetivo: Retornar Uncertain (HTTP 504) sem propagar OperationCanceledException.
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(),
                It.IsAny<string>(),
                It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(),
                It.IsAny<string?>(),
                It.IsAny<CancellationToken>()))
            .Returns(async (string _, string _, IReadOnlyDictionary<string, string?> _, EInboundValueProtection _, string? _, CancellationToken ct) =>
            {
                await Task.Delay(TimeSpan.FromSeconds(5), ct);
                return ServiceResponse<InboundNotificationDispatchResultDto>.Ok(new InboundNotificationDispatchResultDto(), "ok", "ok", 202);
            });

        var sut = CreateSut(recipient: "support@example.com", timeoutSeconds: 1);

        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        result.Status.Should().Be(ContactEmailDispatchStatus.Uncertain);
        result.StatusCode.Should().Be(504);
    }

    [Test]
    public async Task SendContactSupportMessageAsync_WhenTwoTransientFailuresThenSuccess_ShouldSendThreeTimesAndAccept()
    {
        // Cenário: O Hub responde 503 duas vezes e aceita na terceira tentativa (atraso zero).
        // Objetivo: Três chamadas e resultado Accepted.
        SetupSequence().ReturnsAsync(Failure(503)).ReturnsAsync(Failure(503)).ReturnsAsync(Success());
        var sut = CreateSut(recipient: "support@example.com");

        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        result.Status.Should().Be(ContactEmailDispatchStatus.Accepted);
        VerifyDispatchCalls(3);
    }

    [TestCase(0)]
    [TestCase(408)]
    [TestCase(429)]
    [TestCase(503)]
    public async Task SendContactSupportMessageAsync_WhenTransientFailurePersists_ShouldStopAfterThreeCallsAsUncertain(int statusCode)
    {
        // Cenário: Falha transitória em todas as tentativas.
        // Objetivo: Três chamadas e resultado Uncertain.
        SetupSequence()
            .ReturnsAsync(Failure(statusCode))
            .ReturnsAsync(Failure(statusCode))
            .ReturnsAsync(Failure(statusCode))
            .ReturnsAsync(Success());
        var sut = CreateSut(recipient: "support@example.com");

        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        result.Status.Should().Be(ContactEmailDispatchStatus.Uncertain);
        result.StatusCode.Should().Be(statusCode);
        VerifyDispatchCalls(3);
    }

    [Test]
    public async Task SendContactSupportMessageAsync_WhenBadRequest_ShouldNotRetry()
    {
        // Cenário: O Hub recusa a requisição com 400.
        // Objetivo: Uma única chamada e resultado Rejected.
        SetupSequence().ReturnsAsync(Failure(400));
        var sut = CreateSut(recipient: "support@example.com");

        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        result.Status.Should().Be(ContactEmailDispatchStatus.Rejected);
        VerifyDispatchCalls(1);
    }

    [Test]
    public async Task SendContactSupportMessageAsync_WhenBudgetExpiresDuringRetryDelay_ShouldNotTryAgain()
    {
        // Cenário: Orçamento de 1 s estoura durante a espera de 30 s antes da retentativa.
        // Objetivo: Encerrar no orçamento, com uma única chamada e resultado Uncertain.
        SetupSequence().ReturnsAsync(Failure(503));
        var sut = CreateSut(recipient: "support@example.com", timeoutSeconds: 1, retryDelaySeconds: 30);
        var stopwatch = Stopwatch.StartNew();

        var result = await sut.SendContactSupportMessageAsync(CreatePayload());

        stopwatch.Elapsed.Should().BeLessThan(TimeSpan.FromSeconds(10));
        result.Status.Should().Be(ContactEmailDispatchStatus.Uncertain);
        result.StatusCode.Should().Be(504);
        VerifyDispatchCalls(1);
    }

    [Test]
    public async Task SendContactSupportMessageAsync_WhenRequestIsCancelled_ShouldPropagateWithoutRetry()
    {
        // Cenário: A requisição é cancelada durante a primeira tentativa.
        // Objetivo: Propagar o cancelamento sem nova chamada.
        using var cts = new CancellationTokenSource();
        _clientMock
            .Setup(c => c.EnqueueEmailAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<IReadOnlyDictionary<string, string?>>(),
                It.IsAny<EInboundValueProtection>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()))
            .Returns((string _, string _, IReadOnlyDictionary<string, string?> _, EInboundValueProtection _, string? _, CancellationToken ct) =>
            {
                cts.Cancel();
                return Task.FromCanceled<ServiceResponse<InboundNotificationDispatchResultDto>>(ct);
            });
        var sut = CreateSut(recipient: "support@example.com");

        var act = () => sut.SendContactSupportMessageAsync(CreatePayload(), cts.Token);

        await act.Should().ThrowAsync<OperationCanceledException>();
        VerifyDispatchCalls(1);
    }

    [Test]
    public void ContactSupportOptions_ByDefault_ShouldRetryTwice()
    {
        // Cenário: Options sem configuração explícita.
        // Objetivo: Duas retentativas, ou seja, três tentativas.
        var options = new ContactSupportOptions();

        options.DispatchRetryCount.Should().Be(2);
    }

    private Moq.Language.ISetupSequentialResult<Task<ServiceResponse<InboundNotificationDispatchResultDto>>> SetupSequence() =>
        _clientMock.SetupSequence(c => c.EnqueueEmailAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<IReadOnlyDictionary<string, string?>>(),
            It.IsAny<EInboundValueProtection>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()));

    private void VerifyDispatchCalls(int expected) =>
        _clientMock.Verify(c => c.EnqueueEmailAsync(
            It.IsAny<string>(), It.IsAny<string>(), It.IsAny<IReadOnlyDictionary<string, string?>>(),
            It.IsAny<EInboundValueProtection>(), It.IsAny<string?>(), It.IsAny<CancellationToken>()), Times.Exactly(expected));

    private static ServiceResponse<InboundNotificationDispatchResultDto> Success() =>
        ServiceResponse<InboundNotificationDispatchResultDto>.Ok(new InboundNotificationDispatchResultDto(), "queued", "ok", 202);

    private static ServiceResponse<InboundNotificationDispatchResultDto> Failure(int statusCode) =>
        ServiceResponse<InboundNotificationDispatchResultDto>.Fail("hub.failure", statusCode);

    private ContactEmailDispatchService CreateSut(string recipient, int timeoutSeconds = 15, int retryDelaySeconds = 0) =>
        new(
            _clientMock.Object,
            Options.Create(new ContactSupportOptions
            {
                RecipientEmail = recipient,
                TemplateKey = "kcm_ContactSupportMessage",
                EmailCultureCode = "pt-BR",
                DispatchTimeoutSeconds = timeoutSeconds,
                DispatchRetryCount = new ContactSupportOptions().DispatchRetryCount,
                DispatchRetryDelaySeconds = retryDelaySeconds
            }),
            _loggerMock.Object);

    private static ContactEmailPayload CreatePayload() =>
        new()
        {
            MessageText = "Conteúdo & <b>\nsegunda linha",
            CategoryCode = "suggestion",
            CategoryLabel = "Sugestão",
            Subject = "Assunto <script>",
            SenderIdentity = "Nome & Perfil",
            ReplyEmail = "sender@example.com",
            SubmittedAtUtc = new DateTimeOffset(2026, 12, 26, 18, 0, 0, TimeSpan.Zero),
            OriginFingerprintShort = "aabbccddeeff",
            CultureCode = "pt-BR",
            SenderCultureCode = "es-ES"
        };
}
