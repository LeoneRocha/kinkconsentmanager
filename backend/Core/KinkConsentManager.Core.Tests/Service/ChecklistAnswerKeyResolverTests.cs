using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Service;

[TestFixture]
public sealed class ChecklistAnswerKeyResolverTests
{
    private const string Version = "2.0";
    private const string QuestionLegacyId = "item_safeword_system";
    private const string QuestionUid = "question_591cbd02-c955-4f49-a254-2b417284c1e3";
    private const string OptionLegacyId = "opt_sw_traffic_light";
    private const string OptionUid = "option_43807552-784b-4899-87bc-8ef0526694f6";
    private const string OtherQuestionUid = "question_94e77a2f-42f2-4a07-a404-c79e7813ccb9";

    private ChecklistAnswerKeyResolver _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _sut = new ChecklistAnswerKeyResolver(ChecklistCatalogTestFactory.Create());
    }

    [Test]
    public void TryResolveQuestion_WhenUidOrLegacyId_ShouldResolveSameQuestion()
    {
        // Cenário: A mesma pergunta consultada pelo UID e pelo ID legado.
        // Objetivo: Garantir a ida e volta UID <-> ID legado.
        var byUid = _sut.TryResolveQuestion(Version, QuestionUid, out var fromUid);
        var byLegacy = _sut.TryResolveQuestion(Version, QuestionLegacyId, out var fromLegacy);

        using (Assert.EnterMultipleScope())
        {
            byUid.Should().BeTrue();
            byLegacy.Should().BeTrue();
            fromUid.Should().BeSameAs(fromLegacy);
            fromUid!.QuestionUid.Should().Be(QuestionUid);
            fromUid.LegacyId.Should().Be(QuestionLegacyId);
        }
    }

    [Test]
    public void TryResolveOption_WhenUidOrLegacyId_ShouldResolveSameOption()
    {
        // Cenário: A mesma opção consultada por UID e por ID legado, com a pergunta pai em ambas as formas.
        // Objetivo: Garantir a ida e volta UID <-> ID legado também para opções.
        var byUid = _sut.TryResolveOption(Version, QuestionUid, OptionUid, out var fromUid);
        var byLegacy = _sut.TryResolveOption(Version, QuestionLegacyId, OptionLegacyId, out var fromLegacy);

        using (Assert.EnterMultipleScope())
        {
            byUid.Should().BeTrue();
            byLegacy.Should().BeTrue();
            fromUid.Should().BeSameAs(fromLegacy);
            fromUid!.OptionUid.Should().Be(OptionUid);
            fromUid.LegacyId.Should().Be(OptionLegacyId);
            fromUid.QuestionUid.Should().Be(QuestionUid);
        }
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("   ")]
    [TestCase("item_unknown")]
    [TestCase("question_00000000-0000-0000-0000-000000000000")]
    [TestCase(OptionUid)]
    public void TryResolveQuestion_WhenKeyIsUnknown_ShouldReturnFalseWithoutThrowing(string? key)
    {
        // Cenário: Chave nula, vazia, desconhecida ou que pertence a outro tipo de entidade.
        // Objetivo: Devolver falso sem lançar exceção.
        var act = () => _sut.TryResolveQuestion(Version, key, out _);

        act.Should().NotThrow();
        _sut.TryResolveQuestion(Version, key, out var question).Should().BeFalse();
        question.Should().BeNull();
    }

    [Test]
    public void TryResolveOption_WhenOptionDoesNotBelongToQuestion_ShouldReturnFalse()
    {
        // Cenário: Opção válida consultada sob outra pergunta; e opção desconhecida.
        // Objetivo: Resolver a opção somente dentro da pergunta pai, sem lançar exceção.
        using (Assert.EnterMultipleScope())
        {
            _sut.TryResolveOption(Version, OtherQuestionUid, OptionUid, out _).Should().BeFalse();
            _sut.TryResolveOption(Version, QuestionUid, "opt_unknown", out _).Should().BeFalse();
            _sut.TryResolveOption(Version, QuestionUid, null, out _).Should().BeFalse();
            _sut.TryResolveOption("9.9.9", QuestionUid, OptionUid, out _).Should().BeFalse();
        }
    }

    [Test]
    public void TryNormalizeQuestionPair_WhenPairDiverges_ShouldPreferUidAndCorrectLegacyId()
    {
        // Cenário: UID de uma pergunta com ID legado de outra (R-08).
        // Objetivo: Valer o UID e devolver o par canônico do catálogo.
        var ok = _sut.TryNormalizeQuestionPair(Version, QuestionUid, "item_cuddling_affection", out var question);

        using (Assert.EnterMultipleScope())
        {
            ok.Should().BeTrue();
            question!.QuestionUid.Should().Be(QuestionUid);
            question.LegacyId.Should().Be(QuestionLegacyId);
        }
    }

    [Test]
    public void TryNormalizeQuestionPair_WhenOnlyOneSideIsKnown_ShouldCompleteThePair()
    {
        // Cenário: Só o ID legado, só o UID, UID desconhecido com legado válido, e nenhum válido.
        // Objetivo: Completar o par quando possível e falhar sem exceção quando não.
        using (Assert.EnterMultipleScope())
        {
            _sut.TryNormalizeQuestionPair(Version, null, QuestionLegacyId, out var fromLegacy).Should().BeTrue();
            fromLegacy!.QuestionUid.Should().Be(QuestionUid);
            _sut.TryNormalizeQuestionPair(Version, QuestionUid, null, out var fromUid).Should().BeTrue();
            fromUid!.LegacyId.Should().Be(QuestionLegacyId);
            _sut.TryNormalizeQuestionPair(Version, "question_unknown", QuestionLegacyId, out var fallback).Should().BeTrue();
            fallback!.QuestionUid.Should().Be(QuestionUid);
            _sut.TryNormalizeQuestionPair(Version, "x", "y", out _).Should().BeFalse();
        }
    }

    [Test]
    public void TryNormalizeOptionPair_ShouldReturnCanonicalPair()
    {
        // Cenário: Par de opção com UID, só com legado, e divergente.
        // Objetivo: Devolver sempre o par canônico (UID vale quando resolve).
        using (Assert.EnterMultipleScope())
        {
            _sut.TryNormalizeOptionPair(Version, QuestionUid, OptionUid, null, out var a).Should().BeTrue();
            a!.LegacyId.Should().Be(OptionLegacyId);
            _sut.TryNormalizeOptionPair(Version, QuestionLegacyId, null, OptionLegacyId, out var b).Should().BeTrue();
            b!.OptionUid.Should().Be(OptionUid);
            _sut.TryNormalizeOptionPair(Version, QuestionUid, OptionUid, "opt_sw_custom_word", out var c).Should().BeTrue();
            c!.LegacyId.Should().Be(OptionLegacyId);
            _sut.TryNormalizeOptionPair(Version, QuestionUid, "x", "y", out _).Should().BeFalse();
        }
    }
}
