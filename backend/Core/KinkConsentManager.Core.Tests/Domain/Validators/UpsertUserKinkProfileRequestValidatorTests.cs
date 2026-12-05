using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Validators.Profiles;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class UpsertUserKinkProfileRequestValidatorTests
{
    private ServiceProvider _serviceProvider = null!;
    private IValidator<UpsertUserKinkProfileRequestDto> _sut = null!;

    [SetUp]
    public void SetUp()
    {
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
        services.AddValidatorsFromAssemblyContaining<UpsertUserKinkProfileRequestValidator>();

        _serviceProvider = services.BuildServiceProvider();
        _sut = _serviceProvider.GetRequiredService<IValidator<UpsertUserKinkProfileRequestDto>>();
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task Validate_WhenPayloadIsValid_ShouldSucceed()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest());
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenDisplayNameBlank_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with { DisplayName = "   " });
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(UpsertUserKinkProfileRequestDto.DisplayName));
    }

    [Test]
    public async Task Validate_WhenRolesEmpty_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with { Roles = Array.Empty<string>() });
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(UpsertUserKinkProfileRequestDto.Roles));
    }

    [Test]
    public async Task Validate_WhenRoleNotInCatalog_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with { Roles = ["not-a-role"] });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenNotInformedMixed_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.NotInformed },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.Monogamy }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomWithoutText_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKind.Custom, CustomText = null }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomTextOnNonCustom_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKind.Private, CustomText = "nope" }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenDuplicateKinds_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            InterestCategories =
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKind.Bondage },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKind.Bondage }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomExperienceWithoutYears_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            TheoreticalExperience = ProfileExperienceLevel.Custom,
            TheoreticalExperienceYears = null
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenNonCustomExperienceWithYears_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            PracticalExperience = ProfileExperienceLevel.Years0To3,
            PracticalExperienceYears = 2
        });
        result.IsValid.Should().BeFalse();
    }

    private static UpsertUserKinkProfileRequestDto CreateValidRequest() =>
        new(
            "Nick",
            ["top", "switch"],
            ProfilePainTolerance.Medium,
            ProfileExperienceLevel.Years3To5,
            null,
            ProfileExperienceLevel.Custom,
            7,
            [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKind.NotInformed }],
            [new ProfileLocation { Kind = ProfileLocationKind.Private }],
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKind.Bondage },
                new ProfileInterestCategory
                {
                    Kind = ProfileInterestCategoryKind.Custom,
                    CustomText = "Impact play soft"
                }
            ]);
}
