using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Models;

/// <summary>Documentos gravados antes de o catálogo perder perguntas ou opções, e perguntas de outra edição.</summary>
[TestFixture]
public sealed class ChecklistCatalogChangesTests
{
    private const string Version = "3.1";
    private const string RemovedUid = "question_00000000-0000-4000-8000-000000000000";
    private const string RemovedOptionUid = "option_00000000-0000-4000-8000-000000000000";

    private ChecklistSchemaCatalog _catalog = null!;

    [SetUp]
    public void SetUp() => _catalog = ChecklistCatalogTestFactory.Create();

    private ChecklistAnswersDocument Parse(string json, ChecklistVersionType versionType = ChecklistVersionType.Complete) =>
        ChecklistAnswersDocument.Parse(json, Version, _catalog, new ChecklistAnswerKeyResolver(_catalog), versionType);

    private ChecklistSchemaItemDefinition First(ChecklistQuestionType type) =>
        _catalog.GetSchema(ChecklistVersionType.Complete, Version)!.Items.First(i => i.Type == type);

    private ChecklistSchemaItemDefinition CompleteOnly()
    {
        var minimal = _catalog.GetSchema(Version)!.Items.Select(i => i.QuestionUid).ToHashSet(StringComparer.Ordinal);
        return _catalog.GetSchema(ChecklistVersionType.Complete, Version)!.Items
            .First(i => !minimal.Contains(i.QuestionUid) && i.Type == ChecklistQuestionType.ScaleMatrix);
    }

    [TestCase(2)]
    [TestCase(3)]
    public void Parse_WhenQuestionWasRemoved_ShouldDiscardAndCountIt(int formatVersion)
    {
        // Cenário: v2/v3 com uma pergunta removida e outra válida.
        // Objetivo: Ler só a válida, sem erro, contando o descarte.
        // Arrange
        var valid = First(ChecklistQuestionType.ScaleMatrix);
        var json = $$$$"""{"formatVersion":{{{{formatVersion}}}},"answers":{"{{{{RemovedUid}}}}":{"selectedOption":"x"},"{{{{valid.QuestionUid}}}}":{}}}""";

        // Act
        var document = Parse(json);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers.Keys.Should().Equal(valid.QuestionUid);
            document.DiscardedUnknownKeys.Should().Be(1);
            document.ToJson().Should().NotContain(RemovedUid);
        }
    }

    [Test]
    public void Parse_WhenInnerQuestionUidWasRemoved_ShouldDiscardTheEntry()
    {
        // Cenário: A chave é de uma pergunta existente, mas o questionUid interno foi removido (o UID prevalece).
        // Objetivo: Descartar a entrada.
        // Arrange
        var valid = First(ChecklistQuestionType.ScaleMatrix);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{valid.QuestionUid}}}}":{"questionUid":"{{{{RemovedUid}}}}"}}}""";

        // Act
        var document = Parse(json);

        // Assert
        document.Answers.Should().BeEmpty();
    }

    [Test]
    public void Parse_WhenOneOfTheOptionsWasRemoved_ShouldKeepTheOthers()
    {
        // Cenário: Múltipla escolha com uma opção existente e uma removida.
        // Objetivo: Manter a resposta só com a opção existente.
        // Arrange
        var question = First(ChecklistQuestionType.MultipleChoice);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"selectedOptionUids":["{{{{RemovedOptionUid}}}}","{{{{question.Options[0].OptionUid}}}}"]}}}""";

        // Act
        var document = Parse(json);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers[question.QuestionUid].SelectedOptionUids.Should().Equal(question.Options[0].OptionUid);
            document.DiscardedUnknownOptions.Should().Be(1);
        }
    }

    [Test]
    public void Parse_WhenAllOptionsWereRemoved_ShouldDiscardTheEntry()
    {
        // Cenário: Múltipla escolha só com opção removida.
        // Objetivo: Sem conteúdo, a resposta sai inteira.
        // Arrange
        var question = First(ChecklistQuestionType.MultipleChoice);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"selectedOptionUids":["{{{{RemovedOptionUid}}}}"]}}}""";

        // Act
        var document = Parse(json);

        // Assert
        document.Answers.Should().BeEmpty();
    }

    [TestCase(2)]
    [TestCase(3)]
    public void Parse_WhenQuestionBelongsToAnotherEdition_ShouldStillThrow(int formatVersion)
    {
        // Cenário: Resposta de pergunta só da Completa lida como Mínima.
        // Objetivo: Não perder em silêncio: continua recusada.
        // Arrange
        var json = $$$$"""{"formatVersion":{{{{formatVersion}}}},"answers":{"{{{{CompleteOnly().QuestionUid}}}}":{"primaryScale":1}}}""";

        // Act
        var act = () => Parse(json, ChecklistVersionType.Minimal);

        // Assert
        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.UnknownQuestionKey);
    }

    [Test]
    public void Parse_WhenScaleQuestionReceivesAnOption_ShouldStillThrow()
    {
        // Cenário: Opção enviada em pergunta sem opções (tipo incompatível).
        // Objetivo: Continuar recusada.
        // Arrange
        var question = First(ChecklistQuestionType.ScaleMatrix);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"selectedOptionUid":"{{{{RemovedOptionUid}}}}"}}}""";

        // Act
        var act = () => Parse(json);

        // Assert
        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.UnknownOption);
    }

    [TestCase(2)]
    [TestCase(3)]
    public void Parse_WhenOptionBelongsToAnotherQuestion_ShouldStillThrow(int formatVersion)
    {
        // Cenário: Opção que existe no catálogo, mas é de outra pergunta.
        // Objetivo: Continuar recusada.
        // Arrange
        var question = First(ChecklistQuestionType.MultipleChoice);
        var other = _catalog.GetSchema(ChecklistVersionType.Complete, Version)!.Items
            .First(i => i.Options.Count > 0 && i.QuestionUid != question.QuestionUid);
        var json = $$$$"""{"formatVersion":{{{{formatVersion}}}},"answers":{"{{{{question.QuestionUid}}}}":{"selectedOptionUids":["{{{{other.Options[0].OptionUid}}}}"]}}}""";

        // Act
        var act = () => Parse(json);

        // Assert
        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.UnknownOption);
    }

    [TestCase("123")]
    [TestCase("\"\"")]
    public void Parse_WhenLegacyMapHasOptionWithoutIdentifier_ShouldStayTolerant(string item)
    {
        // Cenário: v1 com item de opção não textual ou vazio.
        // Objetivo: O v1 descarta e conta, sem erro.
        // Arrange
        var question = First(ChecklistQuestionType.MultipleChoice);
        var json = $$$$"""{"{{{{question.LegacyId}}}}":{"selectedOptions":[{{{{item}}}}]}}""";

        // Act
        var document = Parse(json);

        // Assert
        document.DiscardedUnknownOptions.Should().Be(1);
    }
}
