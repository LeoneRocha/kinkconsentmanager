using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Validators.Account;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class DeleteAccountRequestValidatorTests
{
    private ServiceProvider _serviceProvider = null!;
    private DeleteAccountRequestValidator _validator = null!;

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
                    new CultureInfo("pt-BR"),
                    new CultureInfo("es-ES")
                ];
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();

        _serviceProvider = services.BuildServiceProvider();
        _validator = new DeleteAccountRequestValidator(_serviceProvider.GetRequiredService<IValidationMessageService>());
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task Validate_WhenPasswordAndExactDeleteConfirmation_ShouldSucceed()
    {
        var dto = new DeleteAccountRequestDto("Str0ng!Password1", "DELETE");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenCurrentPasswordEmpty_ShouldFail()
    {
        var dto = new DeleteAccountRequestDto(string.Empty, "DELETE");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(DeleteAccountRequestDto.CurrentPassword));
    }

    [TestCase("")]
    [TestCase("delete")]
    [TestCase("APAGAR")]
    public async Task Validate_WhenConfirmationIsNotLiteralDelete_ShouldFail(string confirmation)
    {
        var dto = new DeleteAccountRequestDto("Str0ng!Password1", confirmation);

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(DeleteAccountRequestDto.Confirmation));
    }
}
