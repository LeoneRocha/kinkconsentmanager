using System.Text;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Repositories;
using KinkConsentManager.Core.Infrastructure.Terms;
using KinkConsentManager.Core.Service.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Service.Compression.DI;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class TermsDocumentServiceTests
{
    private ServiceProvider _provider = null!;
    private ICompressionService _compression = null!;
    private KinkConsentManagerDbContext _db = null!;
    private LegalDocumentCatalog _catalog = null!;
    private TermsDocumentService _service = null!;
    private UserKinkAcceptedTermRepository _repository = null!;

    [SetUp]
    public void SetUp()
    {
        _provider = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        _compression = _provider.GetRequiredService<ICompressionService>();
        _catalog = new LegalDocumentCatalog(
            _compression, Options.Create(new ApplicationCompressionOptions { Algorithm = ECompressionType.Zstd }));
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"TermsDocService_{Guid.NewGuid():N}")
            .Options;
        _db = new KinkConsentManagerDbContext(options);
        _repository = new UserKinkAcceptedTermRepository(
            new KinkConsentManagerDbContextScope(_db, options: options), NullAppLogger.Instance);
        _service = new TermsDocumentService(_catalog, _repository, _compression);
    }

    [TearDown]
    public void TearDown()
    {
        _db.Dispose();
        _provider.Dispose();
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("fr-FR")]
    public async Task ResolveEvidenceAsync_WhenLanguageIsMissingOrInvalid_ShouldReturnNull(string? language)
    {
        // Cenário: Cliente não envia o idioma ou envia um não suportado.
        // Objetivo: Nenhuma evidência: idioma, conteúdo, algoritmo e hash nulos; nunca se presume o idioma.
        var evidence = await _service.ResolveEvidenceAsync(TermsVersions.Latest, language);

        evidence.Should().BeNull();
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenVersionIsNotTheOneOfTheEmbeddedDocuments_ShouldReturnNull()
    {
        // Cenário: Aceite da 1.0.0 quando os .md embutidos são os textos vigentes (1.1.0).
        // Objetivo: Sem conteúdo nem hash: o texto apresentado não seria o desta versão, e isso nunca é presumido.
        var evidence = await _service.ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "pt-BR");

        evidence.Should().BeNull();
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenLanguageIsSupported_ShouldReturnHashDateAndCompressedContent()
    {
        // Cenário: Cliente informa en-us (caixa diferente) para a versão vigente.
        // Objetivo: Evidência com idioma canônico, hash do documento único, data de publicação da versão e o conteúdo comprimido do catálogo.
        var package = _catalog.Get("en-US")!;

        var evidence = await _service.ResolveEvidenceAsync(TermsVersions.Latest, "en-us");

        using (Assert.EnterMultipleScope())
        {
            evidence!.Language.Should().Be("en-US");
            evidence.ContentSha256.Should().Be(package.ContentSha256);
            evidence.PublishedAtUtc.Should().Be(TermsVersions.GetPublishedAtUtc(TermsVersions.Latest));
            evidence.ContentCompressed.Should().BeSameAs(package.Compressed);
            evidence.Compression.Should().Be(ECompressionType.Zstd);
        }
    }

    [TestCaseSource(typeof(TermsLanguages), nameof(TermsLanguages.Supported))]
    public async Task ReadAcceptedContentAsync_WhenAcceptedInEachLanguage_ShouldRoundTripTheDocument(string language)
    {
        // Cenário: Aceite gravado com o conteúdo comprimido do idioma e depois lido pelo serviço interno.
        // Objetivo: Ida e volta idêntica ao documento apresentado, conferida pelo hash gravado na linha.
        var id = await SaveAcceptedTermAsync(language, tamper: false);

        var text = await _service.ReadAcceptedContentAsync(id);

        text.Should().Be(_catalog.Get(language)!.PlainText);
    }

    [Test]
    public async Task ReadAcceptedContentAsync_WhenHashDoesNotMatch_ShouldThrowInvalidData()
    {
        // Cenário: A linha foi adulterada: o conteúdo não bate com o hash gravado.
        // Objetivo: A leitura falha em vez de devolver texto sem prova.
        var id = await SaveAcceptedTermAsync("pt-BR", tamper: true);

        var act = async () => await _service.ReadAcceptedContentAsync(id);

        await act.Should().ThrowAsync<InvalidDataException>();
    }

    [Test]
    public async Task ReadAcceptedContentAsync_WhenRowHasNoContentOrDoesNotExist_ShouldReturnNull()
    {
        // Cenário: Linha antiga (sem conteúdo) e identificador inexistente.
        // Objetivo: Nulo nos dois casos, sem erro.
        var user = new UserKink { PasswordHash = "$2a$11$x", IsActive = true };
        user.SetLogin("Old_Row");
        _db.UserKinks.Add(user);
        await _db.SaveChangesAsync();
        var old = new UserKinkAcceptedTerm { UserKinkId = user.Id, AcceptedAtUtc = DateTime.UtcNow };
        _db.UserKinkAcceptedTerms.Add(old);
        await _db.SaveChangesAsync();
        _db.ChangeTracker.Clear();

        using (Assert.EnterMultipleScope())
        {
            (await _service.ReadAcceptedContentAsync(old.Id)).Should().BeNull();
            (await _service.ReadAcceptedContentAsync(987654)).Should().BeNull();
        }
    }

    private async Task<long> SaveAcceptedTermAsync(string language, bool tamper)
    {
        var user = new UserKink { PasswordHash = "$2a$11$x", IsActive = true };
        user.SetLogin($"Doc_{language}_{Guid.NewGuid():N}"[..20]);
        _db.UserKinks.Add(user);
        await _db.SaveChangesAsync();

        var evidence = (await _service.ResolveEvidenceAsync(TermsVersions.Latest, language))!;
        var compressed = tamper
            ? _compression.Compress(Encoding.UTF8.GetBytes("outro texto"), ECompressionType.Zstd, System.IO.Compression.CompressionLevel.Optimal)
            : evidence.ContentCompressed;
        var term = new UserKinkAcceptedTerm
        {
            UserKinkId = user.Id,
            ConsentVersion = TermsVersions.Latest,
            AcceptedAtUtc = DateTime.UtcNow,
            TermsLanguage = evidence.Language,
            TermsContentSha256 = evidence.ContentSha256,
            Content = new UserKinkAcceptedTermContent
            {
                AcceptedContentCompressed = compressed,
                AcceptedContentCompression = evidence.Compression
            }
        };
        _db.UserKinkAcceptedTerms.Add(term);
        await _db.SaveChangesAsync();
        _db.ChangeTracker.Clear();
        return term.Id;
    }
}
