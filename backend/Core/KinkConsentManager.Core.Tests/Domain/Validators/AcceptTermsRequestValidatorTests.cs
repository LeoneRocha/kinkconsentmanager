using KinkConsentManager.Core.Domain.DTOs.Account;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Account;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class AcceptTermsRequestValidatorTests
{
    private AcceptTermsRequestValidator _validator = null!;

    [SetUp]
    public void SetUp() =>
        _validator = new AcceptTermsRequestValidator(
            NullValidationMessageService.Instance,
            Options.Create(new TermsOfUseOptions { CurrentVersion = "1.1.0", MinimumRequiredVersion = "1.0.0" }));

    [TestCase("1.0.0")]
    [TestCase("9.9.9")]
    [TestCase("not-a-version")]
    public async Task ValidateAsync_WhenExplicitVersionIsNotTheCurrent_ShouldFailEvenIfItIsAboveTheMinimum(string version)
    {
        // Cenário: Aceite com versão explícita diferente da vigente (a 1.0.0 ainda satisfaria a mínima configurada).
        // Objetivo: Só a versão vigente pode ser gravada; qualquer outra é recusada com a mensagem de falha no aceite.
        var result = await _validator.ValidateAsync(new AcceptTermsRequestDto(true, version));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle(e =>
            e.ErrorCode == AcceptTermsRequestValidator.ConsentVersionNotCurrentErrorCode);
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("1.1.0")]
    [TestCase("V1_1_0")]
    public async Task ValidateAsync_WhenVersionIsMissingOrCurrent_ShouldSucceed(string? version)
    {
        // Cenário: Versão ausente (contrato atual) ou igual à vigente.
        // Objetivo: Aceitar.
        var result = await _validator.ValidateAsync(new AcceptTermsRequestDto(true, version));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenVersionIsTooLong_ShouldFailOnlyWithMaximumLength()
    {
        // Cenário: Versão com mais de 32 caracteres.
        // Objetivo: Falha apenas na regra de tamanho, sem duplicar o erro de versão não vigente.
        var result = await _validator.ValidateAsync(new AcceptTermsRequestDto(true, new string('9', 33)));

        result.Errors.Should().ContainSingle();
        result.Errors[0].ErrorCode.Should().Be("KinkConsentManager.Domain.AcceptTermsValidator.ConsentVersionMax");
    }
}
