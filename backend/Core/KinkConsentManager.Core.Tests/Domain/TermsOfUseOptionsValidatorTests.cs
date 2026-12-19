using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Options;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain;

[TestFixture]
public sealed class TermsOfUseOptionsValidatorTests
{
    private readonly TermsOfUseOptionsValidator _validator = new();

    [TestCase("1.1.0", "1.1.0")]
    [TestCase("1.1.0", "1.0.0")]
    [TestCase("1.0.0", "1.0.0")]
    [TestCase("1.1.0", null)]
    [TestCase("v1.1.0", "V1_0_0")]
    public void Validate_WhenVersionsAreKnownAndMinimumIsNotGreater_ShouldSucceed(string current, string? minimum)
    {
        // Cenário: Combinações válidas de versão vigente e mínima (mínima ausente vale a vigente).
        // Objetivo: A validação da subida aprova.
        var options = new TermsOfUseOptions { CurrentVersion = current, MinimumRequiredVersion = minimum };

        _validator.Validate(null, options).Succeeded.Should().BeTrue();
    }

    [TestCase("9.9.9", "1.1.0", "CurrentVersion")]
    [TestCase("", "1.1.0", "CurrentVersion")]
    [TestCase("1.1.0", "9.9.9", "MinimumRequiredVersion")]
    [TestCase("1.0.0", "1.1.0", "MinimumRequiredVersion must not be greater")]
    public void Validate_WhenVersionIsUnknownOrMinimumIsGreater_ShouldFailNamingTheSetting(
        string current,
        string minimum,
        string expectedFragment)
    {
        // Cenário: Versão desconhecida ou mínima maior que a vigente.
        // Objetivo: A subida da API falha com mensagem que cita a configuração com problema.
        var options = new TermsOfUseOptions { CurrentVersion = current, MinimumRequiredVersion = minimum };

        var result = _validator.Validate(null, options);

        result.Failed.Should().BeTrue();
        result.Failures.Should().Contain(f => f.Contains(expectedFragment, StringComparison.Ordinal));
    }

    [Test]
    public void Defaults_ShouldBeTheLatestKnownVersionAndRequireTheCurrentWhenMinimumIsMissing()
    {
        // Cenário: Opções sem configuração explícita.
        // Objetivo: Vigente = versão mais recente conhecida (1.1.0) e mínima = vigente.
        var options = new TermsOfUseOptions();

        using (Assert.EnterMultipleScope())
        {
            options.ResolveCurrentVersion().Should().Be(TermsVersions.Latest).And.Be(TermsConsentVersionType.V1_1_0);
            options.ResolveMinimumRequiredVersion().Should().Be(TermsConsentVersionType.V1_1_0);
        }
    }
}
