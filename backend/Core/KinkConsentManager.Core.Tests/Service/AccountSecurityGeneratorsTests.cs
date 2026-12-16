using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Validators.Authentication;
using KinkConsentManager.Core.Service.Security;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Service.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class AccountSecurityGeneratorsTests
{
    [Test]
    public void ActivationTokenGenerator_Generate_ShouldReturnBase64UrlTokenAndSha256HexHash()
    {
        // Cenário: Geração de token de ativação.
        // Objetivo: Token Base64URL (>= 32 bytes, sem padding) distinto entre chamadas e hash SHA-256 hexadecimal determinístico.
        var sut = new OpaqueTokenGenerator();

        var (rawToken, tokenHash) = sut.Generate();
        var (otherToken, _) = sut.Generate();

        rawToken.Length.Should().BeGreaterThanOrEqualTo(43);
        rawToken.Should().MatchRegex("^[A-Za-z0-9_-]+$");
        rawToken.Should().NotBe(otherToken);
        tokenHash.Should().HaveLength(64).And.MatchRegex("^[0-9A-F]+$");
        sut.ComputeHash(rawToken).Should().Be(tokenHash);
        tokenHash.Should().NotBe(rawToken);
    }

    [Test]
    public void ActivationTokenGenerator_ComputeHash_WhenTokenIsBlank_ShouldThrow()
    {
        // Cenário: Hash de token vazio.
        // Objetivo: Garantir ArgumentException para entrada inválida.
        var act = () => new OpaqueTokenGenerator().ComputeHash(" ");

        act.Should().Throw<ArgumentException>();
    }

    [TestCase(16)]
    [TestCase(8)]
    [TestCase(3)]
    [TestCase(500)]
    public void TemporaryPasswordGenerator_Generate_ShouldAlwaysSatisfyPasswordPolicy(int requestedLength)
    {
        // Cenário: Geração repetida de senhas temporárias com vários comprimentos (inclusive fora dos limites).
        // Objetivo: Toda senha deve passar no PasswordValidator real (8–100, maiúscula, minúscula, dígito, especial, sem espaços).
        var validator = new PasswordValidator(NullValidationMessageService.Instance);
        var sut = new RandomPasswordGenerator();
        var expectedLength = Math.Clamp(requestedLength, 8, 100);

        for (var i = 0; i < 200; i++)
        {
            var password = sut.Generate(requestedLength);

            password.Length.Should().Be(expectedLength);
            validator.Validate(password).IsValid.Should().BeTrue($"'{password}' must satisfy the password policy");
        }
    }

    [Test]
    public void TemporaryPasswordGenerator_Generate_ShouldNotRepeatValues()
    {
        // Cenário: Duas gerações consecutivas.
        // Objetivo: Senhas distintas (entropia criptográfica).
        var sut = new RandomPasswordGenerator();

        sut.Generate(16).Should().NotBe(sut.Generate(16));
    }
}
