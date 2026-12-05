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
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class ChecklistPlanLimitValidatorTests
{
    private ServiceProvider _serviceProvider = null!;
    private IValidator<ChecklistPlanLimitValidationInput> _sut = null!;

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
        services.AddValidatorsFromAssemblyContaining<ChecklistPlanLimitValidator>();

        _serviceProvider = services.BuildServiceProvider();
        _sut = _serviceProvider.GetRequiredService<IValidator<ChecklistPlanLimitValidationInput>>();
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task Validate_WhenMaxAndCountAreValid_ShouldSucceed()
    {
        var result = await _sut.ValidateAsync(
            new ChecklistPlanLimitValidationInput(42, ActiveCount: 1, MaxChecklists: 1));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenMaxChecklistsIsZero_ShouldFail()
    {
        var result = await _sut.ValidateAsync(
            new ChecklistPlanLimitValidationInput(42, ActiveCount: 0, MaxChecklists: 0));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e =>
            e.ErrorCode == ChecklistPlanLimitValidator.InvalidMaxChecklistsErrorCode);
    }

    [Test]
    public async Task Validate_WhenActiveCountIsNegative_ShouldFail()
    {
        var result = await _sut.ValidateAsync(
            new ChecklistPlanLimitValidationInput(42, ActiveCount: -1, MaxChecklists: 1));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e =>
            e.ErrorCode == ChecklistPlanLimitValidator.PlanLimitReachedErrorCode);
    }
}
