using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Account;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class ChangePasswordRequestValidatorTests
{
    private ServiceProvider _serviceProvider = null!;
    private ChangePasswordRequestValidator _validator = null!;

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
        var messages = _serviceProvider.GetRequiredService<IValidationMessageService>();
        _validator = new ChangePasswordRequestValidator(new PasswordValidator(messages), messages);
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task Validate_WhenValid_ShouldSucceed()
    {
        var dto = new ChangePasswordRequestDto("OldStr0ng!1", "NewStr0ng!2", "NewStr0ng!2");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenCurrentPasswordEmpty_ShouldFailRequiredField()
    {
        var dto = new ChangePasswordRequestDto(string.Empty, "NewStr0ng!2", "NewStr0ng!2");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(ChangePasswordRequestDto.CurrentPassword));
    }

    [Test]
    public async Task Validate_WhenNewPasswordWeak_ShouldFailPasswordPolicy()
    {
        var dto = new ChangePasswordRequestDto("OldStr0ng!1", "weak", "weak");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(ChangePasswordRequestDto.NewPassword));
    }

    [Test]
    public async Task Validate_WhenNewPasswordEqualsCurrent_ShouldFailWithNewPasswordMustDiffer()
    {
        var dto = new ChangePasswordRequestDto("SameStr0ng!1", "SameStr0ng!1", "SameStr0ng!1");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e =>
            e.PropertyName == nameof(ChangePasswordRequestDto.NewPassword) &&
            e.ErrorCode == "KinkConsentManager.Domain.ChangePasswordValidator.NewPasswordMustDiffer");
    }

    [Test]
    public async Task Validate_WhenConfirmPasswordMismatches_ShouldFail()
    {
        var dto = new ChangePasswordRequestDto("OldStr0ng!1", "NewStr0ng!2", "DiffStr0ng!3");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e =>
            e.PropertyName == nameof(ChangePasswordRequestDto.ConfirmPassword) &&
            e.ErrorCode == "KinkConsentManager.Domain.ChangePasswordValidator.PasswordMatch");
    }
}
