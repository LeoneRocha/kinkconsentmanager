using System.Security.Claims;
using KinkConsentManager.API.Controllers.V1;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Service.Cqrs.Profiles.Commands;
using KinkConsentManager.Core.Service.Cqrs.Profiles.Queries;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.API.Tests.Controllers;

[TestFixture]
public sealed class ProfilesControllerTests
{
    private Mock<IApplicationDispatcher> _dispatcherMock = null!;
    private ProfilesController _controller = null!;

    [SetUp]
    public void SetUp()
    {
        _dispatcherMock = new Mock<IApplicationDispatcher>(MockBehavior.Strict);
        _controller = new ProfilesController(_dispatcherMock.Object)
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
        var act = () => new ProfilesController(null!);

        act.Should().Throw<ArgumentNullException>()
            .WithParameterName("dispatcher");
    }

    [Test]
    public async Task Get_WhenAuthenticatedAndFound_ShouldDispatchQueryAndReturn200()
    {
        SetAuthenticatedUser(42);
        var dto = CreateDto(7, "Nick");
        var response = ServiceResponse<UserKinkProfileDto>.Ok(
            dto,
            "Profile retrieved successfully.",
            ProfileMessageKeys.ProfileRetrieved);

        _dispatcherMock
            .Setup(d => d.QueryAsync(
                It.Is<GetUserKinkProfileQuery>(q => q.UserKinkId == 42),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(response);

        var actionResult = await _controller.Get(CancellationToken.None);

        var objectResult = actionResult.Should().BeOfType<ObjectResult>().Subject;
        objectResult.StatusCode.Should().Be(200);
        objectResult.Value.Should().BeSameAs(response);
        _dispatcherMock.VerifyAll();
    }

    [Test]
    public async Task Upsert_WhenAuthenticated_ShouldDispatchCommandAndReturnEnvelopeStatus()
    {
        SetAuthenticatedUser(42);
        var request = new UpsertUserKinkProfileRequestDto(
            "Nick",
            ["top"],
            ProfilePainToleranceType.Medium,
            ProfileExperienceLevelType.None,
            null,
            ProfileExperienceLevelType.None,
            null,
            [],
            [],
            []);
        var response = ServiceResponse<UserKinkProfileDto>.Ok(
            CreateDto(7, "Nick"),
            "Profile saved successfully.",
            ProfileMessageKeys.ProfileSaved);

        _dispatcherMock
            .Setup(d => d.SendAsync(
                It.Is<UpsertUserKinkProfileCommand>(c =>
                    c.UserKinkId == 42 && c.Request.DisplayName == "Nick"),
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(response);

        var actionResult = await _controller.Upsert(request, CancellationToken.None);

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

    private static UserKinkProfileDto CreateDto(long id, string displayName) =>
        new(
            id,
            displayName,
            ["top"],
            ProfilePainToleranceType.Medium,
            ProfileExperienceLevelType.None,
            null,
            ProfileExperienceLevelType.None,
            null,
            [],
            [],
            [],
            AccountKind.General,
            PlanTier.Free,
            DateTime.UtcNow.AddDays(-1),
            DateTime.UtcNow);
}
