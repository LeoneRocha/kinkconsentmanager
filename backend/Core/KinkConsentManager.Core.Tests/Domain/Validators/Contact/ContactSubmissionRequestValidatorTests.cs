using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Contact;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;

namespace KinkConsentManager.Core.Tests.Domain.Validators.Contact;

[TestFixture]
public sealed class ContactSubmissionRequestValidatorTests
{
    private ContactSubmissionRequestValidator _sut = null!;

    [SetUp]
    public void SetUp()
    {
        var messages = new Mock<IValidationMessageService>();
        messages
            .Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<object[]>()))
            .Returns((string key, string fallback, object[] _) => key ?? fallback);
        _sut = new ContactSubmissionRequestValidator(messages.Object);
    }

    [Test]
    public void Validate_WhenAllTenCategoriesAreValid_ShouldSucceed()
    {
        // Cenário: Cada uma das 10 categorias válidas do enum com restante do payload íntegro.
        // Objetivo: Todas devem passar na validação.
        foreach (var category in Enum.GetValues<ContactSupportCategory>())
        {
            var result = _sut.Validate(CreateValidRequest() with { Category = category });
            result.IsValid.Should().BeTrue($"category {category} should be valid");
        }
    }

    [Test]
    public void Validate_WhenCategoryIsNullOrInvalidEnum_ShouldFail()
    {
        // Cenário: Categoria ausente (null) ou valor numérico fora do enum (99).
        // Objetivo: Rejeitar ambos com erro na propriedade Category.
        var nullResult = _sut.Validate(CreateValidRequest() with { Category = null });
        var invalidResult = _sut.Validate(CreateValidRequest() with { Category = (ContactSupportCategory)99 });

        nullResult.IsValid.Should().BeFalse();
        nullResult.Errors.Should().Contain(e => e.PropertyName == nameof(ContactSubmissionRequestDto.Category));
        invalidResult.IsValid.Should().BeFalse();
        invalidResult.Errors.Should().Contain(e => e.PropertyName == nameof(ContactSubmissionRequestDto.Category));
    }

    [Test]
    public void Validate_WhenSubjectViolatesLengthOrSingleLine_ShouldFail()
    {
        // Cenário: Assunto curto (<5), longo (>150) ou com \n / \r.
        // Objetivo: Rejeitar todos os casos.
        _sut.Validate(CreateValidRequest() with { Subject = "abcd" }).IsValid.Should().BeFalse();
        _sut.Validate(CreateValidRequest() with { Subject = new string('a', 151) }).IsValid.Should().BeFalse();
        _sut.Validate(CreateValidRequest() with { Subject = "Linha 1\nLinha 2" }).IsValid.Should().BeFalse();
        _sut.Validate(CreateValidRequest() with { Subject = "Linha 1\rLinha 2" }).IsValid.Should().BeFalse();
    }

    [Test]
    public void Validate_WhenSenderIdentityOrReplyEmailAreInvalid_ShouldFail()
    {
        // Cenário: Identidade acima de 120 chars ou multilinha; e-mail inválido ou > 254 chars; vazio permitido.
        // Objetivo: Aceitar opcionais vazios e rejeitar valores fora do contrato.
        _sut.Validate(CreateValidRequest() with { SenderIdentity = null, ReplyEmail = null }).IsValid.Should().BeTrue();
        _sut.Validate(CreateValidRequest() with { SenderIdentity = "", ReplyEmail = "" }).IsValid.Should().BeTrue();

        _sut.Validate(CreateValidRequest() with { SenderIdentity = new string('x', 121) }).IsValid.Should().BeFalse();
        _sut.Validate(CreateValidRequest() with { SenderIdentity = "nome\nfake" }).IsValid.Should().BeFalse();
        _sut.Validate(CreateValidRequest() with { ReplyEmail = "not-an-email" }).IsValid.Should().BeFalse();
        _sut.Validate(CreateValidRequest() with { ReplyEmail = new string('a', 250) + "@b.com" }).IsValid.Should().BeFalse();
    }

    // Mesma tabela de casos de contact-description-text.spec.ts (frontend).
    [TestCase("", 0)]
    [TestCase("   \r\n\t  ", 0)]
    [TestCase("  abc  ", 3)]
    [TestCase("a    b", 6)]
    [TestCase("a\r\nb", 3)]
    [TestCase("a\rb", 3)]
    [TestCase("a\u2028b", 3)]
    [TestCase("a\u0000\u0007\u0085b", 2)]
    [TestCase("\uFEFFabc\uFEFF", 3)]
    [TestCase("**###** [a](https://x.y) ---", 28)]
    [TestCase("![alt](u)", 9)]
    [TestCase("&<>\"'", 5)]
    [TestCase("ação 😈", 7)]
    public void Normalize_ShouldCountLikeTheScreen(string input, int expected)
    {
        // Cenário: Texto com espaços, quebras, controles, símbolos e emoji.
        // Objetivo: A contagem da API ser igual à da tela.
        ContactPlainText.Normalize(input).Length.Should().Be(expected);
    }

    [TestCase('#', 20, true)]
    [TestCase('#', 10_000, true)]
    [TestCase('#', 19, false)]
    [TestCase('#', 10_001, false)]
    public void Validate_WhenDescriptionIsOnlySymbols_ShouldUseTrimmedLength(char symbol, int length, bool expected)
    {
        // Cenário: Descrição só de símbolos nas bordas de 20 e 10.000, com espaços nas pontas.
        // Objetivo: Contar o texto aparado, sem descartar símbolos.
        var request = CreateValidRequest() with { DescriptionMarkdown = "  " + new string(symbol, length) + "  " };

        _sut.Validate(request).IsValid.Should().Be(expected);
    }

    [Test]
    public void Validate_WhenDescriptionIsTooLong_ShouldReturnOwnErrorCode()
    {
        // Cenário: Descrição com 10.001 caracteres.
        // Objetivo: Erro próprio de texto muito longo.
        var result = _sut.Validate(CreateValidRequest() with { DescriptionMarkdown = new string('z', 10_001) });

        result.Errors.Should().ContainSingle(e => e.ErrorCode == ContactErrorCodes.DescriptionTooLong);
    }

    [Test]
    public void Validate_WhenChallengeIsMissing_ShouldFailWithChallengeInvalidErrorCode()
    {
        // Cenário: Payload sem solução de desafio.
        // Objetivo: Retornar CONTACT_CHALLENGE_INVALID.
        var result = _sut.Validate(CreateValidRequest() with { Challenge = null });

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.ErrorCode == ContactErrorCodes.ChallengeInvalid);
    }

    private static ContactSubmissionRequestDto CreateValidRequest() =>
        new()
        {
            Category = ContactSupportCategory.Suggestion,
            Subject = "Sugestão de melhoria",
            SenderIdentity = "pessoa_teste",
            ReplyEmail = "pessoa@example.com",
            DescriptionMarkdown = "Esta é uma mensagem detalhada com mais de vinte caracteres visíveis.",
            Website = "",
            Challenge = new ContactChallengeSolutionDto
            {
                Algorithm = "SHA-256",
                Challenge = "abcdef",
                Salt = "012345",
                MaxNumber = 200_000,
                Number = 42,
                IssuedAtUtc = DateTimeOffset.UtcNow.AddSeconds(-5),
                ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(5),
                PepperVersion = 1,
                Signature = "sig"
            }
        };
}
