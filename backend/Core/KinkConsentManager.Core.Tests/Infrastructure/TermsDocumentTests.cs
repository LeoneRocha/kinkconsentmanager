using System.Text;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.DataSeed;
using KinkConsentManager.Core.Infrastructure.Repositories;
using KinkConsentManager.Core.Infrastructure.Terms;
using KinkConsentManager.Core.Service.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Service.Compression.DI;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class TermsDocumentTests
{
    private const string FirstJson = """{"b":"dois","a":"um"}""";
    private const string SecondJson = """{"a":"um","b":"dois"}""";

    private ServiceProvider _compressionProvider = null!;
    private ICompressionService _compression = null!;
    private KinkConsentManagerDbContext _db = null!;
    private TermsDocumentVersionRepository _repository = null!;

    [SetUp]
    public void SetUp()
    {
        _compressionProvider = new ServiceCollection().AddCompressionServices().BuildServiceProvider();
        _compression = _compressionProvider.GetRequiredService<ICompressionService>();
        var options = new DbContextOptionsBuilder<KinkConsentManagerDbContext>()
            .UseInMemoryDatabase($"TermsDocs_{Guid.NewGuid():N}")
            .Options;
        _db = new KinkConsentManagerDbContext(options);
        _repository = new TermsDocumentVersionRepository(
            new KinkConsentManagerDbContextScope(_db, options: options),
            NullAppLogger.Instance);
    }

    [TearDown]
    public void TearDown()
    {
        _db.Dispose();
        _compressionProvider.Dispose();
    }

    [Test]
    public async Task SeedAsync_WhenEmbeddedSnapshotsAreLoaded_ShouldStoreThreeLanguagesOfEachVersionWithItsPublishedDate()
    {
        // Cenário: Carga inicial com as cópias embutidas no assembly (1.0.0 e 1.1.0 em pt-BR, en-US e es-ES).
        // Objetivo: Seis linhas gravadas, hash igual ao do arquivo, data nula na 1.0.0 e a data do catálogo na 1.1.0, com leitura devolvendo o texto canônico.
        var seeder = CreateSeeder(new EmbeddedTermsSnapshotCatalog(), ECompressionType.Zstd);
        var service = CreateService();

        var inserted = await seeder.SeedAsync();

        var rows = await _db.TermsDocumentVersions.AsNoTracking().ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            inserted.Should().Be(6);
            rows.Where(r => r.ConsentVersion == TermsConsentVersionType.V1_0_0).Select(r => r.Language)
                .Should().BeEquivalentTo(TermsLanguages.Supported);
            rows.Where(r => r.ConsentVersion == TermsConsentVersionType.V1_1_0).Select(r => r.Language)
                .Should().BeEquivalentTo(TermsLanguages.Supported);
            rows.Where(r => r.ConsentVersion == TermsConsentVersionType.V1_0_0)
                .Should().OnlyContain(r => r.PublishedAtUtc == null);
            rows.Where(r => r.ConsentVersion == TermsConsentVersionType.V1_1_0)
                .Should().OnlyContain(r => r.PublishedAtUtc == TermsVersions.GetPublishedAtUtc(TermsConsentVersionType.V1_1_0));
            rows.Should().OnlyContain(r => r.CompressionAlgorithm == ECompressionType.Zstd);
        }

        foreach (var snapshot in new EmbeddedTermsSnapshotCatalog().GetSnapshots())
        {
            var document = await service.GetAsync(snapshot.ConsentVersion, snapshot.Language);
            document.Should().NotBeNull();
            document!.ContentSha256.Should().Be(TermsContentCanonicalizer.ComputeSha256Hex(snapshot.Json));
            document.CanonicalText.Should().Be(TermsContentCanonicalizer.Canonicalize(snapshot.Json));
        }
    }

    [Test]
    public async Task SeedAsync_WhenRunTwice_ShouldBeIdempotent()
    {
        // Cenário: A carga roda em duas subidas seguidas da API.
        // Objetivo: A segunda não insere nada nem altera as linhas existentes.
        var seeder = CreateSeeder(new EmbeddedTermsSnapshotCatalog(), ECompressionType.Zstd);
        await seeder.SeedAsync();
        var before = await _db.TermsDocumentVersions.AsNoTracking().OrderBy(r => r.Id).ToListAsync();

        var secondInserted = await seeder.SeedAsync();

        var after = await _db.TermsDocumentVersions.AsNoTracking().OrderBy(r => r.Id).ToListAsync();
        using (Assert.EnterMultipleScope())
        {
            secondInserted.Should().Be(0);
            after.Should().HaveCount(6);
            after.Select(r => (r.Id, r.ContentSha256, r.UpdatedAt)).Should().Equal(before.Select(r => (r.Id, r.ContentSha256, r.UpdatedAt)));
        }
    }

    [Test]
    public async Task SeedAsync_WhenStoredHashDiffers_ShouldThrowConflictAndKeepStoredRowUntouched()
    {
        // Cenário: Já existe a versão 1.0.0 pt-BR gravada, mas o arquivo embutido agora tem outro texto.
        // Objetivo: Falha com erro claro (sem o texto dos Termos na mensagem) e nunca sobrescreve a linha gravada.
        await CreateSeeder(CatalogOf(FirstJson), ECompressionType.Zstd).SeedAsync();
        var original = await _db.TermsDocumentVersions.AsNoTracking().SingleAsync();

        var act = async () => await CreateSeeder(CatalogOf("""{"a":"texto editado"}"""), ECompressionType.Zstd).SeedAsync();

        var exception = (await act.Should().ThrowAsync<TermsDocumentConflictException>()).Which;
        var stored = await _db.TermsDocumentVersions.AsNoTracking().SingleAsync();
        using (Assert.EnterMultipleScope())
        {
            exception.Message.Should().Contain("pt-BR").And.Contain(original.ContentSha256).And.NotContain("texto editado");
            stored.ContentSha256.Should().Be(original.ContentSha256);
            stored.ContentCompressed.Should().Equal(original.ContentCompressed);
        }
    }

    [Test]
    public async Task SeedAsync_WhenSnapshotOnlyReordersKeys_ShouldNotConflict()
    {
        // Cenário: O arquivo embutido só mudou a ordem das chaves em relação ao gravado.
        // Objetivo: O hash canônico é o mesmo, então a carga não conflita nem insere de novo.
        await CreateSeeder(CatalogOf(FirstJson), ECompressionType.Zstd).SeedAsync();

        var inserted = await CreateSeeder(CatalogOf(SecondJson), ECompressionType.Zstd).SeedAsync();

        inserted.Should().Be(0);
    }

    [TestCase(ECompressionType.Zstd)]
    [TestCase(ECompressionType.GZip)]
    [TestCase(ECompressionType.Brotli)]
    [TestCase(ECompressionType.None)]
    public async Task GetAsync_WhenSeededWithAlgorithm_ShouldRoundTripCanonicalText(ECompressionType algorithm)
    {
        // Cenário: Texto gravado com cada algoritmo suportado (inclusive sem compressão).
        // Objetivo: A leitura devolve exatamente o texto canônico e o tamanho gravado confere.
        await CreateSeeder(CatalogOf(FirstJson), algorithm).SeedAsync();

        var document = await CreateService().GetAsync(TermsConsentVersionType.V1_0_0, "pt-BR");
        var row = await _db.TermsDocumentVersions.AsNoTracking().SingleAsync();

        using (Assert.EnterMultipleScope())
        {
            document!.CanonicalText.Should().Be("""{"a":"um","b":"dois"}""");
            row.CompressionAlgorithm.Should().Be(algorithm);
            row.ContentLength.Should().Be(Encoding.UTF8.GetByteCount(document.CanonicalText));
        }
    }

    [Test]
    public async Task GetAsync_WhenRowAlgorithmDiffersFromGlobalConfiguration_ShouldDecompressWithRowAlgorithm()
    {
        // Cenário: A linha foi gravada com Brotli e o algoritmo global da aplicação hoje é Zstd.
        // Objetivo: A leitura usa o algoritmo gravado na linha e devolve o texto correto.
        var canonical = TermsContentCanonicalizer.Canonicalize(FirstJson);
        var plain = Encoding.UTF8.GetBytes(canonical);
        _db.TermsDocumentVersions.Add(new TermsDocumentVersion
        {
            ConsentVersion = TermsConsentVersionType.V1_0_0,
            Language = "en-US",
            ContentSha256 = TermsContentCanonicalizer.ComputeSha256Hex(canonical),
            ContentCompressed = _compression.Compress(plain, ECompressionType.Brotli, System.IO.Compression.CompressionLevel.Optimal),
            CompressionAlgorithm = ECompressionType.Brotli,
            ContentLength = plain.Length
        });
        await _db.SaveChangesAsync();
        ProfileJsonPayloadSerializerGlobalIsZstd();

        var document = await CreateService().GetAsync(TermsConsentVersionType.V1_0_0, "en-US");

        document!.CanonicalText.Should().Be(canonical);
    }

    [Test]
    public async Task GetAsync_WhenStoredContentDoesNotMatchHash_ShouldThrowInvalidData()
    {
        // Cenário: A linha foi adulterada: o conteúdo não bate com o hash gravado.
        // Objetivo: A leitura falha em vez de devolver texto sem prova.
        await CreateSeeder(CatalogOf(FirstJson), ECompressionType.None).SeedAsync();
        var row = await _db.TermsDocumentVersions.SingleAsync();
        row.ContentCompressed = Encoding.UTF8.GetBytes("""{"a":"outro"}""");
        await _db.SaveChangesAsync();

        var act = async () => await CreateService().GetAsync(TermsConsentVersionType.V1_0_0, "pt-BR");

        await act.Should().ThrowAsync<InvalidDataException>();
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("fr-FR")]
    public async Task ResolveEvidenceAsync_WhenLanguageIsMissingOrUnsupported_ShouldReturnNull(string? language)
    {
        // Cenário: Cliente não envia o idioma ou envia um não suportado, com os textos já carregados.
        // Objetivo: Nenhuma evidência (idioma e hash nulos): nunca se presume o idioma.
        await CreateSeeder(new EmbeddedTermsSnapshotCatalog(), ECompressionType.Zstd).SeedAsync();

        var evidence = await CreateService().ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, language);

        evidence.Should().BeNull();
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenLanguageIsSupported_ShouldReturnLanguageAndStoredHash()
    {
        // Cenário: Cliente informa en-us (caixa diferente) e o texto está gravado.
        // Objetivo: Devolve o idioma canônico e o hash gravado, com data de publicação nula.
        await CreateSeeder(new EmbeddedTermsSnapshotCatalog(), ECompressionType.Zstd).SeedAsync();
        var expected = (await _db.TermsDocumentVersions.AsNoTracking()
            .SingleAsync(r => r.Language == "en-US" && r.ConsentVersion == TermsConsentVersionType.V1_0_0)).ContentSha256;

        var evidence = await CreateService().ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "en-us");

        evidence.Should().Be(new TermsAcceptanceEvidence("en-US", expected, null));
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenVersionIs110_ShouldReturnHashAndPublishedDateOfThatVersion()
    {
        // Cenário: Aceite da versão 1.1.0 com o texto já gravado.
        // Objetivo: A evidência traz o hash do texto 1.1.0 (não o da 1.0.0) e a data de publicação do catálogo.
        await CreateSeeder(new EmbeddedTermsSnapshotCatalog(), ECompressionType.Zstd).SeedAsync();
        var expected = (await _db.TermsDocumentVersions.AsNoTracking()
            .SingleAsync(r => r.Language == "pt-BR" && r.ConsentVersion == TermsConsentVersionType.V1_1_0)).ContentSha256;

        var evidence = await CreateService().ResolveEvidenceAsync(TermsConsentVersionType.V1_1_0, "pt-BR");

        evidence.Should().Be(new TermsAcceptanceEvidence(
            "pt-BR", expected, new DateTime(2026, 12, 19, 0, 0, 0, DateTimeKind.Utc)));
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenTextIsNotStored_ShouldReturnNull()
    {
        // Cenário: Idioma suportado, mas a carga inicial ainda não gravou o texto.
        // Objetivo: Sem evidência e sem falhar (o aceite não é recusado).
        var evidence = await CreateService().ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "pt-BR");

        evidence.Should().BeNull();
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenRowIsMissing_ShouldUseEmbeddedSnapshotForHashAndDate()
    {
        // Cenário: Idioma suportado, mas a carga inicial ainda não gravou a linha no banco.
        // Objetivo: A evidência vem do texto embutido (hash do arquivo e data do catálogo), nunca nula nem inventada.
        var catalog = new EmbeddedTermsSnapshotCatalog();
        var snapshot = catalog.GetSnapshots().Single(s => s.ConsentVersion == TermsConsentVersionType.V1_1_0 && s.Language == "pt-BR");

        var evidence = await CreateService(catalog).ResolveEvidenceAsync(TermsConsentVersionType.V1_1_0, "pt-br");

        evidence.Should().Be(new TermsAcceptanceEvidence(
            "pt-BR",
            TermsContentCanonicalizer.ComputeSha256Hex(snapshot.Json),
            new DateTime(2026, 12, 19, 0, 0, 0, DateTimeKind.Utc)));
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenRepositoryFailsAndSnapshotExists_ShouldUseEmbeddedSnapshot()
    {
        // Cenário: A consulta ao banco falha (ex.: migration pendente) e há cópia embutida.
        // Objetivo: A evidência usa o texto embutido em vez de gravar o aceite sem prova.
        var repository = new Mock<KinkConsentManager.Core.Domain.Interfaces.Repositories.ITermsDocumentVersionRepository>();
        repository
            .Setup(r => r.GetAsync(It.IsAny<TermsConsentType>(), It.IsAny<TermsConsentVersionType>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("db down"));
        var catalog = new EmbeddedTermsSnapshotCatalog();
        var service = new TermsDocumentService(repository.Object, _compression, NullAppLogger.Instance, catalog);

        var evidence = await service.ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "en-US");

        evidence.Should().NotBeNull();
        evidence!.ContentSha256.Should().Be(TermsContentCanonicalizer.ComputeSha256Hex(
            catalog.GetSnapshots().Single(s => s.ConsentVersion == TermsConsentVersionType.V1_0_0 && s.Language == "en-US").Json));
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenStoredHashDiffersFromEmbedded_ShouldUseEmbeddedHashAndNeverTouchDatabase()
    {
        // Cenário: A linha gravada tem hash diferente do texto embutido (que é o exibido).
        // Objetivo: A evidência usa o hash embutido; a linha do banco continua exatamente como estava.
        await CreateSeeder(CatalogOf(FirstJson), ECompressionType.Zstd).SeedAsync();
        var stored = await _db.TermsDocumentVersions.AsNoTracking().SingleAsync();
        var embedded = new EmbeddedTermsSnapshotCatalog();
        var embeddedHash = TermsContentCanonicalizer.ComputeSha256Hex(
            embedded.GetSnapshots().Single(s => s.ConsentVersion == TermsConsentVersionType.V1_0_0 && s.Language == "pt-BR").Json);

        var evidence = await CreateService(embedded).ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "pt-BR");

        var after = await _db.TermsDocumentVersions.AsNoTracking().SingleAsync();
        using (Assert.EnterMultipleScope())
        {
            stored.ContentSha256.Should().NotBe(embeddedHash);
            evidence!.ContentSha256.Should().Be(embeddedHash);
            after.ContentSha256.Should().Be(stored.ContentSha256);
            after.ContentCompressed.Should().Equal(stored.ContentCompressed);
        }
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenLanguageIsMissingEvenWithSnapshots_ShouldReturnNull()
    {
        // Cenário: Sem idioma, mesmo com cópias embutidas disponíveis.
        // Objetivo: Nulo: nunca se presume o idioma.
        var evidence = await CreateService(new EmbeddedTermsSnapshotCatalog())
            .ResolveEvidenceAsync(TermsConsentVersionType.V1_1_0, null);

        evidence.Should().BeNull();
    }

    [Test]
    public async Task ResolveEvidenceAsync_WhenRepositoryFails_ShouldReturnNullInsteadOfThrowing()
    {
        // Cenário: A consulta ao banco falha (ex.: migration pendente).
        // Objetivo: O aceite não é recusado: devolve nulo.
        var repository = new Mock<KinkConsentManager.Core.Domain.Interfaces.Repositories.ITermsDocumentVersionRepository>();
        repository
            .Setup(r => r.GetAsync(It.IsAny<TermsConsentType>(), It.IsAny<TermsConsentVersionType>(), It.IsAny<string>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("db down"));
        var service = new TermsDocumentService(repository.Object, _compression, NullAppLogger.Instance);

        var evidence = await service.ResolveEvidenceAsync(TermsConsentVersionType.V1_0_0, "pt-BR");

        evidence.Should().BeNull();
    }

    [Test]
    public void EmbeddedCatalog_ShouldExposeVersions100And110InThreeLanguages()
    {
        // Cenário: Recursos embutidos do assembly.
        // Objetivo: Há exatamente as cópias 1.0.0 e 1.1.0 de pt-BR, en-US e es-ES, com JSON não vazio.
        var snapshots = new EmbeddedTermsSnapshotCatalog().GetSnapshots();

        using (Assert.EnterMultipleScope())
        {
            snapshots.Should().HaveCount(6);
            foreach (var version in new[] { TermsConsentVersionType.V1_0_0, TermsConsentVersionType.V1_1_0 })
            {
                snapshots.Where(s => s.ConsentVersion == version).Select(s => s.Language)
                    .Should().BeEquivalentTo(TermsLanguages.Supported);
            }

            snapshots.Should().OnlyContain(s => s.Json.Length > 100);
        }
    }

    private static void ProfileJsonPayloadSerializerGlobalIsZstd() =>
        KinkConsentManager.Core.Domain.Models.ProfileJsonPayloadSerializer.Configure(
            new ApplicationCompressionOptions { Algorithm = ECompressionType.Zstd });

    private static ITermsSnapshotCatalog CatalogOf(string json)
    {
        var catalog = new Mock<ITermsSnapshotCatalog>();
        catalog
            .Setup(c => c.GetSnapshots())
            .Returns([new TermsSnapshot(TermsConsentVersionType.V1_0_0, "pt-BR", json)]);
        return catalog.Object;
    }

    private TermsDocumentSeeder CreateSeeder(ITermsSnapshotCatalog catalog, ECompressionType algorithm) =>
        new(
            catalog,
            _repository,
            _compression,
            Options.Create(new ApplicationCompressionOptions { Algorithm = algorithm }),
            NullAppLogger.Instance);

    private TermsDocumentService CreateService(ITermsSnapshotCatalog? catalog = null) =>
        new(_repository, _compression, NullAppLogger.Instance, catalog);
}
