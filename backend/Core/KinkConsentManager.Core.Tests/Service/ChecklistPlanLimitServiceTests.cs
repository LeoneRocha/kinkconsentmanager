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
public sealed class ChecklistPlanLimitServiceTests
{
    private ServiceProvider _serviceProvider = null!;
    private ChecklistPlanLimitService _sut = null!;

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
        _sut = new ChecklistPlanLimitService(
            _serviceProvider.GetRequiredService<IValidator<ChecklistPlanLimitValidationInput>>());
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task GetMaxChecklistsAsync_ForAnyUser_ShouldReturnFreePlanLimitOfOne()
    {
        var limit = await _sut.GetMaxChecklistsAsync(42);

        limit.Should().Be(ChecklistPlanLimitService.FreePlanMaxChecklists);
        limit.Should().Be(1);
    }

    [Test]
    public async Task EvaluateStartNewAsync_WhenUnderLimit_ShouldAllowCreateWithoutReplace()
    {
        // Com vaga no plano: cria adicional (histórico); cliente não decide.
        var result = await _sut.EvaluateStartNewAsync(42, activeCount: 0);

        result.IsAllowed.Should().BeTrue();
        result.RequiresReplace.Should().BeFalse();
        result.MaxChecklists.Should().Be(1);
        result.ValidationFailures.Should().BeEmpty();
    }

    [Test]
    public async Task EvaluateStartNewAsync_WhenAtCapacity_ShouldRequireReplaceInternally()
    {
        // Free no teto: service decide substituir o atual (sem flag no request).
        var result = await _sut.EvaluateStartNewAsync(7, activeCount: 1);

        result.IsAllowed.Should().BeTrue();
        result.RequiresReplace.Should().BeTrue();
        result.ValidationFailures.Should().BeEmpty();
    }
}
