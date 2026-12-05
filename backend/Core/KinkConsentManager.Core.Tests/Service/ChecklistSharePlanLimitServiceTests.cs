using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ChecklistSharePlanLimitServiceTests
{
    private ServiceProvider _serviceProvider = null!;
    private ChecklistSharePlanLimitService _sut = null!;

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
        services.AddValidatorsFromAssemblyContaining<ChecklistSharePlanLimitValidator>();

        _serviceProvider = services.BuildServiceProvider();
        _sut = new ChecklistSharePlanLimitService(
            _serviceProvider.GetRequiredService<IValidator<ChecklistSharePlanLimitValidationInput>>());
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task GetMaxActiveSharesAsync_ShouldReturnFreeLimitOfOne()
    {
        var limit = await _sut.GetMaxActiveSharesAsync(42);
        limit.Should().Be(1);
    }

    [Test]
    public async Task CanEditShareMetadataAsync_WhenFreeStub_ShouldReturnFalse()
    {
        var canEdit = await _sut.CanEditShareMetadataAsync(42);
        canEdit.Should().BeFalse();
    }

    [Test]
    public async Task EvaluateCreateShareAsync_WhenUnderLimit_ShouldNotRequireReplace()
    {
        var result = await _sut.EvaluateCreateShareAsync(42, activeCount: 0);
        result.IsAllowed.Should().BeTrue();
        result.RequiresReplace.Should().BeFalse();
    }

    [Test]
    public async Task EvaluateCreateShareAsync_WhenAtCapacity_ShouldRequireReplace()
    {
        var result = await _sut.EvaluateCreateShareAsync(7, activeCount: 1);
        result.IsAllowed.Should().BeTrue();
        result.RequiresReplace.Should().BeTrue();
    }
}
