using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Security;
using KinkConsentManager.Core.Infrastructure.Jobs;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using KinkConsentManager.Core.Tests.Domain.Models;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Tests.Infrastructure.Jobs;

[TestFixture]
public sealed class ChecklistAnswersFormatBackfillJobTests
{
    private const string SchemaVersion = "1.0.0";
    private const string LegacyJson = "{\"item_rope\":{\"primaryScale\":\"enjoy\"}}";
    private const string RealLegacyJson = "{\"item_rope_shibari\":{\"primaryScale\":\"enjoy\"}}";
    private const string CorruptJson = "{not-json-secret-answer";

    private Mock<IUserKinkChecklistRepository> _repositoryMock = null!;
    private Mock<IUserKinkChecklistShareRepository> _shareRepositoryMock = null!;
    private Mock<ISharedChecklistCacheService> _cacheMock = null!;
    private Mock<IChecklistPayloadProtector> _protectorMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private ChecklistAnswersBackfillOptions _options = null!;
    private List<UserKinkCheclist> _rows = null!;
    private ServiceProvider _provider = null!;
    private ChecklistAnswersFormatBackfillJob _job = null!;

    [SetUp]
    public void SetUp()
    {
        _rows = new List<UserKinkCheclist>();
        _options = new ChecklistAnswersBackfillOptions { Enabled = true, DryRun = false, BatchSize = 2 };

        _repositoryMock = new Mock<IUserKinkChecklistRepository>();
        _repositoryMock
            .Setup(r => r.ListIdsAfterAsync(It.IsAny<long>(), It.IsAny<int>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((long after, int take, CancellationToken _) =>
                (IReadOnlyList<long>)_rows.Where(r => r.Id > after).OrderBy(r => r.Id).Take(take).Select(r => r.Id).ToList());
        _repositoryMock
            .Setup(r => r.GetByIdAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((long id, CancellationToken _) => _rows.FirstOrDefault(r => r.Id == id));

        _shareRepositoryMock = new Mock<IUserKinkChecklistShareRepository>();
        _cacheMock = new Mock<ISharedChecklistCacheService>();

        // Protetor de teste transparente: o "envelope" é o próprio JSON plano.
        _protectorMock = new Mock<IChecklistPayloadProtector>();
        _protectorMock
            .Setup(p => p.Unprotect(It.IsAny<string>(), It.IsAny<EnvelopeAadContext>()))
            .Returns((string stored, EnvelopeAadContext _) => stored);
        short kek = 1;
        _protectorMock
            .Setup(p => p.ProtectEnvelope(It.IsAny<string>(), It.IsAny<EnvelopeAadContext>(), out kek))
            .Returns((string plain, EnvelopeAadContext _, short _) => plain);

        _loggerMock = new Mock<IAppLogger>();

        var services = new ServiceCollection();
        services.AddScoped(_ => _repositoryMock.Object);
        services.AddScoped(_ => _shareRepositoryMock.Object);
        services.AddScoped(_ => _cacheMock.Object);
        _provider = services.BuildServiceProvider();

        var catalog = ChecklistCatalogTestFactory.Create();
        var optionsMonitor = new Mock<IOptionsMonitor<ChecklistAnswersBackfillOptions>>();
        optionsMonitor.Setup(o => o.CurrentValue).Returns(() => _options);
        _job = new ChecklistAnswersFormatBackfillJob(
            _provider.GetRequiredService<IServiceScopeFactory>(),
            optionsMonitor.Object,
            catalog,
            new ChecklistAnswerKeyResolver(catalog),
            _protectorMock.Object,
            _loggerMock.Object);
    }

    [TearDown]
    public void TearDown()
    {
        _provider.Dispose();
    }

    [Test]
    public async Task RunAsync_WhenDryRunIsEnabled_ShouldNotWriteAnything()
    {
        // Cenário: DryRun ligado com dois checklists em v1.
        // Objetivo: Contar o que seria convertido sem gravar nem invalidar cache.
        _options.DryRun = true;
        _rows.Add(NewRow(1, LegacyJson));
        _rows.Add(NewRow(2, LegacyJson));

        var result = await _job.RunAsync();

        result.WouldConvert.Should().Be(2);
        result.Converted.Should().Be(0);
        result.RemainingLegacy.Should().Be(2);
        _repositoryMock.Verify(r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()), Times.Never);
        _cacheMock.Verify(c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
        _rows.Should().OnlyContain(r => r.AnswersJsonProtected == LegacyJson);
    }

    [Test]
    public async Task RunAsync_WhenLegacyRowsExistAcrossBatches_ShouldConvertAllAndKeepVersion()
    {
        // Cenário: Três checklists v1 e um já em v2, com lote de tamanho 2.
        // Objetivo: Converter só os v1 em lotes, sem alterar Version/UpdatedAt, e terminar com v1 = 0.
        var currentJson = ChecklistAnswersDocument
            .Parse(LegacyJson, SchemaVersion, ChecklistCatalogTestFactory.Create(), CreateResolver())
            .ToJson();
        _rows.Add(NewRow(1, LegacyJson));
        _rows.Add(NewRow(2, currentJson));
        _rows.Add(NewRow(3, LegacyJson));
        _rows.Add(NewRow(4, LegacyJson));
        var updatedAtBefore = _rows[0].UpdatedAt;

        var result = await _job.RunAsync();

        result.Scanned.Should().Be(4);
        result.Converted.Should().Be(3);
        result.AlreadyCurrent.Should().Be(1);
        result.RemainingLegacy.Should().Be(0);
        result.LastId.Should().Be(4);
        _rows.Should().OnlyContain(r => r.Version == 5 && r.AnswersJsonProtected.Contains("formatVersion"));
        _rows[0].UpdatedAt.Should().Be(updatedAtBefore);
    }

    [Test]
    public async Task RunAsync_WhenStartAfterIdIsInformed_ShouldResumeFromCursor()
    {
        // Cenário: Cursor configurado em 2 com checklists v1 de Id 1 a 4.
        // Objetivo: Processar apenas Ids maiores que o cursor, preservando os anteriores.
        _options.StartAfterId = 2;
        _rows.Add(NewRow(1, LegacyJson));
        _rows.Add(NewRow(2, LegacyJson));
        _rows.Add(NewRow(3, LegacyJson));
        _rows.Add(NewRow(4, LegacyJson));

        var result = await _job.RunAsync();

        result.Converted.Should().Be(2);
        result.RemainingLegacy.Should().Be(0);
        _rows.Where(r => r.Id <= 2).Should().OnlyContain(r => r.AnswersJsonProtected == LegacyJson);
        _rows.Where(r => r.Id > 2).Should().OnlyContain(r => r.AnswersJsonProtected != LegacyJson);
    }

    [Test]
    public async Task RunAsync_WhenConcurrencyConflictOccurs_ShouldSkipRowAndContinue()
    {
        // Cenário: O CAS falha no primeiro checklist por escrita concorrente.
        // Objetivo: Contar o conflito, seguir para o próximo e relatar o v1 que ficou para a próxima rodada.
        _rows.Add(NewRow(1, LegacyJson));
        _rows.Add(NewRow(2, LegacyJson));
        _repositoryMock
            .Setup(r => r.UpdateConvertedAnswersAsync(It.Is<UserKinkCheclist>(e => e.Id == 1), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateConcurrencyException());

        var result = await _job.RunAsync();

        result.Conflicts.Should().Be(1);
        result.Converted.Should().Be(1);
        result.LastId.Should().Be(2);
        _cacheMock.Verify(c => c.InvalidateAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task RunAsync_WhenGenericDbUpdateExceptionOccurs_ShouldSkipRowAndContinue()
    {
        // Cenário: A gravação do primeiro checklist falha com DbUpdateException genérica.
        // Objetivo: Não derrubar o job, pular a linha e converter a seguinte.
        _rows.Add(NewRow(1, LegacyJson));
        _rows.Add(NewRow(2, LegacyJson));
        _repositoryMock
            .Setup(r => r.UpdateConvertedAnswersAsync(It.Is<UserKinkCheclist>(e => e.Id == 1), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateException("write failed"));

        var result = await _job.RunAsync();

        result.Conflicts.Should().Be(1);
        result.Converted.Should().Be(1);
        result.LastId.Should().Be(2);
    }

    [Test]
    public async Task RunAsync_WhenPayloadIsCorrupted_ShouldSkipAndOnlyCountIt()
    {
        // Cenário: Um checklist com JSON corrompido entre dois checklists v1 válidos.
        // Objetivo: Pular o corrompido sem derrubar o job e sem logar o conteúdo.
        _rows.Add(NewRow(1, LegacyJson));
        _rows.Add(NewRow(2, CorruptJson));
        _rows.Add(NewRow(3, LegacyJson));

        var result = await _job.RunAsync();

        result.Unreadable.Should().Be(1);
        result.Converted.Should().Be(2);
        _rows[1].AnswersJsonProtected.Should().Be(CorruptJson);
    }

    [Test]
    public async Task RunAsync_WhenRowsAreConverted_ShouldInvalidateActiveShareCacheAndLogOnlyCounts()
    {
        // Cenário: Checklist v1 com link compartilhado ativo, com respostas e JSON corrompido na base.
        // Objetivo: Invalidar o cache do token e garantir que nenhum log contenha respostas.
        var token = Guid.NewGuid();
        _rows.Add(NewRow(1, LegacyJson));
        _rows.Add(NewRow(2, CorruptJson));
        _shareRepositoryMock
            .Setup(s => s.GetActiveByChecklistIdAsync(1, It.IsAny<CancellationToken>()))
            .ReturnsAsync(new UserKinkChecklistShare { ShareToken = token });

        await _job.RunAsync();

        _cacheMock.Verify(c => c.InvalidateAsync(token, It.IsAny<CancellationToken>()), Times.Once);
        var logged = _loggerMock.Invocations
            .SelectMany(i => i.Arguments)
            .SelectMany(a => a is IEnumerable<object?> list && a is not string ? list : new[] { a })
            .Select(a => a?.ToString() ?? string.Empty)
            .ToList();
        logged.Should().NotBeEmpty();
        logged.Should().NotContain(l => l.Contains("item_rope") || l.Contains("enjoy") || l.Contains("secret-answer") || l.Contains(token.ToString()));
    }

    [Test]
    public async Task RunAsync_WhenRowsAreV1V2AndV3_ShouldConvertOnlyNonNumericToV3()
    {
        // Cenário: Um checklist em v1, um em v2 (strings) e um já em v3.
        // Objetivo: Converter v1 e v2 para v3, deixar o v3 intacto e terminar sem pendências.
        var document = ChecklistAnswersDocument.Parse(RealLegacyJson, SchemaVersion, ChecklistCatalogTestFactory.Create(), CreateResolver());
        var v2Json = document.ToStringsView();
        var v3Json = document.ToJson();
        _rows.Add(NewRow(1, RealLegacyJson));
        _rows.Add(NewRow(2, v2Json));
        _rows.Add(NewRow(3, v3Json));

        var result = await _job.RunAsync();

        result.Converted.Should().Be(2);
        result.AlreadyCurrent.Should().Be(1);
        result.RemainingLegacy.Should().Be(0);
        _rows.Should().OnlyContain(r => r.AnswersJsonProtected == v3Json);
    }

    [Test]
    public async Task RunAsync_WhenV2RowHasRemovedQuestion_ShouldSkipItWithoutRewriting()
    {
        // Cenário: Checklist v2 com uma pergunta que não existe mais no catálogo.
        // Objetivo: Não regravar: pular a linha, contar e registrar só contagens.
        // Arrange
        const string removedUid = "question_00000000-0000-4000-8000-000000000000";
        var stored = "{\"formatVersion\":2,\"answers\":{\"" + removedUid + "\":{\"customText\":\"secret-answer\"}}}";
        _rows.Add(NewRow(1, stored));

        // Act
        var result = await _job.RunAsync();

        // Assert
        using (Assert.EnterMultipleScope())
        {
            result.Converted.Should().Be(0);
            result.Unreadable.Should().Be(1);
            result.RemainingLegacy.Should().Be(0);
            _rows[0].AnswersJsonProtected.Should().Be(stored);
            _repositoryMock.Verify(r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()), Times.Never);
            _loggerMock.Invocations.SelectMany(i => i.Arguments).OfType<string>()
                .Should().Contain(a => a.Contains("unknown to the catalog"));
        }
    }

    [Test]
    public async Task RunAsync_WhenRunTwice_ShouldNotChangeAnythingOnSecondRun()
    {
        // Cenário: Backfill executado duas vezes sobre checklists v1 e v2.
        // Objetivo: Garantir idempotência: a segunda execução não converte nem grava nada.
        var document = ChecklistAnswersDocument.Parse(RealLegacyJson, SchemaVersion, ChecklistCatalogTestFactory.Create(), CreateResolver());
        _rows.Add(NewRow(1, RealLegacyJson));
        _rows.Add(NewRow(2, document.ToStringsView()));
        await _job.RunAsync();
        var afterFirst = _rows.Select(r => r.AnswersJsonProtected).ToList();
        _repositoryMock.Invocations.Clear();

        var second = await _job.RunAsync();

        second.Converted.Should().Be(0);
        second.AlreadyCurrent.Should().Be(2);
        _rows.Select(r => r.AnswersJsonProtected).Should().Equal(afterFirst);
        _repositoryMock.Verify(r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task RunAsync_WhenRowHasUnmappedValue_ShouldNotRewriteIt()
    {
        // Cenário: Checklist v2 com escala fora do mapa de enumeradores.
        // Objetivo: Não regravar (preserva o bruto) e não contar como pendente.
        var document = ChecklistAnswersDocument.Parse(RealLegacyJson, SchemaVersion, ChecklistCatalogTestFactory.Create(), CreateResolver());
        var unmapped = document.ToStringsView().Replace("\"primaryScale\":\"enjoy\"", "\"primaryScale\":\"future_scale\"", StringComparison.Ordinal);
        _rows.Add(NewRow(1, unmapped));

        var result = await _job.RunAsync();

        result.Converted.Should().Be(0);
        result.AlreadyCurrent.Should().Be(1);
        result.RemainingLegacy.Should().Be(0);
        _rows[0].AnswersJsonProtected.Should().Be(unmapped);
        _repositoryMock.Verify(r => r.UpdateConvertedAnswersAsync(It.IsAny<UserKinkCheclist>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Test]
    public async Task RunAsync_WhenCompleteRowHasLegacyAnswerOfACompleteOnlyQuestion_ShouldKeepItInTheRewrite()
    {
        // Cenário: Checklist Complete salvo no formato legado (v1) com a resposta de uma pergunta que só a Completa tem.
        // Objetivo: A regravação em v3 lê pelo catálogo da edição e preserva a resposta (não a descarta como desconhecida).
        const string completeOnlyId = "item_vaginal_sex";
        var uid = ChecklistCatalogTestFactory.Create()
            .GetSchema(ChecklistVersionType.Complete, "3.1")!.Items.Single(i => i.LegacyId == completeOnlyId).QuestionUid;
        var row = NewRow(1, "{\"" + completeOnlyId + "\":{\"primaryScale\":\"enjoy\"}}");
        row.VersionType = ChecklistVersionType.Complete;
        _rows.Add(row);

        var result = await _job.RunAsync();

        using (Assert.EnterMultipleScope())
        {
            result.Converted.Should().Be(1);
            _rows[0].AnswersJsonProtected.Should().Contain(uid).And.Contain("formatVersion");
        }
    }

    [Test]
    public async Task RunAsync_WhenStringsRowHasOptOut_ShouldKeepItAsNumberInTheRewrite()
    {
        // Cenário: Checklist v2 com recusa em string.
        // Objetivo: A conversão para v3 preserva a recusa, inclusive o valor 0.
        // Arrange
        _rows.Add(NewRow(1, "{\"formatVersion\":2,\"answers\":{\"item_safeword_system\":{\"optOut\":\"not_applicable\"}}}"));
        _rows[0].SchemaVersion = "2.0";

        // Act
        var result = await _job.RunAsync();

        // Assert
        result.Converted.Should().Be(1);
        _rows[0].AnswersJsonProtected.Should().Contain("\"formatVersion\":3").And.Contain("\"optOut\":0");
    }

    private static ChecklistAnswerKeyResolver CreateResolver() => new(ChecklistCatalogTestFactory.Create());

    private static UserKinkCheclist NewRow(long id, string plainJson) =>
        new()
        {
            Id = id,
            UserKinkId = 100 + id,
            SchemaVersion = SchemaVersion,
            AnswersJsonProtected = plainJson,
            Version = 5
        };

    [Test]
    public async Task RunAsync_WhenStringsRowHasViewMode_ShouldKeepThePairInTheRewrite()
    {
        // Cenário: Checklist v2 com o modo de preenchimento na raiz.
        // Objetivo: A conversão para v3 preserva o par.
        // Arrange
        _rows.Add(NewRow(1, "{\"formatVersion\":2,\"answers\":{},\"viewMode\":1,\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"}"));

        // Act
        var result = await _job.RunAsync();

        // Assert
        result.Converted.Should().Be(1);
        _rows[0].AnswersJsonProtected.Should()
            .Be("{\"formatVersion\":3,\"answers\":{},\"viewMode\":1,\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"}");
    }

    [Test]
    public async Task RunAsync_WhenStringsRowAnswersARetiredQuestion_ShouldConvertWithoutCountingALoss()
    {
        // Cenário: Linha v2 da Completa com o id aposentado.
        // Objetivo: Converter para a pergunta que permanece, sem tratar como descarte (linha pulada).
        // Arrange
        var row = NewRow(1, "{\"formatVersion\":2,\"answers\":{\"item_phone_sex_partner\":{\"primaryScale\":\"enjoy\"}}}");
        row.VersionType = ChecklistVersionType.Complete;
        _rows.Add(row);

        // Act
        var result = await _job.RunAsync();

        // Assert
        using (Assert.EnterMultipleScope())
        {
            result.Converted.Should().Be(1);
            result.Unreadable.Should().Be(0);
            row.AnswersJsonProtected.Should().Contain("item_phone_sex_others").And.NotContain("item_phone_sex_partner");
        }
    }
}
