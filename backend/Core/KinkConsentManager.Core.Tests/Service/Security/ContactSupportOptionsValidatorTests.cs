using KinkConsentManager.Core.Domain.Options;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed class ContactSupportOptionsValidatorTests
{
    [TestCase(0, false)]
    [TestCase(1, true)]
    [TestCase(10, true)]
    public void Validate_WhenOriginHourlyLimitVaries_ShouldRequireAtLeastOne(int limit, bool expected)
    {
        // Cenário: Teto por origem configurado com valores de borda.
        // Objetivo: Impedir inicialização com teto menor que 1.
        var sut = new ContactSupportOptionsValidator();

        var result = sut.Validate(null, new ContactSupportOptions { OriginHourlyLimit = limit });

        result.Succeeded.Should().Be(expected);
    }

    [Test]
    public void Validate_WhenImagesAreLeftAtDefault_ShouldBeDisabledAndValid()
    {
        // Cenário: Opções sem configuração de imagens.
        // Objetivo: Imagens desativadas por padrão e inicialização válida.
        var options = new ContactSupportOptions();

        options.Images.Enabled.Should().BeFalse();
        new ContactSupportOptionsValidator().Validate(null, options).Succeeded.Should().BeTrue();
    }

    [Test]
    public void Validate_WhenImagesAreEnabled_ShouldFailWithExplanation()
    {
        // Cenário: ContactSupport:Images:Enabled = true sem entrega de imagem no Hub.
        // Objetivo: Impedir a inicialização com mensagem clara.
        var options = new ContactSupportOptions { Images = new ContactImageOptions { Enabled = true } };

        var result = new ContactSupportOptionsValidator().Validate(null, options);

        result.Failed.Should().BeTrue();
        result.FailureMessage.Should().Contain("Images:Enabled must be false");
    }
}
