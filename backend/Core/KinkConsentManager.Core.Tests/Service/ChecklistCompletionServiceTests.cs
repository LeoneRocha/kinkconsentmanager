using System.Text.Json.Nodes;
using System.Text.Json;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Tests.Infrastructure;
using KinkConsentManager.Core.Service.Services;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ChecklistCompletionServiceTests
{
    private ChecklistSchemaCatalog _catalog = null!;
    private ChecklistCompletionService _sut = null!;
    private Mock<IAppLogger> _loggerMock = null!;

    private int MinimalCount => _catalog.GetSchema("3.1")!.Items.Count;

    private int CompleteCount => _catalog.GetSchema(ChecklistVersionType.Complete, "3.1")!.Items.Count;

    private int SimplifiedCount => _catalog.GetSchema(ChecklistVersionType.Simplified, "3.1")!.Items.Count;

    [SetUp]
    public void SetUp()
    {
        var messagesMock = new Mock<IValidationMessageService>();
        messagesMock
            .Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<object[]>()))
            .Returns((string _, string fallback, object[] _) => fallback);

        _catalog = ChecklistCatalogTestFactory.Create();
        var validator = new ChecklistCompletionValidator(messagesMock.Object);
        _loggerMock = new Mock<IAppLogger>();
        _sut = new ChecklistCompletionService(_catalog, new ChecklistAnswerKeyResolver(_catalog), validator, _loggerMock.Object);
    }

    [Test]
    public async Task EvaluateAsync_WhenAllSchemaQuestionsAnswered_ShouldReturnComplete()
    {
        // Cenário: Todas as questões do schema 1.0.0 respondidas conforme o tipo de cada item.
        // Objetivo: Garantir que o serviço isolado retorne IsComplete=true e 0 itens pendentes.
        var completeJson = BuildCompleteAnswersJson();

        var result = await _sut.EvaluateAsync("1.0.0", completeJson);

        result.IsComplete.Should().BeTrue();
        result.TotalQuestions.Should().Be(MinimalCount);
        result.AnsweredQuestions.Should().Be(MinimalCount);
        result.MissingItemIds.Should().BeEmpty();
        result.ValidationFailures.Should().BeEmpty();
    }

    [Test]
    public async Task EvaluateAsync_WhenVersionTypeIsExplicitMinimalOrDefault_ShouldGiveSameResult()
    {
        // Cenário: Mesmas respostas completas avaliadas sem versionType (padrão) e com Minimal (0) explícito, na versão 3.1.
        // Objetivo: Resultado idêntico ao atual com a Mínima (todas as perguntas, nenhuma pendente).
        var completeJson = BuildCompleteAnswersJson("3.1");

        var byDefault = await _sut.EvaluateAsync("3.1", completeJson);
        var explicitMinimal = await _sut.EvaluateAsync("3.1", completeJson, ChecklistVersionType.Minimal);

        using (Assert.EnterMultipleScope())
        {
            explicitMinimal.IsComplete.Should().BeTrue();
            explicitMinimal.TotalQuestions.Should().Be(MinimalCount);
            explicitMinimal.MissingItemIds.Should().BeEmpty();
            explicitMinimal.TotalQuestions.Should().Be(byDefault.TotalQuestions);
            explicitMinimal.AnsweredQuestions.Should().Be(byDefault.AnsweredQuestions);
        }
    }

    [Test]
    public async Task EvaluateAsync_WhenVersionTypeHasNoCatalog_ShouldNotBeCompleteAndCountNoQuestions()
    {
        // Cenário: Checklist UserCustom (2), cujo catálogo vem do modelo e não de arquivo embutido.
        // Objetivo: Nunca contar as perguntas da Mínima; resultado incompleto, sem itens.
        var completeJson = BuildCompleteAnswersJson("3.1");

        var result = await _sut.EvaluateAsync("3.1", completeJson, ChecklistVersionType.UserCustom);

        using (Assert.EnterMultipleScope())
        {
            result.IsComplete.Should().BeFalse();
            result.TotalQuestions.Should().Be(0);
        }
    }

    [Test]
    public async Task EvaluateAsync_WhenVersionTypeIsCompleteAndOnlyMinimalQuestionsAnswered_ShouldCountTheCompleteCatalog()
    {
        // Cenário: Checklist Complete (1) com as perguntas da Mínima respondidas e nenhuma das novas.
        // Objetivo: Avaliar pelo catálogo da edição: total da Completa, respondidas as da Mínima, pendentes só as novas; a mesma resposta na Mínima é completa.
        var minimalAnswers = BuildCompleteAnswersJson("3.1");

        var complete = await _sut.EvaluateAsync("3.1", minimalAnswers, ChecklistVersionType.Complete);
        var minimal = await _sut.EvaluateAsync("3.1", minimalAnswers, ChecklistVersionType.Minimal);

        var minimalIds = _catalog.GetSchema("3.1")!.Items.Select(i => i.LegacyId).ToHashSet(StringComparer.Ordinal);
        using (Assert.EnterMultipleScope())
        {
            complete.IsComplete.Should().BeFalse();
            complete.TotalQuestions.Should().Be(CompleteCount);
            complete.AnsweredQuestions.Should().Be(MinimalCount);
            complete.MissingItemIds.Should().HaveCount(CompleteCount - MinimalCount);
            complete.MissingItemIds.Should().NotContain(id => minimalIds.Contains(id));
            minimal.IsComplete.Should().BeTrue();
            minimal.TotalQuestions.Should().Be(MinimalCount);
            minimal.MissingItemIds.Should().BeEmpty();
        }
    }

    [Test]
    public async Task EvaluateAsync_WhenVersionTypeIsCompleteAndAllCompleteQuestionsAnswered_ShouldReturnComplete()
    {
        // Cenário: Checklist Complete (1) com todas as perguntas respondidas, inclusive as que só existem na Completa.
        // Objetivo: Ler as respostas pelo catálogo da edição: completo e nenhuma pendente.
        var completeJson = BuildCompleteAnswersJson("3.1", ChecklistVersionType.Complete);

        var result = await _sut.EvaluateAsync("3.1", completeJson, ChecklistVersionType.Complete);

        using (Assert.EnterMultipleScope())
        {
            result.IsComplete.Should().BeTrue();
            result.TotalQuestions.Should().Be(CompleteCount);
            result.AnsweredQuestions.Should().Be(CompleteCount);
            result.MissingItemIds.Should().BeEmpty();
        }
    }

    [Test]
    public async Task EvaluateAsync_WhenCompleteOnlyAnswersAreEvaluatedAsMinimal_ShouldIgnoreThemAndStayComplete()
    {
        // Cenário: As respostas da Completa (formato legado) avaliadas como edição Mínima.
        // Objetivo: A Mínima não vê nem conta as perguntas só da Completa: continua completa.
        var completeJson = BuildCompleteAnswersJson("3.1", ChecklistVersionType.Complete);

        var result = await _sut.EvaluateAsync("3.1", completeJson, ChecklistVersionType.Minimal);

        using (Assert.EnterMultipleScope())
        {
            result.IsComplete.Should().BeTrue();
            result.TotalQuestions.Should().Be(MinimalCount);
        }
    }

    [Test]
    public async Task EvaluateAsync_WhenSimplifiedIsFullySkipped_ShouldBeComplete()
    {
        // Cenário: Checklist Simplificado (4) com todas as perguntas de escala no nível 0 (link Pular).
        // Objetivo: O nível 0 conta como respondido; o catálogo da edição marca o checklist como completo.
        var schema = _catalog.GetSchema(ChecklistVersionType.Simplified, "3.1")!;
        var answers = new JsonObject();
        foreach (var item in schema.Items)
        {
            answers[item.QuestionUid] = new JsonObject { ["primaryScale"] = 0 };
        }

        var json = new JsonObject { ["formatVersion"] = 3, ["answers"] = answers }.ToJsonString();

        var result = await _sut.EvaluateAsync("3.1", json, ChecklistVersionType.Simplified);

        using (Assert.EnterMultipleScope())
        {
            result.IsComplete.Should().BeTrue();
            result.TotalQuestions.Should().Be(SimplifiedCount);
            result.AnsweredQuestions.Should().Be(SimplifiedCount);
            result.MissingItemIds.Should().BeEmpty();
            result.ValidationFailures.Should().BeEmpty();
        }
    }

    [Test]
    public async Task EvaluateAsync_WhenCatalogGainedAQuestion_ShouldKeepItPendingWithoutError()
    {
        // Cenário: Documento salvo antes de uma pergunta ser incluída no catálogo (não a contém).
        // Objetivo: Avaliar sem erro e deixar só a pergunta nova pendente.
        // Arrange
        var added = _catalog.GetSchema("3.1")!.Items[^1];
        var answers = JsonNode.Parse(BuildCompleteAnswersJson("3.1"))!.AsObject();
        var map = answers["answers"]?.AsObject() ?? answers;
        map.Remove(added.LegacyId);
        map.Remove(added.QuestionUid);

        // Act
        var result = await _sut.EvaluateAsync("3.1", answers.ToJsonString());

        // Assert
        using (Assert.EnterMultipleScope())
        {
            result.IsComplete.Should().BeFalse();
            result.MissingItemIds.Should().Equal(added.LegacyId);
            result.AnsweredQuestions.Should().Be(MinimalCount - 1);
        }
    }

    [TestCase("1.0.0")]
    [TestCase("1.1.0")]
    [TestCase("2.0")]
    public async Task EvaluateAsync_WhenAllQuestionsAnsweredInAcceptedVersion_ShouldReturnComplete(string schemaVersion)
    {
        // Cenário: Checklist salvo como 1.0.0 / 1.1.0 (legadas) ou 2.0 (atual) com todas as perguntas respondidas.
        // Objetivo: Garantir que as duas versões aceitas sejam avaliadas como completas.
        var completeJson = BuildCompleteAnswersJson(schemaVersion);

        var result = await _sut.EvaluateAsync(schemaVersion, completeJson);

        result.IsComplete.Should().BeTrue();
        result.MissingItemIds.Should().BeEmpty();
        result.ValidationFailures.Should().BeEmpty();
    }

    [Test]
    public async Task EvaluateAsync_WhenAnswersJsonIsPartial_ShouldReturnIncompleteWithMissingIds()
    {
        // Cenário: Apenas uma questão respondida no JSON.
        // Objetivo: Garantir que IsComplete seja false e MissingItemIds liste todas as demais questões pendentes.
        var result = await _sut.EvaluateAsync("1.0.0", "{\"item_safeword_system\":{\"selectedOption\":\"opt_sw_traffic_light\"}}");

        result.IsComplete.Should().BeFalse();
        result.TotalQuestions.Should().Be(MinimalCount);
        result.AnsweredQuestions.Should().Be(1);
        result.MissingItemIds.Should().HaveCount(MinimalCount - 1);
    }

    [Test]
    public async Task EvaluateAsync_WhenJsonIsInvalidOrSchemaUnsupported_ShouldReturnIncomplete()
    {
        // Cenário: JSON malformado ou versão de schema inexistente.
        // Objetivo: Garantir tratamento seguro sem exceções e retorno IsComplete=false.
        var invalidJsonResult = await _sut.EvaluateAsync("1.0.0", "{invalid");
        var unsupportedSchemaResult = await _sut.EvaluateAsync("9.9.9", "{}");

        invalidJsonResult.IsComplete.Should().BeFalse();
        invalidJsonResult.ValidationFailures.Should().NotBeEmpty();

        unsupportedSchemaResult.IsComplete.Should().BeFalse();
        unsupportedSchemaResult.TotalQuestions.Should().Be(0);
        unsupportedSchemaResult.ValidationFailures.Should().NotBeEmpty();
    }

    [Test]
    public async Task EvaluateAsync_WhenV2HasUnknownKey_ShouldReturnIncompleteWithoutLoggingContent()
    {
        // Cenário: Documento v2 com chave desconhecida contendo um marcador de conteúdo sensível.
        // Objetivo: Garantir resultado incompleto sem exceção e sem eco do conteúdo no log.
        const string marker = "SENSITIVE_MARKER_123";
        var json = "{\"formatVersion\":2,\"answers\":{\"" + marker + "\":{\"primaryScale\":\"enjoy\"}}}";

        var result = await _sut.EvaluateAsync("2.0", json);

        result.IsComplete.Should().BeFalse();
        result.ValidationFailures.Should().NotBeEmpty();
        _loggerMock.Invocations
            .SelectMany(i => i.Arguments.Select(a => a?.ToString() ?? string.Empty))
            .Should().NotContain(a => a.Contains(marker, StringComparison.Ordinal));
    }

    private string BuildCompleteAnswersJson(string schemaVersion = "1.0.0", ChecklistVersionType versionType = ChecklistVersionType.Minimal)
    {
        var schema = _catalog.GetSchema(versionType, schemaVersion)!;
        var map = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var item in schema.Items)
        {
            map[item.Id] = item.Type switch
            {
                ChecklistQuestionType.ScaleMatrix => new { primaryScale = "enjoy" },
                ChecklistQuestionType.SingleChoice => new { selectedOption = item.Options[0].LegacyId },
                ChecklistQuestionType.MultipleChoice => new { selectedOptions = new[] { item.Options[0].LegacyId } },
                ChecklistQuestionType.RestrictedText => new { customText = "Nota de segurança" },
                _ => new { primaryScale = "not_applicable" }
            };
        }

        return JsonSerializer.Serialize(map);
    }
}
