using System.Security.Claims;
using KinkConsentManager.API.Controllers.V1;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Service.Cqrs.Account.Commands;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Controllers;

[TestFixture]
public sealed class AccountsControllerTests
{
    private Mock<IApplicationDispatcher> _dispatcherMock = null!;
    private AccountsController _controller = null!;

    [SetUp]
    public void SetUp()
    {
        _dispatcherMock = new Mock<IApplicationDispatcher>(MockBehavior.Strict);
        _controller = new AccountsController(_dispatcherMock.Object)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext()
            }
        };
    }

    [Test]
    public void Constructor_WhenDispatcherIsNull_ShouldThrowArgumentNullException()
    {
        var act = () => new AccountsController(null!);

        act.Should().Throw<ArgumentNullException>()
            .WithParameterName("dispatcher");
    }

    [Test]
    public async Task ChangePassword_WhenAuthenticated_ShouldDispatchCommandAndReturn200()
    {
        SetAuthenticatedUser(77);
        var request = new ChangePasswordRequestDto("OldStr0ng!1", "NewStr0ng!2", "NewStr0ng!2");
        var response = ServiceResponse<bool>.Ok(
            true,
            "Password changed successfully.",
            AccountMessageKeys.PasswordChanged);

        _dispatcherMock
            .Setup(d => d.SendAsync(
                It.Is<ChangePasswordCommand>(c =>
                    c.UserKinkId == 77 && c.Request.NewPassword == "NewStr0ng!2"),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(response);

        var actionResult = await _controller.ChangePassword(request, CancellationToken.None);

        var objectResult = actionResult.Should().BeOfType<ObjectResult>().Subject;
        objectResult.StatusCode.Should().Be(200);
        objectResult.Value.Should().BeSameAs(response);
        _dispatcherMock.VerifyAll();
    }

    [Test]
    public async Task DeleteAccount_WhenAuthenticated_ShouldDispatchCommandAndReturn200()
    {
        SetAuthenticatedUser(77);
        var request = new DeleteAccountRequestDto("Str0ng!Password1", "DELETE");
        var response = ServiceResponse<bool>.Ok(
            true,
            "Account deleted.",
            AccountMessageKeys.Deleted);

        _dispatcherMock
            .Setup(d => d.SendAsync(
                It.Is<DeleteAccountCommand>(c =>
                    c.UserKinkId == 77 && c.Request.Confirmation == "DELETE"),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(response);

        var actionResult = await _controller.DeleteAccount(request, CancellationToken.None);

        var objectResult = actionResult.Should().BeOfType<ObjectResult>().Subject;
        objectResult.StatusCode.Should().Be(200);
        objectResult.Value.Should().BeSameAs(response);
        _dispatcherMock.VerifyAll();
    }

    [Test]
    public async Task AcceptTerms_WhenAuthenticated_ShouldDispatchCommandAndReturn200()
    {
        SetAuthenticatedUser(77);
        var request = new AcceptTermsRequestDto(true, "1.0.0");
        var userDto = new UserKinkDto(77, "alex_silva", true, DateTime.UtcNow, null)
        {
            HasAcceptedCurrentTerms = true,
            AcceptedTermsVersion = "1.0.0",
            TermsAcceptedAtUtc = DateTime.UtcNow
        };
        var response = ServiceResponse<UserKinkDto>.Ok(
            userDto,
            "Terms of Use accepted successfully.",
            AccountMessageKeys.TermsAccepted);

        _dispatcherMock
            .Setup(d => d.SendAsync(
                It.Is<AcceptTermsCommand>(c =>
                    c.UserKinkId == 77 && c.Request.Accepted && c.Request.ConsentVersion == "1.0.0"),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(response);

        var actionResult = await _controller.AcceptTerms(request, CancellationToken.None);

        var objectResult = actionResult.Should().BeOfType<ObjectResult>().Subject;
        objectResult.StatusCode.Should().Be(200);
        objectResult.Value.Should().BeSameAs(response);
        _dispatcherMock.VerifyAll();
    }

    private void SetAuthenticatedUser(long userId)
    {
        var identity = new ClaimsIdentity(
        [
            new Claim(ClaimTypes.NameIdentifier, userId.ToString())
        ], "TestAuth");
        _controller.ControllerContext.HttpContext.User = new ClaimsPrincipal(identity);
    }
}
