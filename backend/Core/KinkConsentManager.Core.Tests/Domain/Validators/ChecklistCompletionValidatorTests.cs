using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Domain.Models;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class ChecklistCompletionValidatorTests
{
    private const string CurrentVersion = "2.0";
    private const string Sentinel = ChecklistAnswersDocument.OtherOptionSentinel;

    private ServiceProvider _provider = null!;
    private IChecklistSchemaCatalog _catalog = null!;
    private IChecklistAnswerKeyResolver _resolver = null!;
    private IValidator<ChecklistCompletionValidationInput> _validator = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = new List<CultureInfo> { new("en-US"), new("pt-BR") };
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddValidatorsFromAssemblyContaining<ChecklistCompletionValidator>();
        services.AddSingleton<IChecklistSchemaCatalog>(ChecklistCatalogTestFactory.Create());
        _provider = services.BuildServiceProvider();
        _catalog = _provider.GetRequiredService<IChecklistSchemaCatalog>();
        _resolver = new ChecklistAnswerKeyResolver(_catalog);
        _validator = _provider.GetRequiredService<IValidator<ChecklistCompletionValidationInput>>();
    }

    [TearDown]
    public void TearDown() => _provider.Dispose();

    [TestCase("1.0.0")]
    [TestCase("2.0")]
    public async Task Validate_WhenAllItemsAnswered_ShouldBeValid(string schemaVersion)
    {
        // Cenário: Todas as perguntas respondidas (mapa v1) com opções reais do catálogo.
        // Objetivo: Garantir que o documento completo seja válido em ambas as versões aceitas.
        var schema = _catalog.GetSchema(schemaVersion)!;
        var answers = BuildCompleteAnswers(schema);

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenOneScaleMatrixMissing_ShouldFailWithLegacyItemId()
    {
        // Cenário: Uma pergunta scale_matrix removida do documento.
        // Objetivo: Garantir falha identificada pelo ID legado da pergunta.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var missing = schema.Items.First(i => i.Type == ChecklistQuestionType.ScaleMatrix).Id;
        answers.Remove(missing);

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == missing);
    }

    [TestCase("other")]
    [TestCase(Sentinel)]
    public async Task Validate_WhenLegacySingleOtherWithoutTextOnMultipleChoice_ShouldFail(string otherValue)
    {
        // Cenário: pergunta que passou a múltipla escolha, com resposta antiga de escolha única "outro" sem otherText.
        // Objetivo: Garantir que conte como não respondida (CD-34).
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var single = schema.Items.First(i => i.Type == ChecklistQuestionType.MultipleChoice);
        answers[single.Id] = new JsonObject { ["selectedOption"] = otherValue };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle(e => e.PropertyName == single.Id);
    }

    [TestCase("other")]
    [TestCase(Sentinel)]
    public async Task Validate_WhenLegacySingleOtherWithTextOnMultipleChoice_ShouldPassItem(string otherValue)
    {
        // Cenário: a mesma resposta antiga de escolha única, com "outro" acompanhado de otherText.
        // Objetivo: Garantir que conte como respondida.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var single = schema.Items.First(i => i.Type == ChecklistQuestionType.MultipleChoice);
        answers[single.Id] = new JsonObject { ["selectedOption"] = otherValue, ["otherText"] = "custom safeword" };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenLegacySingleOptionOnMultipleChoice_ShouldCountAsAnswered()
    {
        // Cenário: resposta salva como escolha única numa pergunta que passou a múltipla escolha.
        // Objetivo: Continuar contando como respondida até o app regravar no formato novo.
        // Arrange
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var safeword = schema.Items.Single(i => i.LegacyId == "item_safeword_system");
        answers[safeword.Id] = new JsonObject { ["selectedOption"] = safeword.Options[0].LegacyId };

        // Act
        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        // Assert
        safeword.Type.Should().Be(ChecklistQuestionType.MultipleChoice);
        result.IsValid.Should().BeTrue();
    }

    [TestCase("other")]
    [TestCase(Sentinel)]
    public async Task Validate_WhenMultipleChoiceOnlyOtherWithoutText_ShouldFail(string otherValue)
    {
        // Cenário: multiple_choice apenas com "outro" (legado ou sentinela), sem texto.
        // Objetivo: Garantir que conte como não respondida (CD-34).
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var multi = schema.Items.First(i => i.Type == ChecklistQuestionType.MultipleChoice);
        answers[multi.Id] = new JsonObject { ["selectedOptions"] = new JsonArray(otherValue) };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle(e => e.PropertyName == multi.Id);
    }

    [Test]
    public async Task Validate_WhenMultipleChoiceOtherWithRegularOption_ShouldPassItem()
    {
        // Cenário: multiple_choice com "outro" e uma opção regular, sem texto.
        // Objetivo: Garantir que conte como respondida.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var multi = schema.Items.First(i => i.Type == ChecklistQuestionType.MultipleChoice);
        answers[multi.Id] = new JsonObject
        {
            ["selectedOptions"] = new JsonArray(Sentinel, multi.Options[0].LegacyId)
        };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenMultipleChoiceOtherWithText_ShouldPassItem()
    {
        // Cenário: multiple_choice apenas com "outro" e otherText preenchido.
        // Objetivo: Garantir que conte como respondida.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var multi = schema.Items.First(i => i.Type == ChecklistQuestionType.MultipleChoice);
        answers[multi.Id] = new JsonObject
        {
            ["selectedOptions"] = new JsonArray(Sentinel),
            ["otherText"] = "something else"
        };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenRestrictedTextIsWhitespace_ShouldFail()
    {
        // Cenário: restricted_text com customText apenas com espaços.
        // Objetivo: Garantir que não conte como respondida.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var textItem = schema.Items.First(i => i.Type == ChecklistQuestionType.RestrictedText).Id;
        answers[textItem] = new JsonObject { ["customText"] = "   " };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenScaleMatrixHasOnlySecondaryScale_ShouldPassItem()
    {
        // Cenário: scale_matrix com apenas secondaryScale válida.
        // Objetivo: Manter o comportamento atual: conta como respondida.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var scale = schema.Items.First(i => i.Type == ChecklistQuestionType.ScaleMatrix).Id;
        answers[scale] = new JsonObject { ["secondaryScale"] = "curious" };

        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenAnswerIsPrefilled_ShouldCountAsUnanswered()
    {
        // Cenário: pergunta elegível ao perfil respondida com reviewStatus = prefilled.
        // Objetivo: Garantir que o pré-preenchimento não conte como respondida (CD-32).
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var eligible = schema.Items.First(i => i.ProfileEligible);

        var result = await _validator.ValidateAsync(CreateV2Input(schema, eligible, "prefilled"));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle(e => e.PropertyName == eligible.Id);
    }

    [Test]
    public async Task Validate_WhenV3ReviewStatusIsZero_ShouldCountAsUnanswered()
    {
        // Cenário: pergunta elegível ao perfil gravada em v3 com reviewStatus numérico 0 (Prefilled).
        // Objetivo: Garantir que o valor 0 não seja tratado como ausente e que não conte como respondida.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var eligible = schema.Items.First(i => i.ProfileEligible);
        var complete = ChecklistAnswersDocument.Parse(
            BuildCompleteAnswers(schema).ToJsonString(), schema.SchemaVersion, _catalog, _resolver);
        var root = JsonNode.Parse(complete.ToJson())!.AsObject();
        root["answers"]![eligible.QuestionUid]!.AsObject()["reviewStatus"] = 0;
        var document = ChecklistAnswersDocument.Parse(root.ToJsonString(), schema.SchemaVersion, _catalog, _resolver);

        var result = await _validator.ValidateAsync(new ChecklistCompletionValidationInput(schema.SchemaVersion, schema, document));

        document.SourceFormat.Should().Be(ChecklistAnswersFormatType.Numeric);
        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle(e => e.PropertyName == eligible.Id);
    }

    [TestCase("reviewed")]
    [TestCase(null)]
    public async Task Validate_WhenAnswerIsReviewedOrHasNoStatus_ShouldCountAsAnswered(string? reviewStatus)
    {
        // Cenário: pergunta elegível ao perfil com reviewStatus = reviewed ou ausente.
        // Objetivo: Garantir que ambos contem como respondida.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var eligible = schema.Items.First(i => i.ProfileEligible);

        var result = await _validator.ValidateAsync(CreateV2Input(schema, eligible, reviewStatus));

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenV1AndV2AreEquivalent_ShouldProduceSameMissingItems()
    {
        // Cenário: Corpus legado v1 e sua conversão para v2 (ToJson).
        // Objetivo: Garantir os mesmos itens pendentes nos dois formatos.
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var v1Json = ChecklistTestCorpus.LoadLegacyAnswersV1();
        var v1Document = ChecklistAnswersDocument.Parse(v1Json, CurrentVersion, _catalog, _resolver);
        var v2Document = ChecklistAnswersDocument.Parse(v1Document.ToStringsView(), CurrentVersion, _catalog, _resolver);

        var v1Result = await _validator.ValidateAsync(new ChecklistCompletionValidationInput(CurrentVersion, schema, v1Document));
        var v2Result = await _validator.ValidateAsync(new ChecklistCompletionValidationInput(CurrentVersion, schema, v2Document));

        v2Document.SourceFormat.Should().Be(ChecklistAnswersFormatType.Current);
        v1Result.Errors.Select(e => e.PropertyName).Should().Equal(v2Result.Errors.Select(e => e.PropertyName));
    }

    [TestCase("item_photos_videos")]
    [TestCase("item_fantasy_vore")]
    public async Task Validate_WhenConvertedQuestionHasOnlyLegacyScale_ShouldCountAsUnanswered(string legacyId)
    {
        // Cenário: resposta em escala gravada antes de a pergunta virar escolha única.
        // Objetivo: A escala antiga não conta como resposta na completude.
        var schema = _catalog.GetSchema(ChecklistVersionType.Complete, "3.1")!;
        var item = schema.Items.Single(i => i.LegacyId == legacyId);
        var root = new JsonObject
        {
            ["formatVersion"] = 3,
            ["answers"] = new JsonObject { [item.QuestionUid] = new JsonObject { ["primaryScale"] = 4 } }
        };
        var document = ChecklistAnswersDocument.Parse(
            root.ToJsonString(), schema.SchemaVersion, _catalog, _resolver, ChecklistVersionType.Complete);

        var result = await _validator.ValidateAsync(new ChecklistCompletionValidationInput(schema.SchemaVersion, schema, document));

        result.Errors.Should().Contain(e => e.PropertyName == item.Id);
    }

    [Test]
    public async Task Validate_WhenAnswersDocumentIsNull_ShouldFailWithNotObjectCode()
    {
        // Cenário: Documento nulo (JSON inválido ou não objeto).
        // Objetivo: Garantir a falha AnswersNotObject.
        var schema = _catalog.GetSchema(CurrentVersion)!;

        var result = await _validator.ValidateAsync(new ChecklistCompletionValidationInput(CurrentVersion, schema, null));

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.ErrorCode.EndsWith("AnswersNotObject", StringComparison.Ordinal));
    }

    [Test]
    public async Task Validate_WhenSchemaUnsupported_ShouldUseLocalizedKey()
    {
        // Cenário: Schema nulo (versão não suportada) com cultura pt-BR.
        // Objetivo: Garantir mensagem localizada de schema não suportado.
        CultureInfo.CurrentUICulture = new CultureInfo("pt-BR");
        var input = new ChecklistCompletionValidationInput("9.9.9", null, null);

        var result = await _validator.ValidateAsync(input);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e =>
            e.ErrorMessage.Contains("schema", StringComparison.OrdinalIgnoreCase)
            || e.ErrorMessage.Contains("não suportada", StringComparison.OrdinalIgnoreCase));
        _ = ValidationMessageKeys.ChecklistUnsupportedSchema;
    }

    [TestCase(ChecklistQuestionType.SingleChoice, 0)]
    [TestCase(ChecklistQuestionType.SingleChoice, 1)]
    [TestCase(ChecklistQuestionType.MultipleChoice, 0)]
    [TestCase(ChecklistQuestionType.RestrictedText, 0)]
    public async Task Validate_WhenNonScaleQuestionHasOptOut_ShouldCountAsAnswered(ChecklistQuestionType type, int optOut)
    {
        // Cenário: Recusa no lugar da resposta, inclusive o valor 0.
        // Objetivo: Contar como respondida (na Completa, que tem todos os tipos).
        // Arrange
        var schema = _catalog.GetSchema(ChecklistVersionType.Complete, CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        answers[schema.Items.First(i => i.Type == type).Id] = new JsonObject { ["optOut"] = optOut };

        // Act
        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenScaleQuestionOnlyHasOptOut_ShouldNotCountAsAnswered()
    {
        // Cenário: Recusa em pergunta de escala.
        // Objetivo: Não valer como resposta.
        // Arrange
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var scale = schema.Items.First(i => i.Type == ChecklistQuestionType.ScaleMatrix).Id;
        answers[scale] = new JsonObject { ["optOut"] = 0 };

        // Act
        var result = await _validator.ValidateAsync(CreateInput(schema, answers));

        // Assert
        result.Errors.Should().ContainSingle(e => e.PropertyName == scale);
    }

    [Test]
    public async Task Validate_WhenPrefilledAnswerHasOptOut_ShouldNotCountAsAnswered()
    {
        // Cenário: Recusa marcada como prefilled.
        // Objetivo: A revisão pendente continua valendo antes da recusa.
        // Arrange
        var schema = _catalog.GetSchema(CurrentVersion)!;
        var answers = BuildCompleteAnswers(schema);
        var item = schema.Items.First(i => i.Type == ChecklistQuestionType.RestrictedText);
        answers[item.Id] = new JsonObject { ["optOut"] = 0 };
        var root = JsonNode.Parse(CreateInput(schema, answers).Answers!.ToJson())!.AsObject();
        root["answers"]![item.QuestionUid]!.AsObject()["reviewStatus"] = 0;

        // Act
        var result = await _validator.ValidateAsync(CreateInput(schema, root));

        // Assert
        result.Errors.Should().ContainSingle(e => e.PropertyName == item.Id);
    }

    private ChecklistCompletionValidationInput CreateInput(ChecklistSchemaDefinition schema, JsonObject answers)
    {
        var document = ChecklistAnswersDocument.Parse(answers.ToJsonString(), schema.SchemaVersion, _catalog, _resolver, schema.VersionType);
        return new ChecklistCompletionValidationInput(schema.SchemaVersion, schema, document);
    }

    private ChecklistCompletionValidationInput CreateV2Input(
        ChecklistSchemaDefinition schema,
        ChecklistSchemaItemDefinition item,
        string? reviewStatus)
    {
        var complete = ChecklistAnswersDocument.Parse(
            BuildCompleteAnswers(schema).ToJsonString(), schema.SchemaVersion, _catalog, _resolver);
        var root = JsonNode.Parse(complete.ToJson())!.AsObject();
        var entry = root["answers"]![item.QuestionUid]!.AsObject();
        if (reviewStatus is not null)
        {
            entry["reviewStatus"] = reviewStatus;
        }

        var document = ChecklistAnswersDocument.Parse(root.ToJsonString(), schema.SchemaVersion, _catalog, _resolver);
        return new ChecklistCompletionValidationInput(schema.SchemaVersion, schema, document);
    }

    private static JsonObject BuildCompleteAnswers(ChecklistSchemaDefinition schema)
    {
        var answers = new JsonObject();
        foreach (var item in schema.Items)
        {
            answers[item.Id] = item.Type switch
            {
                ChecklistQuestionType.ScaleMatrix => new JsonObject { ["primaryScale"] = "enjoy" },
                ChecklistQuestionType.SingleChoice => new JsonObject { ["selectedOption"] = item.Options[0].LegacyId },
                ChecklistQuestionType.MultipleChoice => new JsonObject { ["selectedOptions"] = new JsonArray(item.Options[0].LegacyId) },
                ChecklistQuestionType.RestrictedText => new JsonObject { ["customText"] = "ok" },
                _ => new JsonObject()
            };
        }

        return answers;
    }
}
