using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Cqrs.Contact.Commands;
using KinkConsentManager.Core.Service.Notifications;
using KinkConsentManager.Core.Service.Security;
using KinkConsentManager.Core.Tests.Service.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;

namespace KinkConsentManager.Core.Tests.Service.Cqrs.Contact;

[TestFixture]
public sealed class SubmitContactCommandHandlerTests
{
    private static readonly DateTimeOffset BaseTime = new(2026, 12, 26, 18, 0, 0, TimeSpan.Zero);

    private Mock<IContactChallengeService> _challengeMock = null!;
    private Mock<IContactSubmissionGuard> _guardMock = null!;
    private Mock<IContactFingerprintService> _fingerprintMock = null!;
    private Mock<IContactEmailDispatchService> _dispatchMock = null!;
    private Mock<IValidationMessageService> _messagesMock = null!;
    private TestTimeProvider _clock = null!;

    [SetUp]
    public void SetUp()
    {
        _clock = new TestTimeProvider(BaseTime);
        _challengeMock = new Mock<IContactChallengeService>();
        _guardMock = new Mock<IContactSubmissionGuard>();
        _fingerprintMock = new Mock<IContactFingerprintService>();
        _dispatchMock = new Mock<IContactEmailDispatchService>();
        _messagesMock = new Mock<IValidationMessageService>();

        _messagesMock
            .Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<object[]>()))
            .Returns((string _, string fallback, object[] args) => args.Length > 0 ? string.Format(CultureInfo.InvariantCulture, fallback, args) : fallback);
        _messagesMock
            .Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CultureInfo?>(), It.IsAny<object[]>()))
            .Returns((string _, string fallback, CultureInfo? _, object[] args) => args.Length > 0 ? string.Format(CultureInfo.InvariantCulture, fallback, args) : fallback);

        _challengeMock.Setup(c => c.Validate(It.IsAny<ContactChallengeSolutionDto?>()))
            .Returns(ContactChallengeValidationStatus.Valid);
        _guardMock.Setup(g => g.TryConsumeChallenge(It.IsAny<string>(), It.IsAny<DateTimeOffset>()))
            .Returns(true);
        _fingerprintMock.Setup(f => f.ComputeOriginHash(It.IsAny<string?>())).Returns("originhash123456");
        _fingerprintMock.Setup(f => f.ComputeOriginShortHash(It.IsAny<string>())).Returns("originhash12");
        _fingerprintMock.Setup(f => f.ComputeContentHash(It.IsAny<ContactSupportCategory>(), It.IsAny<string>(), It.IsAny<string>()))
            .Returns("contenthash123456");
        _guardMock.Setup(g => g.TryReserve(It.IsAny<string>(), It.IsAny<string>()))
            .Returns(new ContactReservation
            {
                OriginHash = "originhash123456",
                ContentHash = "contenthash123456",
                IsAllowed = true,
                ReservationId = Guid.NewGuid()
            });
        _dispatchMock.Setup(d => d.SendContactSupportMessageAsync(It.IsAny<ContactEmailPayload>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ContactEmailDispatchResult(ContactEmailDispatchStatus.Accepted, 202));
    }

    [Test]
    public async Task HandleAsync_WhenHoneypotFilled_ShouldReturn202SilentlyWithoutSideEffects()
    {
        // Cenário: Campo website (honeypot) preenchido por bot.
        // Objetivo: Retornar 202 silenciosamente sem validar desafio, reservar vaga, enviar e-mail.
        var sut = CreateSut();
        var cmd = CreateCommand(CreateRequest(website: "https://spam.example"));

        var response = await sut.HandleAsync(cmd);

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(202);
        response.Data!.Accepted.Should().BeTrue();
        _challengeMock.Verify(c => c.Validate(It.IsAny<ContactChallengeSolutionDto?>()), Times.Never);
        _guardMock.Verify(g => g.TryReserve(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        _dispatchMock.Verify(d => d.SendContactSupportMessageAsync(It.IsAny<ContactEmailPayload>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [TestCase(true)]
    [TestCase(false)]
    public async Task HandleAsync_WhenImageFileOrReferenceIsSent_ShouldReturn400ImagesDisabledWithoutSideEffects(bool sendFile)
    {
        // Cenário: Arquivo enviado ou referência kcm-image no texto, com imagens desativadas.
        // Objetivo: Recusar com 400 CONTACT_IMAGES_DISABLED sem consumir desafio, reservar ou enviar.
        var sut = CreateSut();
        var command = sendFile
            ? CreateCommand(CreateRequest(), images: [new ContactRawImage(1, "print", [1, 2, 3])])
            : CreateCommand(CreateRequest(description: "Texto válido com referência ![print](kcm-image:1) suficiente."));

        var response = await sut.HandleAsync(command);

        response.StatusCode.Should().Be(400);
        response.Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.ImagesDisabled);
        VerifyNothingConsumedNorSent();
    }

    [Test]
    public async Task HandleAsync_WhenVariableExceedsHubLimit_ShouldReturn400TooLongBeforeConsumingQuota()
    {
        // Cenário: Variável acima de 16.384 caracteres chega ao handler.
        // Objetivo: Responder 400 de texto muito longo (nunca 503) sem consumir desafio, cota ou envio.
        var sut = CreateSut();
        var description = new string('&', ContactEmailDispatchService.MaxVariableLength + 1);

        var response = await sut.HandleAsync(CreateCommand(CreateRequest(description: description)));

        response.StatusCode.Should().Be(400);
        response.Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.DescriptionTooLong);
        VerifyNothingConsumedNorSent();
    }

    [Test]
    public async Task HandleAsync_WhenTextHasSymbolsAndLineBreaks_ShouldDispatchPlainTextUnencoded()
    {
        // Cenário: Texto com &, <, >, acentos, CRLF e caracteres de controle.
        // Objetivo: Despachar texto simples sem codificação, com quebras LF e sem controles; assunto em uma linha.
        ContactEmailPayload? captured = null;
        _dispatchMock.Setup(d => d.SendContactSupportMessageAsync(It.IsAny<ContactEmailPayload>(), It.IsAny<CancellationToken>()))
            .Callback<ContactEmailPayload, CancellationToken>((payload, _) => captured = payload)
            .ReturnsAsync(new ContactEmailDispatchResult(ContactEmailDispatchStatus.Accepted, 202));
        var sut = CreateSut();

        await sut.HandleAsync(CreateCommand(CreateRequest(description: "  Ação & reação <b>\r\n\r\nsegunda\u0000 linha > fim  ")));

        captured!.MessageText.Should().Be("Ação & reação <b>\n\nsegunda linha > fim");
        captured.Subject.Should().Be("Ajuda com checklist");
    }

    [Test]
    public async Task HandleAsync_WhenChallengeInvalidExpiredTooFastOrReused_ShouldReturn400WithExpectedCode()
    {
        // Cenário: Cada falha de desafio PoW (inválido, expirado, rápido demais e reutilizado).
        // Objetivo: Retornar 400 com o código estável correspondente.
        var sut = CreateSut();

        _challengeMock.Setup(c => c.Validate(It.IsAny<ContactChallengeSolutionDto?>())).Returns(ContactChallengeValidationStatus.Expired);
        (await sut.HandleAsync(CreateCommand(CreateRequest()))).Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.ChallengeExpired);

        _challengeMock.Setup(c => c.Validate(It.IsAny<ContactChallengeSolutionDto?>())).Returns(ContactChallengeValidationStatus.TooFast);
        (await sut.HandleAsync(CreateCommand(CreateRequest()))).Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.ChallengeTooFast);

        _challengeMock.Setup(c => c.Validate(It.IsAny<ContactChallengeSolutionDto?>())).Returns(ContactChallengeValidationStatus.Invalid);
        (await sut.HandleAsync(CreateCommand(CreateRequest()))).Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.ChallengeInvalid);

        _challengeMock.Setup(c => c.Validate(It.IsAny<ContactChallengeSolutionDto?>())).Returns(ContactChallengeValidationStatus.Valid);
        _guardMock.Setup(g => g.TryConsumeChallenge(It.IsAny<string>(), It.IsAny<DateTimeOffset>())).Returns(false);
        (await sut.HandleAsync(CreateCommand(CreateRequest()))).Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.ChallengeAlreadyUsed);
    }

    [Test]
    public async Task HandleAsync_WhenDuplicateBlocked_ShouldReturn429WithRetryAfterSeconds()
    {
        // Cenário: Guarda bloqueia a 4ª tentativa com RetryAfterSeconds = 42.
        // Objetivo: Retornar 429 CONTACT_DUPLICATE_BLOCKED com RetryAfterSeconds no corpo.
        _guardMock.Setup(g => g.TryReserve(It.IsAny<string>(), It.IsAny<string>()))
            .Returns(new ContactReservation
            {
                OriginHash = "o",
                ContentHash = "c",
                IsAllowed = false,
                RetryAfterSeconds = 42
            });

        var sut = CreateSut();
        var response = await sut.HandleAsync(CreateCommand(CreateRequest()));

        response.StatusCode.Should().Be(429);
        response.Data!.Accepted.Should().BeFalse();
        response.Data.RetryAfterSeconds.Should().Be(42);
        response.Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.DuplicateBlocked);
    }

    [TestCase(ContactEmailDispatchStatus.Rejected, 1)]
    [TestCase(ContactEmailDispatchStatus.Uncertain, 0)]
    public async Task HandleAsync_WhenDispatchFails_ShouldReleaseOnlyIfRejected(ContactEmailDispatchStatus status, int releases)
    {
        // Cenário: O serviço de e-mail recusa (Rejected) ou não confirma (Uncertain).
        // Objetivo: Responder 503 e liberar a reserva somente quando o envio foi recusado.
        _dispatchMock.Setup(d => d.SendContactSupportMessageAsync(It.IsAny<ContactEmailPayload>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new ContactEmailDispatchResult(status, 400));
        var sut = CreateSut();

        var response = await sut.HandleAsync(CreateCommand(CreateRequest()));

        response.StatusCode.Should().Be(503);
        _guardMock.Verify(g => g.Release(It.IsAny<ContactReservation>()), Times.Exactly(releases));
    }

    [Test]
    public async Task HandleAsync_WhenValid_ShouldReturn202AndDispatchOnce()
    {
        // Cenário: Envio válido sem imagens.
        // Objetivo: Retornar 202 e despachar exatamente 1 e-mail.
        var sut = CreateSut();
        var response = await sut.HandleAsync(CreateCommand(CreateRequest()));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(202);
        response.Data!.Accepted.Should().BeTrue();
        _dispatchMock.Verify(d => d.SendContactSupportMessageAsync(It.IsAny<ContactEmailPayload>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Test]
    public async Task HandleAsync_WhenOriginLimitExceeded_ShouldReturn429OriginLimit()
    {
        // Cenário: Guarda nega a reserva pelo teto por hora da origem.
        // Objetivo: Retornar 429 com código próprio, sem usar a mensagem de repetição.
        _guardMock.Setup(g => g.TryReserve(It.IsAny<string>(), It.IsAny<string>()))
            .Returns(new ContactReservation
            {
                OriginHash = "o",
                ContentHash = "c",
                IsAllowed = false,
                IsOriginLimitExceeded = true,
                RetryAfterSeconds = 1800
            });
        var sut = CreateSut();

        var response = await sut.HandleAsync(CreateCommand(CreateRequest()));

        response.StatusCode.Should().Be(429);
        response.Data!.RetryAfterSeconds.Should().Be(1800);
        response.Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.OriginLimit);
        _dispatchMock.Verify(d => d.SendContactSupportMessageAsync(It.IsAny<ContactEmailPayload>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [TestCase("", "Help", "dispatch_accepted", "accepted_202", "originhash12")]
    [TestCase("https://spam.example", "Help", "honeypot_dropped", "accepted_silent", "none")]
    public async Task HandleAsync_WhenInformationLogIsEnabled_ShouldLogEventFieldsWithoutPersonalData(
        string website,
        string category,
        string eventName,
        string outcome,
        string originHash)
    {
        // Cenário: Log de informação habilitado no envio aceito e no honeypot.
        // Objetivo: Registrar somente os campos do evento, com a categoria em texto e sem dado pessoal.
        var logger = new RecordingLogger();
        var sut = CreateSut(logger);

        await sut.HandleAsync(CreateCommand(CreateRequest(website: website)));

        logger.Messages.Should().Equal(
            $"Contact submission event={eventName} category={category} outcome={outcome} retryAfterSeconds=0 originHash={originHash}");
    }

    private void VerifyNothingConsumedNorSent()
    {
        _guardMock.Verify(g => g.TryConsumeChallenge(It.IsAny<string>(), It.IsAny<DateTimeOffset>()), Times.Never);
        _guardMock.Verify(g => g.TryReserve(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        _dispatchMock.Verify(d => d.SendContactSupportMessageAsync(It.IsAny<ContactEmailPayload>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    private SubmitContactCommandHandler CreateSut(ILogger<SubmitContactCommandHandler>? logger = null) =>
        new(
            new ContactSubmissionProtectionDependencies(
                _challengeMock.Object,
                _guardMock.Object,
                _fingerprintMock.Object),
            _dispatchMock.Object,
            _messagesMock.Object,
            Options.Create(new ContactSupportOptions { EmailCultureCode = "pt-BR" }),
            logger ?? NullLogger<SubmitContactCommandHandler>.Instance,
            _clock);

    private sealed class RecordingLogger : ILogger<SubmitContactCommandHandler>
    {
        public List<string> Messages { get; } = [];

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter) =>
            Messages.Add(formatter(state, exception));
    }

    private static SubmitContactCommand CreateCommand(
        ContactSubmissionRequestDto request,
        IReadOnlyList<ContactRawImage>? images = null) =>
        new(request, images ?? [], "203.0.113.10", null, "en-US");

    private static ContactSubmissionRequestDto CreateRequest(
        string? description = null,
        string? website = "") =>
        new()
        {
            Category = ContactSupportCategory.Help,
            Subject = "Ajuda com checklist",
            DescriptionMarkdown = description ?? "Mensagem válida com mais de vinte caracteres visíveis.",
            Website = website,
            Challenge = new ContactChallengeSolutionDto
            {
                Algorithm = ContactChallengeService.HashAlgorithmName,
                Challenge = "challengehex",
                Salt = "salthex",
                MaxNumber = 200_000,
                Number = 12,
                IssuedAtUtc = BaseTime.AddSeconds(-10),
                ExpiresAtUtc = BaseTime.AddMinutes(5),
                PepperVersion = 1,
                Signature = "sig"
            }
        };
}
