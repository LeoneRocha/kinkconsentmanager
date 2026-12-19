using System.Globalization;
using KinkConsentManager.Core.Domain.DTOs.Account;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;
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

    [Test]
    public async Task Validate_WhenExternalProviderAndToken_ShouldSucceedWithoutPassword()
    {
        // Cenário: conta sem senha confirma exclusão por reautenticação no provedor.
        var dto = new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, "id-token");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenBothPasswordAndExternalProvider_ShouldFailWithCredentialMode()
    {
        var dto = new DeleteAccountRequestDto("Str0ng!Password1", "DELETE", ExternalIdentityProvider.Google, "id-token");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.ErrorCode == "KinkConsentManager.Domain.DeleteAccountValidator.CredentialModeInvalid");
    }

    [Test]
    public async Task Validate_WhenPasswordAndExternalTokenWithNullProvider_ShouldFailWithCredentialMode()
    {
        var dto = new DeleteAccountRequestDto("Str0ng!Password1", "DELETE", null, "id-token");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.ErrorCode == "KinkConsentManager.Domain.DeleteAccountValidator.CredentialModeInvalid");
    }

    [TestCase(ExternalIdentityProvider.None)]
    [TestCase((ExternalIdentityProvider)99)]
    public async Task Validate_WhenExternalProviderInvalid_ShouldFail(ExternalIdentityProvider provider)
    {
        var dto = new DeleteAccountRequestDto(null, "DELETE", provider, "id-token");

        var result = await _validator.ValidateAsync(dto);

        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenExternalTokenMissingOrTooLong_ShouldFail()
    {
        var missing = await _validator.ValidateAsync(new DeleteAccountRequestDto(null, "DELETE", ExternalIdentityProvider.Google, null));
        var tooLong = await _validator.ValidateAsync(new DeleteAccountRequestDto(
            null, "DELETE", ExternalIdentityProvider.Google, new string('a', DeleteAccountRequestValidator.ExternalIdTokenMaxLength + 1)));

        missing.Errors.Should().Contain(e => e.PropertyName == nameof(DeleteAccountRequestDto.ExternalIdToken));
        tooLong.Errors.Should().Contain(e => e.PropertyName == nameof(DeleteAccountRequestDto.ExternalIdToken));
    }

    [TestCase("abc")]
    [TestCase("user_abc12345")]
    [TestCase("Alice-01")]
    [TestCase("alice.kink")]
    public async Task ChangeLoginValidator_WhenLoginValid_ShouldSucceed(string login)
    {
        var validator = new ChangeLoginRequestValidator(_serviceProvider.GetRequiredService<IValidationMessageService>());

        var result = await validator.ValidateAsync(new ChangeLoginRequestDto(login));

        result.IsValid.Should().BeTrue();
    }

    [TestCase("")]
    [TestCase("ab")]
    [TestCase("bad login")]
    [TestCase("bad@login")]
    [TestCase("ação")]
    public async Task ChangeLoginValidator_WhenLoginInvalid_ShouldFail(string login)
    {
        var validator = new ChangeLoginRequestValidator(_serviceProvider.GetRequiredService<IValidationMessageService>());

        var result = await validator.ValidateAsync(new ChangeLoginRequestDto(login));

        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task ChangeLoginValidator_WhenLoginExceeds50_ShouldFail()
    {
        var validator = new ChangeLoginRequestValidator(_serviceProvider.GetRequiredService<IValidationMessageService>());

        var result = await validator.ValidateAsync(new ChangeLoginRequestDto(new string('a', 51)));

        result.IsValid.Should().BeFalse();
    }
}
