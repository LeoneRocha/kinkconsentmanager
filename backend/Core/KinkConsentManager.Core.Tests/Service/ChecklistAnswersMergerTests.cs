using System.Text.Json.Nodes;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Service.Services;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ChecklistAnswersMergerTests
{
    private const string MinimalUid = "question_00000000-0000-0000-0000-000000000001";
    private const string ForeignUid = "question_00000000-0000-0000-0000-0000000000aa";

    private static readonly HashSet<string> MinimalUids = new(StringComparer.Ordinal) { MinimalUid };

    private static string Doc(params (string Uid, int Scale)[] entries) =>
        "{\"formatVersion\":3,\"answers\":{"
        + string.Join(",", entries.Select(e => $"\"{e.Uid}\":{{\"questionUid\":\"{e.Uid}\",\"primaryScale\":{e.Scale}}}"))
        + "}}";

    [Test]
    public void MergePreservingOutsideMinimal_WhenStoredHasForeignAnswer_ShouldKeepItAndApplyIncomingMinimal()
    {
        // Cenário: salvo tem uma resposta da Mínima (1) e uma fora dela (5); o PUT traz a da Mínima com 4.
        // Objetivo: manter a de fora e aplicar a enviada.
        var stored = Doc((MinimalUid, 1), (ForeignUid, 5));
        var incoming = Doc((MinimalUid, 4));

        var merged = JsonNode.Parse(ChecklistAnswersMerger.MergePreservingOutsideMinimal(stored, incoming, MinimalUids))!;

        var answers = merged["answers"]!.AsObject();
        Assert.Multiple(() =>
        {
            Assert.That(answers[MinimalUid]!["primaryScale"]!.GetValue<int>(), Is.EqualTo(4));
            Assert.That(answers[ForeignUid]!["primaryScale"]!.GetValue<int>(), Is.EqualTo(5));
            Assert.That(merged["formatVersion"]!.GetValue<int>(), Is.EqualTo(3));
        });
    }

    [Test]
    public void MergePreservingOutsideMinimal_WhenStoredForeignAnswerIsOptOut_ShouldKeepIt()
    {
        // Cenário: a resposta fora da Mínima é uma recusa com valor 0.
        // Objetivo: preservar o optOut na mescla do app antigo.
        // Arrange
        var stored = "{\"formatVersion\":3,\"answers\":{\"" + ForeignUid + "\":{\"optOut\":0}}}";

        // Act
        var merged = JsonNode.Parse(ChecklistAnswersMerger.MergePreservingOutsideMinimal(stored, Doc((MinimalUid, 4)), MinimalUids))!;

        // Assert
        Assert.That(merged["answers"]![ForeignUid]!["optOut"]!.GetValue<int>(), Is.EqualTo(0));
    }

    [Test]
    public void MergePreservingOutsideMinimal_WhenIncomingOmitsMinimalAnswer_ShouldNotResurrectStoredMinimalAnswer()
    {
        // Cenário: o app antigo apagou a resposta da Mínima (ausente no PUT).
        // Objetivo: a da Mínima some (o app antigo é a fonte da verdade dela); a de fora é mantida.
        var merged = JsonNode.Parse(ChecklistAnswersMerger.MergePreservingOutsideMinimal(
            Doc((MinimalUid, 1), (ForeignUid, 5)), Doc(), MinimalUids))!;

        var answers = merged["answers"]!.AsObject();
        Assert.Multiple(() =>
        {
            Assert.That(answers.ContainsKey(MinimalUid), Is.False);
            Assert.That(answers.ContainsKey(ForeignUid), Is.True);
        });
    }

    [Test]
    public void MergePreservingOutsideMinimal_WhenStoredIsCorruptedJson_ShouldThrowInvalidJsonWithoutLeakingContent()
    {
        // Cenário: JSON salvo corrompido, com um trecho sensível.
        // Objetivo: lançar erro tipado cuja mensagem não carrega o conteúdo.
        var ex = Assert.Throws<ChecklistAnswersFormatException>(() =>
            ChecklistAnswersMerger.MergePreservingOutsideMinimal("{\"secret-text\": oops", Doc(), MinimalUids));

        Assert.Multiple(() =>
        {
            Assert.That(ex!.Error, Is.EqualTo(ChecklistAnswersFormatErrorType.InvalidJson));
            Assert.That(ex.Message, Does.Not.Contain("secret-text"));
            Assert.That(ex.InnerException, Is.Null);
        });
    }

    [TestCase("{\"formatVersion\":3}")]
    [TestCase("{\"item_rope\":{\"primaryScale\":\"enjoy\"}}")]
    [TestCase("[]")]
    public void MergePreservingOutsideMinimal_WhenStoredIsNotV3_ShouldThrowInvalidStructure(string stored)
    {
        // Cenário: salvo sem o objeto "answers" (v1, array ou sem o mapa).
        // Objetivo: recusar em vez de substituir sem aviso.
        var ex = Assert.Throws<ChecklistAnswersFormatException>(() =>
            ChecklistAnswersMerger.MergePreservingOutsideMinimal(stored, Doc(), MinimalUids));

        Assert.That(ex!.Error, Is.EqualTo(ChecklistAnswersFormatErrorType.InvalidStructure));
    }
}
