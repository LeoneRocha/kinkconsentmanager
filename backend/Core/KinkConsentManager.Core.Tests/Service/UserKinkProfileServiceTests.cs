using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Validators.Profiles;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class UserKinkProfileServiceTests
{
    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkProfileRepository> _profileRepositoryMock = null!;
    private Mock<IUserKinkRepository> _userRepositoryMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private UserKinkProfileService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _profileRepositoryMock = new Mock<IUserKinkProfileRepository>();
        _userRepositoryMock = new Mock<IUserKinkRepository>();
        _loggerMock = new Mock<IAppLogger>();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures =
                [
                    new CultureInfo("en-US"),
                    new CultureInfo("pt-BR")
                ];
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddScoped<IErrorGetLocalizationService>(sp =>
            (ValidationMessageService)sp.GetRequiredService<IValidationMessageService>());
        services.AddValidatorsFromAssemblyContaining<UpsertUserKinkProfileRequestValidator>();
        services.AddSingleton<IAppLogger>(_ => _loggerMock.Object);

        _serviceProvider = services.BuildServiceProvider();

        _sut = new UserKinkProfileService(
            _profileRepositoryMock.Object,
            _userRepositoryMock.Object,
            _serviceProvider.GetRequiredService<IValidator<UpsertUserKinkProfileRequestDto>>(),
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            _serviceProvider.GetRequiredService<IErrorGetLocalizationService>(),
            _loggerMock.Object);
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task GetAsync_WhenProfileMissing_ShouldReturn404()
    {
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);

        var response = await _sut.GetAsync(10);

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(404);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileNotFound);
    }

    [Test]
    public async Task UpsertAsync_WhenCreating_ShouldPersistAndReturnAccountEnums()
    {
        var user = CreateUser(10);
        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _profileRepositoryMock
            .Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile entity, CancellationToken _) =>
            {
                entity.Id = 99;
                return entity;
            });

        var response = await _sut.UpsertAsync(10, CreateValidRequest("Alice"));

        response.Success.Should().BeTrue();
        response.StatusCode.Should().Be(200);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileSaved);
        response.Data!.Id.Should().Be(99);
        response.Data.DisplayName.Should().Be("Alice");
        response.Data.AccountKind.Should().Be(AccountKind.General);
        response.Data.PlanTier.Should().Be(PlanTier.Free);
    }

    [Test]
    public async Task UpsertAsync_WhenUpdating_ShouldKeepSameId()
    {
        var user = CreateUser(10);
        var existing = new UserKinkProfile
        {
            Id = 55,
            UserKinkId = 10,
            DisplayName = "Old",
            Metadata = new UserKinkProfileMetadata(),
            IsActive = true,
            UserKink = user
        };

        _userRepositoryMock
            .Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(user);
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(existing);
        _profileRepositoryMock
            .Setup(r => r.UpdateAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile entity, CancellationToken _) => entity);

        var response = await _sut.UpsertAsync(10, CreateValidRequest("NewNick"));

        response.Success.Should().BeTrue();
        response.Data!.Id.Should().Be(55);
        response.Data.DisplayName.Should().Be("NewNick");
    }

    [Test]
    public async Task UpsertAsync_WhenInvalid_ShouldReturn422()
    {
        var response = await _sut.UpsertAsync(10, CreateValidRequest(" ") with { Roles = [] });

        response.Success.Should().BeFalse();
        response.StatusCode.Should().Be(422);
        response.MessageKey.Should().Be(ProfileMessageKeys.ProfileValidationFailed);
    }

    [Test]
    public async Task UpsertAsync_WhenIncludeProfileInShareByDefaultTrue_ShouldPersistAndReturnIt()
    {
        _userRepositoryMock.Setup(r => r.GetByIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync(CreateUser(10));
        _profileRepositoryMock.Setup(r => r.GetByUserKinkIdAsync(10, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        _profileRepositoryMock.Setup(r => r.AddAsync(It.IsAny<UserKinkProfile>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile e, CancellationToken _) =>
            {
                e.Id = 77;
                return e;
            });

        var response = await _sut.UpsertAsync(
            10,
            CreateValidRequest("DefaultOn") with { IncludeProfileInShareByDefault = true });

        response.Success.Should().BeTrue();
        response.Data!.IncludeProfileInShareByDefault.Should().BeTrue();
        _profileRepositoryMock.Verify(
            r => r.AddAsync(
                It.Is<UserKinkProfile>(p => p.Metadata.IncludeProfileInShareByDefault),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    private static UserKink CreateUser(long id) =>
        new()
        {
            Id = id,
            Login = "user",
            NormalizedLogin = "user",
            EmailHash = "hash",
            PasswordHash = "pwd",
            IsActive = true,
            AccountKind = AccountKind.General,
            PlanTier = PlanTier.Free
        };

    private static UpsertUserKinkProfileRequestDto CreateValidRequest(string displayName) =>
        new(
            displayName,
            ["top"],
            ProfilePainTolerance.Low,
            ProfileExperienceLevel.None,
            null,
            ProfileExperienceLevel.None,
            null,
            [],
            [],
            []);
}
