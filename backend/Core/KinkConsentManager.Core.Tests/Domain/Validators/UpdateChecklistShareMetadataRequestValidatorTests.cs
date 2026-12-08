using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class UpdateChecklistShareMetadataRequestValidatorTests
{
    private ServiceProvider _serviceProvider = null!;
    private IValidator<UpdateChecklistShareMetadataRequestDto> _sut = null!;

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
        services.AddValidatorsFromAssemblyContaining<UpdateChecklistShareMetadataRequestValidator>();

        _serviceProvider = services.BuildServiceProvider();
        _sut = _serviceProvider.GetRequiredService<IValidator<UpdateChecklistShareMetadataRequestDto>>();
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task Validate_WhenEmptyPatch_ShouldFail()
    {
        var result = await _sut.ValidateAsync(new UpdateChecklistShareMetadataRequestDto());
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenLabelTooLong_ShouldFail()
    {
        var result = await _sut.ValidateAsync(
            new UpdateChecklistShareMetadataRequestDto(Label: new string('a', 121)));
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenInvalidPreset_ShouldFail()
    {
        var result = await _sut.ValidateAsync(
            new UpdateChecklistShareMetadataRequestDto(ExpiresPreset: "15"));
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomWithoutDate_ShouldFail()
    {
        var result = await _sut.ValidateAsync(
            new UpdateChecklistShareMetadataRequestDto(ExpiresPreset: ChecklistShareExpiresPresets.Custom));
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomPastDate_ShouldFail()
    {
        var result = await _sut.ValidateAsync(
            new UpdateChecklistShareMetadataRequestDto(
                ExpiresPreset: ChecklistShareExpiresPresets.Custom,
                ExpiresAtUtc: DateTime.UtcNow.AddDays(-1)));
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenLabelAndPreset30_ShouldPass()
    {
        var result = await _sut.ValidateAsync(
            new UpdateChecklistShareMetadataRequestDto(
                Label: "Partner",
                ExpiresPreset: ChecklistShareExpiresPresets.Days30));
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenCustomFutureDate_ShouldPass()
    {
        var result = await _sut.ValidateAsync(
            new UpdateChecklistShareMetadataRequestDto(
                ExpiresPreset: ChecklistShareExpiresPresets.Custom,
                ExpiresAtUtc: DateTime.UtcNow.AddDays(5)));
        result.IsValid.Should().BeTrue();
    }
}
