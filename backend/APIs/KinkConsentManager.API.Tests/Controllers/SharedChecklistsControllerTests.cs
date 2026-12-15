using System.Reflection;
using KinkConsentManager.API.Controllers.V1;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Cqrs.Checklists.Queries;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Controllers;

[TestFixture]
public sealed class SharedChecklistsControllerTests
{
    private Mock<IApplicationDispatcher> _dispatcherMock = null!;
    private SharedChecklistsController _controller = null!;

    [SetUp]
    public void SetUp()
    {
        _dispatcherMock = new Mock<IApplicationDispatcher>(MockBehavior.Strict);
        _controller = new SharedChecklistsController(_dispatcherMock.Object)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext()
            }
        };
    }

    [Test]
    public async Task GetByToken_WhenFound_ShouldReturn200ZeroPii()
    {
        var token = Guid.NewGuid();
        var dto = new SharedChecklistPublicDto(
            "1.0.0",
            "pt-BR",
            "{\"item_rope\":{\"primaryScale\":\"enjoy\"}}",
            DateTime.UtcNow,
            DateTime.UtcNow,
            "user.kink");

        _dispatcherMock
            .Setup(d => d.QueryAsync(
                It.Is<GetSharedChecklistByTokenQuery>(q => q.ShareToken == token),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<SharedChecklistPublicDto>.Ok(
                dto,
                "Shared checklist retrieved successfully.",
                ChecklistMessageKeys.ChecklistSharedRetrieved));

        var actionResult = await _controller.GetByToken(token, CancellationToken.None);

        var objectResult = actionResult.Should().BeOfType<ObjectResult>().Subject;
        objectResult.StatusCode.Should().Be(StatusCodes.Status200OK);
        var payload = objectResult.Value.Should().BeOfType<ServiceResponse<SharedChecklistPublicDto>>().Subject;
        payload.Success.Should().BeTrue();
        payload.Data.Should().Be(dto);
        _dispatcherMock.VerifyAll();
    }

    [TestCase("2", ChecklistAnswersFormat.Current)]
    [TestCase("3", ChecklistAnswersFormat.Current)]
    [TestCase("1", ChecklistAnswersFormat.Legacy)]
    [TestCase("abc", ChecklistAnswersFormat.Legacy)]
    [TestCase("", ChecklistAnswersFormat.Legacy)]
    [TestCase(null, ChecklistAnswersFormat.Legacy)]
    public async Task GetByToken_ShouldForwardAnswersFormatHeaderToQuery(string? headerValue, ChecklistAnswersFormat expected)
    {
        // Cenário: Requisição pública com o cabeçalho X-KCM-Answers-Format em valores válidos, inválidos ou ausente.
        // Objetivo: Repassar Current para 2 e para 3 (o link público nunca devolve números); qualquer outro caso é tratado como ausente (Legacy).
        var token = Guid.NewGuid();
        if (headerValue is not null)
        {
            _controller.ControllerContext.HttpContext.Request.Headers["X-KCM-Answers-Format"] = headerValue;
        }

        _dispatcherMock
            .Setup(d => d.QueryAsync(
                It.Is<GetSharedChecklistByTokenQuery>(q => q.ShareToken == token && q.AnswersFormat == expected),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<SharedChecklistPublicDto>.Fail(ChecklistMessageKeys.ChecklistSharedNotFound, 404));

        await _controller.GetByToken(token, CancellationToken.None);

        _dispatcherMock.VerifyAll();
    }

    [Test]
    public async Task GetByToken_WhenMissing_ShouldReturn404()
    {
        var token = Guid.NewGuid();
        _dispatcherMock
            .Setup(d => d.QueryAsync(
                It.Is<GetSharedChecklistByTokenQuery>(q => q.ShareToken == token),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(ServiceResponse<SharedChecklistPublicDto>.Fail(
                ChecklistMessageKeys.ChecklistSharedNotFound,
                404));

        var actionResult = await _controller.GetByToken(token, CancellationToken.None);

        var objectResult = actionResult.Should().BeOfType<ObjectResult>().Subject;
        objectResult.StatusCode.Should().Be(StatusCodes.Status404NotFound);
        _dispatcherMock.VerifyAll();
    }

    [Test]
    public void GetByToken_ShouldDeclareSharedPublicRateLimitingPolicy()
    {
        // Cenário: Inspeção do atributo EnableRateLimiting no endpoint público de compartilhamento.
        // Objetivo: Garantir que a rota pública mantenha a política dedicada shared-public (Onda 7).
        var method = typeof(SharedChecklistsController).GetMethod(nameof(SharedChecklistsController.GetByToken));
        var attribute = method?.GetCustomAttribute<EnableRateLimitingAttribute>();

        attribute.Should().NotBeNull();
        attribute!.PolicyName.Should().Be(ApiRateLimitPolicies.SharedPublic);
    }
}
