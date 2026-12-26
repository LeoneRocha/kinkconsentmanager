using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed class ContactChallengeServiceTests
{
    private static readonly DateTimeOffset BaseTime = new(2026, 12, 26, 18, 0, 0, TimeSpan.Zero);
    private Mock<IIdentifierHasher> _hasherMock = null!;
    private TestTimeProvider _clock = null!;
    private ContactChallengeService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _clock = new TestTimeProvider(BaseTime);
        _hasherMock = new Mock<IIdentifierHasher>();
        _hasherMock.SetupGet(h => h.CurrentVersion).Returns(1);
        _hasherMock.SetupGet(h => h.AvailableVersions).Returns([1]);
        _hasherMock
            .Setup(h => h.Compute(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<int>()))
            .Returns((string purpose, string value, int version) =>
                Convert.ToHexStringLower(System.Security.Cryptography.SHA256.HashData(
                    System.Text.Encoding.UTF8.GetBytes($"{purpose}:{version}:{value}"))));

        _sut = new ContactChallengeService(
            _hasherMock.Object,
            Options.Create(new ContactSupportOptions
            {
                ChallengeMaxNumber = 100,
                ChallengeTtlSeconds = 300,
                MinSubmitElapsedSeconds = 3
            }),
            _clock);
    }

    [Test]
    public void Validate_WhenSolvedAfterMinimumElapsedTime_ShouldReturnValid()
    {
        // Cenário: Desafio emitido, resolvido e enviado após 5 segundos (acima do mínimo de 3 s).
        // Objetivo: Retornar ContactChallengeValidationStatus.Valid.
        var issued = _sut.Issue();
        var solution = Solve(issued);
        _clock.Advance(TimeSpan.FromSeconds(5));

        var status = _sut.Validate(solution);

        status.Should().Be(ContactChallengeValidationStatus.Valid);
    }

    [Test]
    public void Validate_WhenSubmittedBeforeMinimumElapsedTime_ShouldReturnTooFast()
    {
        // Cenário: Desafio resolvido e enviado após apenas 1 segundo.
        // Objetivo: Retornar TooFast.
        var issued = _sut.Issue();
        var solution = Solve(issued);
        _clock.Advance(TimeSpan.FromSeconds(1));

        var status = _sut.Validate(solution);

        status.Should().Be(ContactChallengeValidationStatus.TooFast);
    }

    [Test]
    public void Validate_WhenExpired_ShouldReturnExpired()
    {
        // Cenário: Desafio resolvido mas enviado após os 300 segundos de validade.
        // Objetivo: Retornar Expired.
        var issued = _sut.Issue();
        var solution = Solve(issued);
        _clock.Advance(TimeSpan.FromSeconds(301));

        var status = _sut.Validate(solution);

        status.Should().Be(ContactChallengeValidationStatus.Expired);
    }

    [Test]
    public void Validate_WhenAnyFieldIsTampered_ShouldReturnInvalid()
    {
        // Cenário: Adulteração individual de cada campo coberto pela assinatura HMAC.
        // Objetivo: Todas as variantes retornam Invalid.
        var issued = _sut.Issue();
        var valid = Solve(issued);
        _clock.Advance(TimeSpan.FromSeconds(5));

        _sut.Validate(valid with { Algorithm = "MD5" }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { Salt = "deadbeef" }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { Challenge = "0000" }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { MaxNumber = valid.MaxNumber + 1 }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { IssuedAtUtc = valid.IssuedAtUtc.AddSeconds(-1) }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { ExpiresAtUtc = valid.ExpiresAtUtc.AddSeconds(1) }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { PepperVersion = 99 }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { Signature = "tampered" }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { Number = 0 }).Should().Be(ContactChallengeValidationStatus.Invalid);
        _sut.Validate(valid with { Number = valid.MaxNumber + 1 }).Should().Be(ContactChallengeValidationStatus.Invalid);
    }

    [Test]
    public void Validate_WhenNumberIsWrong_ShouldReturnInvalid()
    {
        // Cenário: Assinatura válida mas número incorreto.
        // Objetivo: Retornar Invalid.
        var issued = _sut.Issue();
        var valid = Solve(issued);
        var wrongNumber = valid.Number == 1 ? 2 : 1;
        _clock.Advance(TimeSpan.FromSeconds(5));

        var status = _sut.Validate(valid with { Number = wrongNumber });

        status.Should().Be(ContactChallengeValidationStatus.Invalid);
    }

    private static ContactChallengeSolutionDto Solve(ContactChallengeResponseDto challenge)
    {
        for (var n = 1; n <= challenge.MaxNumber; n++)
        {
            if (ContactChallengeService.ComputeChallengeHash(challenge.Salt, n) == challenge.Challenge)
            {
                return new ContactChallengeSolutionDto
                {
                    Algorithm = challenge.Algorithm,
                    Challenge = challenge.Challenge,
                    Salt = challenge.Salt,
                    MaxNumber = challenge.MaxNumber,
                    Number = n,
                    IssuedAtUtc = challenge.IssuedAtUtc,
                    ExpiresAtUtc = challenge.ExpiresAtUtc,
                    PepperVersion = challenge.PepperVersion,
                    Signature = challenge.Signature
                };
            }
        }

        throw new InvalidOperationException("Failed to solve test challenge.");
    }
}
