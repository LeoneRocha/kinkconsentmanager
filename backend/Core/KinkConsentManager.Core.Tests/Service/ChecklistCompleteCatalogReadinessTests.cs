using System.Globalization;
using System.Text.Json.Nodes;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Service;

/// <summary>
/// RC-42: garante que o catálogo Completo (186 perguntas, 91 opções) está pronto para a Etapa 6 no backend:
/// resolução de chaves por UID e ID legado e aceitação de um documento que cobre todas as perguntas.
/// </summary>
[TestFixture]
public sealed class ChecklistCompleteCatalogReadinessTests
{
    private const string Version = "3.1";
    private const string SingleChoiceDurationId = "item_bondage_duration";
    private const int CompleteQuestionCount = 186;
    private const int CompleteOptionCount = 91;

    private ChecklistSchemaCatalog _catalog = null!;
    private ChecklistAnswerKeyResolver _resolver = null!;
    private ServiceProvider _serviceProvider = null!;
    private UpsertUserKinkChecklistRequestValidator _validator = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = new List<CultureInfo> { new("en-US"), new("pt-BR"), new("es-ES") };
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();

        _catalog = ChecklistCatalogTestFactory.Create();
        _resolver = new ChecklistAnswerKeyResolver(_catalog);
        _serviceProvider = services.BuildServiceProvider();
        var messages = _serviceProvider.GetRequiredService<IValidationMessageService>();
        _validator = new UpsertUserKinkChecklistRequestValidator(messages, _catalog, _resolver);
    }

    [TearDown]
    public void TearDown()
    {
        _serviceProvider.Dispose();
    }

    [Test]
    public void ForVersion_WhenComplete_ShouldResolveAll186QuestionsAnd89OptionsByUidAndLegacyId()
    {
        // Cenário: Resolvedor ligado à edição Completa consultando cada pergunta e opção por UID e por ID legado.
        // Objetivo: As 186 perguntas e as 91 opções resolvem nas duas formas, com ida e volta idêntica.
        var schema = _catalog.GetSchema(ChecklistVersionType.Complete, Version)!;
        var sut = _resolver.ForVersion(ChecklistVersionType.Complete);
        var unresolvedQuestions = new List<string>();
        var unresolvedOptions = new List<string>();
        var optionCount = 0;

        foreach (var item in schema.Items)
        {
            var byUid = sut.TryResolveQuestion(Version, item.QuestionUid, out var fromUid);
            var byLegacy = sut.TryResolveQuestion(Version, item.LegacyId, out var fromLegacy);
            if (!byUid || !byLegacy || !ReferenceEquals(fromUid, fromLegacy))
            {
                unresolvedQuestions.Add(item.LegacyId);
            }

            foreach (var option in item.Options)
            {
                optionCount++;
                var optionByUid = sut.TryResolveOption(Version, item.QuestionUid, option.OptionUid, out var optionFromUid);
                var optionByLegacy = sut.TryResolveOption(Version, item.LegacyId, option.LegacyId, out var optionFromLegacy);
                if (!optionByUid || !optionByLegacy || !ReferenceEquals(optionFromUid, optionFromLegacy))
                {
                    unresolvedOptions.Add(option.LegacyId);
                }
            }
        }

        using (Assert.EnterMultipleScope())
        {
            schema.Items.Should().HaveCount(CompleteQuestionCount);
            optionCount.Should().Be(CompleteOptionCount);
            unresolvedQuestions.Should().BeEmpty();
            unresolvedOptions.Should().BeEmpty();
        }
    }

    [Test]
    public void ForVersion_WhenMinimal_ShouldNotResolveQuestionsThatOnlyExistInTheComplete()
    {
        // Cenário: Pergunta do lote 2 (só na Completa) consultada pelo resolvedor da Mínima e pelo da Completa.
        // Objetivo: A Mínima não a enxerga e a Completa a resolve, sem exceção.
        var minimal = _resolver.ForVersion(ChecklistVersionType.Minimal);
        var complete = _resolver.ForVersion(ChecklistVersionType.Complete);

        using (Assert.EnterMultipleScope())
        {
            minimal.TryResolveQuestion(Version, SingleChoiceDurationId, out _).Should().BeFalse();
            complete.TryResolveQuestion(Version, SingleChoiceDurationId, out _).Should().BeTrue();
        }
    }

    [Test]
    public async Task ValidateAsync_WhenDocumentCoversAll186QuestionsOfTheComplete_ShouldSucceed()
    {
        // Cenário: PUT versionType 1 (v2) com as 186 respostas: escala, múltipla escolha com "outro" e a escolha única de duração.
        // Objetivo: Validador aceita o documento inteiro e a leitura devolve 186 entradas, incluindo "outro" com texto e a escolha única.
        var schema = _catalog.GetSchema(ChecklistVersionType.Complete, Version)!;
        var answers = BuildFullAnswers(schema);
        var request = new UpsertUserKinkChecklistRequestDto(
            Version,
            "pt-BR",
            new JsonObject { ["formatVersion"] = 2, ["answers"] = answers }.ToJsonString(),
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        var result = await _validator.ValidateAsync(request);
        var document = ChecklistAnswersDocument.Parse(request.AnswersJson, Version, _catalog, _resolver, ChecklistVersionType.Complete);

        using (Assert.EnterMultipleScope())
        {
            result.IsValid.Should().BeTrue();
            document.Answers.Should().HaveCount(CompleteQuestionCount);
        }

        var duration = schema.Items.Single(i => i.LegacyId == SingleChoiceDurationId);
        var other = schema.Items.First(i => i.Type == ChecklistQuestionType.MultipleChoice && i.AllowOtherOption);
        using (Assert.EnterMultipleScope())
        {
            document.Answers[duration.QuestionUid].SelectedOption.Should().Be(duration.Options[0].LegacyId);
            document.Answers[other.QuestionUid].OtherText.Should().Be("texto livre");
            ChecklistAnswersDocument.ContainsOtherSentinel(document.Answers[other.QuestionUid].SelectedOptions).Should().BeTrue();
        }
    }

    [Test]
    public async Task ValidateAsync_WhenCompleteDocumentUsesOtherInTheSingleChoice_ShouldFailBecauseItDoesNotAllowOther()
    {
        // Cenário: "outro" enviado na escolha única item_bondage_duration, que não aceita opção livre.
        // Objetivo: Rejeitar o documento da Completa com a chave ChecklistOtherNotAllowed, como na Mínima.
        var schema = _catalog.GetSchema(ChecklistVersionType.Complete, Version)!;
        var duration = schema.Items.Single(i => i.LegacyId == SingleChoiceDurationId);
        var answers = new JsonObject
        {
            [duration.QuestionUid] = new JsonObject { ["selectedOptionUid"] = "__other__", ["selectedOption"] = "__other__" }
        };
        var request = new UpsertUserKinkChecklistRequestDto(
            Version,
            "pt-BR",
            new JsonObject { ["formatVersion"] = 2, ["answers"] = answers }.ToJsonString(),
            DateTime.UtcNow,
            VersionType: ChecklistVersionType.Complete);

        var result = await _validator.ValidateAsync(request);

        using (Assert.EnterMultipleScope())
        {
            result.IsValid.Should().BeFalse();
            result.Errors.Should().ContainSingle();
            result.Errors[0].PropertyName.Should().Be(nameof(UpsertUserKinkChecklistRequestDto.AnswersJson));
            (result.Errors[0].CustomState as FunctionalMessageKeyState)?.MessageKey.Should().Be(ValidationMessageKeys.ChecklistOtherNotAllowed);
        }
    }

    private static JsonObject BuildFullAnswers(ChecklistSchemaDefinition schema)
    {
        var answers = new JsonObject();
        foreach (var item in schema.Items)
        {
            answers[item.QuestionUid] = item.Type switch
            {
                ChecklistQuestionType.SingleChoice => new JsonObject
                {
                    ["selectedOptionUid"] = item.Options[0].OptionUid,
                    ["selectedOption"] = item.Options[0].LegacyId
                },
                ChecklistQuestionType.MultipleChoice when item.AllowOtherOption => new JsonObject
                {
                    ["selectedOptionUids"] = new JsonArray(item.Options[0].OptionUid, "__other__"),
                    ["selectedOptions"] = new JsonArray(item.Options[0].LegacyId, "__other__"),
                    ["otherText"] = "texto livre"
                },
                ChecklistQuestionType.MultipleChoice => new JsonObject
                {
                    ["selectedOptionUids"] = new JsonArray(item.Options[0].OptionUid),
                    ["selectedOptions"] = new JsonArray(item.Options[0].LegacyId)
                },
                ChecklistQuestionType.RestrictedText => new JsonObject { ["customText"] = "Nota" },
                _ => new JsonObject { ["primaryScale"] = "enjoy" }
            };
        }

        return answers;
    }
}
