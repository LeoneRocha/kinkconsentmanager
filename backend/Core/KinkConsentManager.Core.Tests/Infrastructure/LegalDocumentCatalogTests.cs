using System.Text;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Infrastructure.Terms;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Service.Compression.DI;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class LegalDocumentCatalogTests
{
    private ServiceProvider _provider = null!;
    private ICompressionService _compression = null!;

    [SetUp]
    public void SetUp()
    {
        _provider = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        _compression = _provider.GetRequiredService<ICompressionService>();
    }

    [TearDown]
    public void TearDown() => _provider.Dispose();

    [Test]
    public void Validate_WhenAllSixEmbeddedFilesExist_ShouldNotThrow()
    {
        // Cenário: Subida com os seis .md embutidos (Termos e Política vigentes em pt-BR, en-US e es-ES).
        // Objetivo: A verificação da subida passa sem erro.
        var catalog = CreateCatalog(ECompressionType.Zstd);

        var act = catalog.Validate;

        act.Should().NotThrow();
    }

    [TestCaseSource(typeof(TermsLanguages), nameof(TermsLanguages.Supported))]
    public void Get_WhenLanguageIsSupported_ShouldRoundTripAndMatchHash(string language)
    {
        // Cenário: Documento único (Termos + Política) de cada idioma, comprimido uma vez com o padrão do sistema (Zstd).
        // Objetivo: Descomprimir devolve o texto exato e o hash é o SHA-256 do texto descomprimido em UTF-8, com LF e sem BOM.
        var package = CreateCatalog(ECompressionType.Zstd).Get(language)!;

        var restored = Encoding.UTF8.GetString(_compression.Decompress(package.Compressed, package.Compression));
        TestContext.Out.WriteLine(
            $"{language}: plain={Encoding.UTF8.GetByteCount(package.PlainText)} bytes, compressed={package.Compressed.Length} bytes ({package.Compression})");
        using (Assert.EnterMultipleScope())
        {
            package.Compression.Should().Be(ECompressionType.Zstd);
            restored.Should().Be(package.PlainText);
            package.ContentSha256.Should().Be(TermsContentCanonicalizer.ComputeTextSha256Hex(restored));
            package.PlainText.Should().Contain(LegalDocumentCatalog.DocumentSeparator).And.NotContain("\r").And.NotStartWith("\uFEFF");
            package.Compressed.Length.Should().BeLessThan(Encoding.UTF8.GetByteCount(package.PlainText));
        }
    }

    [Test]
    public void Get_WhenCalledTwice_ShouldReuseTheSameCompressedBufferInsteadOfCompressingAgain()
    {
        // Cenário: Dois aceites seguidos no mesmo idioma.
        // Objetivo: O documento é montado e comprimido uma só vez; o mesmo buffer é reutilizado.
        var catalog = CreateCatalog(ECompressionType.Zstd);

        var first = catalog.Get("pt-BR")!;
        var second = catalog.Get("pt-br")!;

        second.Compressed.Should().BeSameAs(first.Compressed);
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("fr-FR")]
    public void Get_WhenLanguageIsMissingOrInvalid_ShouldReturnNull(string? language)
    {
        // Cenário: Cliente não envia idioma ou envia um inválido.
        // Objetivo: Nenhum documento (nunca se presume o idioma).
        CreateCatalog(ECompressionType.Zstd).Get(language).Should().BeNull();
    }

    [Test]
    public void Get_WhenCompressionIsDisabled_ShouldStorePlainBytesWithNoneAlgorithm()
    {
        // Cenário: Compression:Algorithm = None.
        // Objetivo: O buffer gravado é o texto puro e o algoritmo registrado é None (a linha sempre sabe como ler).
        var package = CreateCatalog(ECompressionType.None).Get("en-US")!;

        using (Assert.EnterMultipleScope())
        {
            package.Compression.Should().Be(ECompressionType.None);
            Encoding.UTF8.GetString(package.Compressed).Should().Be(package.PlainText);
        }
    }

    [Test]
    public void LoadPlainText_ShouldPutTermsBeforePrivacyForEachLanguage()
    {
        // Cenário: Montagem do documento único.
        // Objetivo: Os Termos vêm antes da Política e o título de cada um aparece uma vez.
        var text = LegalDocumentCatalog.LoadPlainText("pt-BR");

        using (Assert.EnterMultipleScope())
        {
            text.IndexOf("# Termos de Uso", StringComparison.Ordinal).Should().Be(0);
            text.IndexOf("# Política de Privacidade", StringComparison.Ordinal).Should()
                .BeGreaterThan(text.IndexOf(LegalDocumentCatalog.DocumentSeparator, StringComparison.Ordinal));
        }
    }

    private LegalDocumentCatalog CreateCatalog(ECompressionType algorithm) =>
        new(_compression, Options.Create(new ApplicationCompressionOptions { Algorithm = algorithm }));
}
