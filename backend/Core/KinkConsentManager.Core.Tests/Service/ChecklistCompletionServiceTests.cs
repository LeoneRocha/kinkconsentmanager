using System.Text.Json;
using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.Services;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ChecklistCompletionServiceTests
{
    private EmbeddedChecklistSchemaCatalog _catalog = null!;
    private ChecklistCompletionService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        var messagesMock = new Mock<IValidationMessageService>();
        messagesMock
            .Setup(m => m.GetMessage(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<object[]>()))
            .Returns((string _, string fallback, object[] _) => fallback);

        _catalog = new EmbeddedChecklistSchemaCatalog();
        var validator = new ChecklistCompletionValidator(messagesMock.Object);
        var loggerMock = new Mock<IAppLogger>();
        _sut = new ChecklistCompletionService(_catalog, validator, loggerMock.Object);
    }

    [Test]
    public async Task EvaluateAsync_WhenAllSchemaQuestionsAnswered_ShouldReturnComplete()
    {
        // Cenário: Todas as 51 questões do schema 1.0.0 respondidas conforme o tipo de cada item.
        // Objetivo: Garantir que o serviço isolado retorne IsComplete=true e 0 itens pendentes.
        var completeJson = BuildCompleteAnswersJson();

        var result = await _sut.EvaluateAsync("1.0.0", completeJson);

        result.IsComplete.Should().BeTrue();
        result.TotalQuestions.Should().Be(51);
        result.AnsweredQuestions.Should().Be(51);
        result.MissingItemIds.Should().BeEmpty();
        result.ValidationFailures.Should().BeEmpty();
    }

    [Test]
    public async Task EvaluateAsync_WhenAnswersJsonIsPartial_ShouldReturnIncompleteWithMissingIds()
    {
        // Cenário: Apenas uma questão respondida no JSON.
        // Objetivo: Garantir que IsComplete seja false e MissingItemIds liste as 50 questões pendentes.
        var result = await _sut.EvaluateAsync("1.0.0", "{\"item_safeword_system\":{\"selectedOption\":\"opt_sw_traffic_light\"}}");

        result.IsComplete.Should().BeFalse();
        result.TotalQuestions.Should().Be(51);
        result.AnsweredQuestions.Should().Be(1);
        result.MissingItemIds.Should().HaveCount(50);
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

    private string BuildCompleteAnswersJson()
    {
        var schema = _catalog.GetSchema("1.0.0")!;
        var map = new Dictionary<string, object>(StringComparer.Ordinal);
        foreach (var item in schema.Items)
        {
            map[item.Id] = item.Type switch
            {
                "scale_matrix" => new { primaryScale = "enjoy" },
                "single_choice" => new { selectedOption = "opt_sw_traffic_light" },
                "multiple_choice" => new { selectedOptions = new[] { "opt_a" } },
                "restricted_text" => new { customText = "Nota de segurança" },
                _ => new { primaryScale = "not_applicable" }
            };
        }

        return JsonSerializer.Serialize(map);
    }
}
