using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Terms;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class TermsStartupCheckTests
{
    [Test]
    public async Task StartAsync_WhenDocumentsAreComplete_ShouldLogEffectiveVersionsAndValidateOnce()
    {
        // Cenário: Subida da API com os seis .md embutidos disponíveis.
        // Objetivo: Registra as versões efetivas dos Termos e valida o catálogo sem falhar.
        var catalog = new Mock<ILegalDocumentCatalog>();
        var logger = new Mock<IAppLogger>();
        var check = new TermsStartupCheck(catalog.Object, Options.Create(new TermsOfUseOptions()), logger.Object);

        await check.StartAsync(CancellationToken.None);

        catalog.Verify(c => c.Validate(), Times.Once);
        logger.Verify(
            l => l.LogInfo(It.Is<string>(m => m.StartsWith("Terms of Use effective versions", StringComparison.Ordinal)), It.IsAny<object[]>()),
            Times.Once);
    }

    [Test]
    public async Task StartAsync_WhenAnEmbeddedDocumentIsMissing_ShouldFailWithTheClearMessage()
    {
        // Cenário: Falta um dos seis .md embutidos no assembly.
        // Objetivo: A subida falha com a mensagem que lista o arquivo ausente e como gerá-lo.
        var catalog = new Mock<ILegalDocumentCatalog>();
        catalog.Setup(c => c.Validate()).Throws(new InvalidOperationException("Embedded legal documents are missing: LegalDocuments/terms.pt-BR.md."));
        var check = new TermsStartupCheck(catalog.Object, Options.Create(new TermsOfUseOptions()), Mock.Of<IAppLogger>());

        var act = async () => await check.StartAsync(CancellationToken.None);

        (await act.Should().ThrowAsync<InvalidOperationException>()).Which.Message.Should().Contain("terms.pt-BR.md");
    }
}
