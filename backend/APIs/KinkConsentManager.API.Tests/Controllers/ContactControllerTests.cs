using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.API.Controllers.V1;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Cqrs.Contact.Commands;
using KinkConsentManager.Core.Service.Cqrs.Contact.Queries;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;

namespace KinkConsentManager.API.Tests.Controllers;

[TestFixture]
public sealed class ContactControllerTests
{
    private Mock<IApplicationDispatcher> _dispatcherMock = null!;
    private Mock<IValidationMessageService> _messagesMock = null!;
    private ContactController _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _dispatcherMock = new Mock<IApplicationDispatcher>();
        _messagesMock = new Mock<IValidationMessageService>();
        _messagesMock
            .Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<object[]>()))
            .Returns((string _, string fallback, object[] _) => fallback);

        var jsonOptions = new JsonOptions();
        jsonOptions.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());

        _sut = new ContactController(
            _dispatcherMock.Object,
            Options.Create(jsonOptions),
            Options.Create(new ContactSupportOptions()),
            _messagesMock.Object)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext()
            }
        };
        _sut.HttpContext.Request.Scheme = "https";
        _sut.HttpContext.Request.Host = new HostString("api.example.com");
    }

    [Test]
    public async Task IssueChallenge_ShouldReturn200WithNoStoreCacheControl()
    {
        // Cenário: Chamada GET /api/v1/contact/challenge.
        // Objetivo: Retornar 200 com cabeçalho Cache-Control: no-store.
        var dto = new ContactChallengeResponseDto
        {
            Algorithm = "SHA-256",
            Challenge = "abc",
            Salt = "def",
            MaxNumber = 200_000,
            IssuedAtUtc = DateTimeOffset.UtcNow,
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(5),
            PepperVersion = 1,
            Signature = "sig",
            ImagesEnabled = true
        };
        _dispatcherMock
            .Setup(d => d.QueryAsync(It.IsAny<IssueContactChallengeQuery>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<ContactChallengeResponseDto>.Ok(dto));

        var actionResult = await _sut.IssueChallenge();
        var objectResult = actionResult.Should().BeOfType<ObjectResult>().Subject;

        objectResult.StatusCode.Should().Be(200);
        _sut.Response.Headers.CacheControl.ToString().Should().Be("no-store");
    }

    [Test]
    public async Task Submit_WhenPayloadIsInvalidNumericCategoryOrTooLarge_ShouldReturn400Or413()
    {
        // Cenário: Payload vazio, JSON malformado, enum numérico (0) ou payload > 64 KB.
        // Objetivo: Rejeitar antes de acionar o dispatcher (garantindo que category=0 não vire Suggestion).
        var emptyResult = await _sut.Submit("", null) as ObjectResult;
        var invalidJsonResult = await _sut.Submit("{bad json", null) as ObjectResult;
        var numericCategoryJson = JsonSerializer.Serialize(new
        {
            category = 0,
            subject = "Assunto válido",
            descriptionMarkdown = "Descrição válida com mais de vinte caracteres."
        });
        var numericCategoryResult = await _sut.Submit(numericCategoryJson, null) as ObjectResult;
        var tooLargeResult = await _sut.Submit(new string('a', 66_000), null) as ObjectResult;

        emptyResult!.StatusCode.Should().Be(400);
        invalidJsonResult!.StatusCode.Should().Be(400);
        numericCategoryResult!.StatusCode.Should().Be(400);
        tooLargeResult!.StatusCode.Should().Be(413);
        _dispatcherMock.Verify(d => d.SendAsync(It.IsAny<SubmitContactCommand>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task Submit_WhenDispatcherReturns429_ShouldSetRetryAfterHeaderAndReturnBody()
    {
        // Cenário: Dispatcher retorna 429 com RetryAfterSeconds = 37.
        // Objetivo: Gravar cabeçalho Retry-After e manter o valor em data.retryAfterSeconds.
        var failResponse = ServiceResponse<ContactSubmissionResultDto>.Fail("blocked", 429);
        failResponse.Data = new ContactSubmissionResultDto { Accepted = false, RetryAfterSeconds = 37 };

        _dispatcherMock
            .Setup(d => d.SendAsync(It.IsAny<SubmitContactCommand>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(failResponse);

        var payload = JsonSerializer.Serialize(new
        {
            category = "suggestion",
            subject = "Assunto válido",
            descriptionMarkdown = "Descrição válida com mais de vinte caracteres."
        });

        var result = await _sut.Submit(payload, null) as ObjectResult;

        result!.StatusCode.Should().Be(429);
        _sut.Response.Headers.RetryAfter.ToString().Should().Be("37");
    }

    [Test]
    public async Task Submit_WhenDispatcherReturns202Or503_ShouldPropagateStatusCode()
    {
        // Cenário: Dispatcher retorna 202 e depois 503.
        // Objetivo: Propagar o código HTTP exato do envelope.
        var payload = JsonSerializer.Serialize(new
        {
            category = "help",
            subject = "Ajuda válida",
            descriptionMarkdown = "Descrição válida com mais de vinte caracteres."
        });

        _dispatcherMock
            .Setup(d => d.SendAsync(It.IsAny<SubmitContactCommand>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<ContactSubmissionResultDto>.Ok(
                new ContactSubmissionResultDto { Accepted = true }, "ok", "Contact.Accepted", 202));
        (await _sut.Submit(payload, null) as ObjectResult)!.StatusCode.Should().Be(202);

        _dispatcherMock
            .Setup(d => d.SendAsync(It.IsAny<SubmitContactCommand>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<ContactSubmissionResultDto>.Fail("unavailable", 503));
        (await _sut.Submit(payload, null) as ObjectResult)!.StatusCode.Should().Be(503);
    }

    [Test]
    public async Task Submit_WhenClientSendsSpoofableHeaders_ShouldUseOnlyConnectionIpAsOrigin()
    {
        // Cenário: Cliente envia cabeçalhos forjáveis (IP, User-Agent, idioma e cookie) junto do envio.
        // Objetivo: A origem usada no teto por hora continua sendo apenas o IP da conexão.
        SubmitContactCommand? captured = null;
        _dispatcherMock
            .Setup(d => d.SendAsync(It.IsAny<SubmitContactCommand>(), It.IsAny<CancellationToken>()))
            .Callback((ICommand<ContactSubmissionResultDto> command, CancellationToken _) => captured = (SubmitContactCommand)command)
            .ReturnsAsync(ServiceResponse<ContactSubmissionResultDto>.Ok(
                new ContactSubmissionResultDto { Accepted = true }, "ok", "Contact.Accepted", 202));
        _sut.HttpContext.Connection.RemoteIpAddress = System.Net.IPAddress.Parse("198.51.100.7");
        var headers = _sut.HttpContext.Request.Headers;
        headers["X-Forwarded-For"] = "203.0.113.200";
        headers["X-Real-IP"] = "203.0.113.201";
        headers["X-Client-IP"] = "203.0.113.202";
        headers["X-Application-IP"] = "203.0.113.203";
        headers.UserAgent = "spoofed-agent";
        headers.AcceptLanguage = "es-ES";
        headers.Cookie = "origin=spoofed";

        var payload = JsonSerializer.Serialize(new
        {
            category = "help",
            subject = "Ajuda válida",
            descriptionMarkdown = "Descrição válida com mais de vinte caracteres."
        });

        await _sut.Submit(payload, null);

        captured.Should().NotBeNull();
        captured!.IpAddress.Should().Be("198.51.100.7");

        // Sem IP de conexão, nenhum cabeçalho vira origem.
        _sut.HttpContext.Connection.RemoteIpAddress = null;
        await _sut.Submit(payload, null);

        captured!.IpAddress.Should().BeNull();
    }
}
