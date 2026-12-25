using System.Globalization;
using System.Security.Cryptography;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Service.API.DI;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using KinkConsentManager.Core.Tests.Domain.Models;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ChecklistProfilePrefillServiceTests
{
    private const long UserKinkId = 77;
    private const string SchemaVersion = "2.0";
    private const string CurrentSchemaVersion = "3.1";
    private const string SecretText = "segredo-medico-xyz";

    private ServiceProvider _serviceProvider = null!;
    private Mock<IUserKinkProfileRepository> _profileRepositoryMock = null!;
    private Mock<IAppLogger> _loggerMock = null!;
    private IProfilePayloadProtector _profileProtector = null!;
    private IChecklistSchemaCatalog _catalog = null!;
    private ChecklistProfilePrefillService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["KcmCrypto:Provider"] = "Configuration",
                ["KcmCrypto:Pepper:CurrentVersion"] = "1",
                ["KcmCrypto:Pepper:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["KcmCrypto:Kek:CurrentVersion"] = "1",
                ["KcmCrypto:Kek:Keys:1"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
                ["Compression:Algorithm"] = "Zstd"
            })
            .Build();

        var services = new ServiceCollection();
        services.AddSingleton<IConfiguration>(configuration);
        services.AddLogging();
        services.AddApplicationCompression(configuration);
        services.AddKcmCrypto(configuration);
        services.AddSingleton<IChecklistSchemaCatalog>(ChecklistCatalogTestFactory.Create());
        services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();
        _serviceProvider = services.BuildServiceProvider();

        _profileProtector = _serviceProvider.GetRequiredService<IProfilePayloadProtector>();
        _catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        _profileRepositoryMock = new Mock<IUserKinkProfileRepository>();
        _loggerMock = new Mock<IAppLogger>();
        _sut = new ChecklistProfilePrefillService(
            _profileRepositoryMock.Object,
            _profileProtector,
            _serviceProvider.GetRequiredService<IChecklistAnswerKeyResolver>(),
            _loggerMock.Object);
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task BuildAsync_WhenProfileHasValidDefaults_ShouldReturnPrefilledBaseEntries()
    {
        // Cenário: Perfil com um default de cada tipo elegível (múltipla escolha, texto restrito e um padrão antigo de escolha única com "outro").
        // Objetivo: Entradas prefilled, origin base, UIDs/IDs legados canônicos e opções resolvidas, sem descartes.
        var items = _catalog.GetSchema(SchemaVersion)!.Items;
        var legacySingle = items.Single(i => i.LegacyId == "item_safeword_system");
        var multiple = items.Single(i => i.LegacyId == "item_aftercare_preferences");
        var text = Eligible(ChecklistQuestionType.RestrictedText);
        ArrangeProfile(new Dictionary<string, ProfileChecklistDefault>
        {
            [legacySingle.QuestionUid] = new()
            {
                SelectedOptionUid = ChecklistAnswersDocument.OtherOptionSentinel,
                OtherText = "  meu termo  "
            },
            [multiple.QuestionUid] = new() { SelectedOptionUids = [multiple.Options[0].OptionUid, multiple.Options[1].OptionUid] },
            [text.QuestionUid] = new() { CustomText = SecretText }
        });

        var result = await _sut.BuildAsync(UserKinkId, _catalog.GetSchema(SchemaVersion)!);

        var entries = result.Entries.ToDictionary(e => e.QuestionUid, StringComparer.Ordinal);
        using (Assert.EnterMultipleScope())
        {
            result.DiscardedCount.Should().Be(0);
            entries.Should().HaveCount(3);
            entries.Values.Should().OnlyContain(e => e.ReviewStatus == ChecklistReviewStatusType.Prefilled && e.Origin == ChecklistItemOriginType.Base);
            entries[legacySingle.QuestionUid].LegacyId.Should().Be(legacySingle.LegacyId);
            entries[legacySingle.QuestionUid].SelectedOptionUids.Should().Equal(ChecklistAnswersDocument.OtherOptionSentinel);
            entries[legacySingle.QuestionUid].SelectedOptions.Should().Equal(ChecklistAnswersDocument.OtherOptionSentinel);
            entries[legacySingle.QuestionUid].OtherText.Should().Be("meu termo");
            entries[multiple.QuestionUid].SelectedOptionUids.Should().Equal(multiple.Options[0].OptionUid, multiple.Options[1].OptionUid);
            entries[multiple.QuestionUid].SelectedOptions.Should().Equal(multiple.Options[0].LegacyId, multiple.Options[1].LegacyId);
            entries[text.QuestionUid].CustomText.Should().Be(SecretText);
        }
    }

    [Test]
    public async Task BuildAsync_WhenProfileIsMissingOrHasNoDefaults_ShouldReturnEmpty()
    {
        // Cenário: Usuário sem perfil e, depois, usuário com perfil sem defaults.
        // Objetivo: Resultado vazio nos dois casos, sem log de pré-preenchimento.
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(UserKinkId, It.IsAny<CancellationToken>()))
            .ReturnsAsync((UserKinkProfile?)null);
        var withoutProfile = await _sut.BuildAsync(UserKinkId, _catalog.GetSchema(SchemaVersion)!);

        ArrangeProfile(new Dictionary<string, ProfileChecklistDefault>());
        var withoutDefaults = await _sut.BuildAsync(UserKinkId, _catalog.GetSchema(SchemaVersion)!);

        using (Assert.EnterMultipleScope())
        {
            withoutProfile.Entries.Should().BeEmpty();
            withoutDefaults.Entries.Should().BeEmpty();
            withoutDefaults.DiscardedCount.Should().Be(0);
        }

        _loggerMock.Verify(l => l.LogInfo(It.IsAny<string>(), It.IsAny<object[]>()), Times.Never);
    }

    [Test]
    public async Task BuildAsync_WhenDefaultsAreObsoleteOrInvalid_ShouldDiscardSilentlyAndLogOnlyCounts()
    {
        // Cenário: Perfil guarda um default válido, um de pergunta inexistente, um de pergunta não elegível
        // e um com opção que não existe mais, todos com texto sensível.
        // Objetivo: Só o válido sobrevive; os demais são descartados e o log carrega apenas contagens (LGPD).
        var text = Eligible(ChecklistQuestionType.RestrictedText);
        var multiple = Eligible(ChecklistQuestionType.MultipleChoice);
        var notEligible = _catalog.GetSchema(SchemaVersion)!.Items.First(i => !i.ProfileEligible);
        ArrangeProfile(new Dictionary<string, ProfileChecklistDefault>
        {
            [text.QuestionUid] = new() { CustomText = SecretText },
            ["question_00000000-0000-4000-8000-000000000000"] = new() { CustomText = SecretText },
            [notEligible.QuestionUid] = new() { CustomText = SecretText },
            [multiple.QuestionUid] = new()
            {
                SelectedOptionUids = ["option_00000000-0000-4000-8000-000000000000"],
                OtherText = SecretText
            }
        });
        var logged = CaptureLoggedText();

        var result = await _sut.BuildAsync(UserKinkId, _catalog.GetSchema(SchemaVersion)!);

        using (Assert.EnterMultipleScope())
        {
            result.Entries.Should().ContainSingle().Which.QuestionUid.Should().Be(text.QuestionUid);
            result.DiscardedCount.Should().Be(3);
            logged.Should().NotBeEmpty();
            logged.Should().NotContain(l => l.Contains(SecretText, StringComparison.Ordinal));
            logged.Should().Contain(l => l.Contains("|1|3", StringComparison.Ordinal));
        }
    }

    [Test]
    public async Task BuildAsync_WhenCompleteSchemaAndProfileAnswersCompleteOnlyQuestion_ShouldReturnPrefilledEntry()
    {
        // Cenário: Perfil com padrão de item_safer_sex_barriers (só na Completa), salvo quando era escolha única, e POST da Completa.
        // Objetivo: A resposta vem como Prefilled, com a opção na lista e sem descartes.
        var complete = _catalog.GetSchema(ChecklistVersionType.Complete, CurrentSchemaVersion)!;
        var question = complete.Items.Single(i => i.LegacyId == "item_safer_sex_barriers");
        ArrangeProfile(new Dictionary<string, ProfileChecklistDefault>
        {
            [question.QuestionUid] = new() { SelectedOptionUid = question.Options[0].OptionUid }
        });

        var result = await _sut.BuildAsync(UserKinkId, complete);

        using (Assert.EnterMultipleScope())
        {
            result.DiscardedCount.Should().Be(0);
            var entry = result.Entries.Should().ContainSingle().Subject;
            entry.QuestionUid.Should().Be(question.QuestionUid);
            entry.ReviewStatus.Should().Be(ChecklistReviewStatusType.Prefilled);
            entry.SelectedOptionUid.Should().BeNull();
            entry.SelectedOptionUids.Should().Equal(question.Options[0].OptionUid);
        }
    }

    [Test]
    public async Task BuildAsync_WhenMinimalSchemaAndProfileAnswersCompleteOnlyQuestion_ShouldIgnoreWithoutError()
    {
        // Cenário: O mesmo padrão do perfil, mas o POST é da Mínima, que não tem a pergunta.
        // Objetivo: A resposta é ignorada (sem entrada, sem exceção); o padrão vira só um descarte contado.
        var complete = _catalog.GetSchema(ChecklistVersionType.Complete, CurrentSchemaVersion)!;
        var question = complete.Items.Single(i => i.LegacyId == "item_safer_sex_barriers");
        ArrangeProfile(new Dictionary<string, ProfileChecklistDefault>
        {
            [question.QuestionUid] = new() { SelectedOptionUid = question.Options[0].OptionUid }
        });

        var result = await _sut.BuildAsync(UserKinkId, _catalog.GetSchema(ChecklistVersionType.Minimal, CurrentSchemaVersion)!);

        using (Assert.EnterMultipleScope())
        {
            result.Entries.Should().BeEmpty();
            result.DiscardedCount.Should().Be(1);
        }
    }

    [Test]
    public async Task BuildAsync_WhenProfileAnswersConvertedQuestion_ShouldReturnPrefilledChoice()
    {
        // Cenário: Perfil com padrão de uma pergunta que passou a escolha única e POST da Completa.
        // Objetivo: A opção é pré-preenchida como Prefilled, sem descartes.
        var complete = _catalog.GetSchema(ChecklistVersionType.Complete, CurrentSchemaVersion)!;
        var question = complete.Items.Single(i => i.LegacyId == "item_visible_marks");
        ArrangeProfile(new Dictionary<string, ProfileChecklistDefault>
        {
            [question.QuestionUid] = new() { SelectedOptionUid = question.Options[1].OptionUid }
        });

        var result = await _sut.BuildAsync(UserKinkId, complete);

        using (Assert.EnterMultipleScope())
        {
            result.DiscardedCount.Should().Be(0);
            var entry = result.Entries.Should().ContainSingle().Subject;
            entry.SelectedOptionUid.Should().Be(question.Options[1].OptionUid);
            entry.ReviewStatus.Should().Be(ChecklistReviewStatusType.Prefilled);
        }
    }

    [Test]
    public async Task BuildAsync_WhenProfileCannotBeRead_ShouldReturnEmptyAndNotThrow()
    {
        // Cenário: O repositório falha ao ler o perfil.
        // Objetivo: O pré-preenchimento é opcional: devolve vazio e registra só o tipo da falha.
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(UserKinkId, It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException(SecretText));
        var logged = CaptureWarningText();

        var result = await _sut.BuildAsync(UserKinkId, _catalog.GetSchema(SchemaVersion)!);

        using (Assert.EnterMultipleScope())
        {
            result.Entries.Should().BeEmpty();
            logged.Should().NotContain(l => l.Contains(SecretText, StringComparison.Ordinal));
        }
    }

    [Test]
    public void FromEntries_ShouldSerializeV3WithPrefilledAndOriginInCatalogOrder()
    {
        // Cenário: Documento montado a partir de entradas prefilled.
        // Objetivo: ToJson mantém origin/reviewStatus; ToPublicJson o omite.
        var text = Eligible(ChecklistQuestionType.RestrictedText);
        var entry = new ChecklistAnswerEntry(
            text.QuestionUid, text.LegacyId, null, null, null, null, null, null, null, SecretText, ChecklistItemOriginType.Base, ChecklistReviewStatusType.Prefilled);

        var document = ChecklistAnswersDocument.FromEntries(SchemaVersion, _catalog, [entry]);

        using (Assert.EnterMultipleScope())
        {
            document.SourceFormat.Should().Be(ChecklistAnswersFormatType.Numeric);
            document.ToJson().Should().Contain("\"reviewStatus\":0").And.Contain("\"origin\":0");
            document.ToStringsView().Should().Contain("\"reviewStatus\":\"prefilled\"").And.Contain("\"origin\":\"base\"");
            document.ToPublicJson().Should().NotContain("reviewStatus").And.NotContain("origin");
        }
    }

    [Test]
    public void FromEntries_WhenSchemaIsUnknown_ShouldThrowTypedError()
    {
        // Cenário: Versão de schema fora do catálogo.
        // Objetivo: Erro tipado UnsupportedSchemaVersion, sem conteúdo.
        var act = () => ChecklistAnswersDocument.FromEntries("9.9", _catalog, []);

        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.UnsupportedSchemaVersion);
    }

    [Test]
    public async Task BuildAsync_WhenProfileHasRemovedQuestionDefault_ShouldPrefillOnlyTheOthers()
    {
        // Cenário: Perfil antigo com padrão da pergunta removida e um padrão de texto válido.
        // Objetivo: O pré-preenchimento não quebra e ignora a pergunta removida.
        // Arrange
        var text = Eligible(ChecklistQuestionType.RestrictedText);
        ArrangeProfile(new Dictionary<string, ProfileChecklistDefault>
        {
            ["question_0609eec6-567b-40e4-8c84-214e77d9b9ca"] = new() { SelectedOptionUid = "option_x" },
            [text.QuestionUid] = new() { CustomText = "x" }
        });

        // Act
        var result = await _sut.BuildAsync(
            UserKinkId,
            _catalog.GetSchema(ChecklistVersionType.Complete, CurrentSchemaVersion)!);

        // Assert
        result.Entries.Select(e => e.QuestionUid).Should().Equal(text.QuestionUid);
    }

    private ChecklistSchemaItemDefinition Eligible(ChecklistQuestionType type) =>
        _catalog.GetSchema(SchemaVersion)!.Items.First(i => i.ProfileEligible && i.Type == type);

    private void ArrangeProfile(Dictionary<string, ProfileChecklistDefault> defaults)
    {
        var metadata = new UserKinkProfileMetadata { Roles = ["top"], ChecklistDefaults = defaults };
        var profile = new UserKinkProfile
        {
            Id = 5,
            UserKinkId = UserKinkId,
            MetadataProtected = _profileProtector.ProtectMetadata(metadata, UserKinkId, out _),
            IsActive = true
        };
        _profileRepositoryMock
            .Setup(r => r.GetByUserKinkIdAsync(UserKinkId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(profile);
    }

    private List<string> CaptureLoggedText()
    {
        var logged = new List<string>();
        _loggerMock
            .Setup(l => l.LogInfo(It.IsAny<string>(), It.IsAny<object[]>()))
            .Callback((string message, object[] args) =>
                logged.Add(message + "|" + string.Join('|', args.Select(a => Convert.ToString(a, CultureInfo.InvariantCulture)))));
        return logged;
    }

    private List<string> CaptureWarningText()
    {
        var logged = new List<string>();
        _loggerMock
            .Setup(l => l.LogWarning(It.IsAny<string>(), It.IsAny<object[]>()))
            .Callback((string message, object[] args) =>
                logged.Add(message + "|" + string.Join('|', args.Select(a => Convert.ToString(a, CultureInfo.InvariantCulture)))));
        return logged;
    }
}
