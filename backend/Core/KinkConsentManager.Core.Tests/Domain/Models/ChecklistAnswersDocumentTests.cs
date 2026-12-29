using System.Text.Json;
using System.Text.Json.Nodes;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Models;

[TestFixture]
public sealed class ChecklistAnswersDocumentTests
{
    private const string Version = "2.0";
    private const string ScaleLegacyId = "item_edging";
    private const string OtherScaleLegacyId = "item_blindfold";
    private const string SingleLegacyId = "item_safeword_system";
    private const string MultipleLegacyId = "item_aftercare_preferences";
    private const string TextLegacyId = "item_medical_allergies";
    private const string Sentinel = "__other__";
    private const string UnknownOptionUid = "option_00000000-0000-0000-0000-000000000000";

    private ChecklistSchemaCatalog _catalog = null!;
    private ChecklistAnswerKeyResolver _resolver = null!;

    [SetUp]
    public void SetUp()
    {
        _catalog = ChecklistCatalogTestFactory.Create();
        _resolver = new ChecklistAnswerKeyResolver(_catalog);
    }

    private static string LoadCorpus() => ChecklistTestCorpus.LoadLegacyAnswersV1();

    [Test]
    public void Parse_WhenLegacyMap_ShouldNormalizeKeysToQuestionUid()
    {
        // Cenário: Mapa plano v1 chaveado por ID legado.
        // Objetivo: Garantir que as respostas passam a ser indexadas por questionUid com o ID legado preservado.
        var question = Question(ScaleLegacyId);
        var json = $$$$"""{"{{{{ScaleLegacyId}}}}":{"primaryScale":"enjoy","secondaryScale":"curious"}}""";

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        using (Assert.EnterMultipleScope())
        {
            document.SourceFormat.Should().Be(ChecklistAnswersFormatType.Legacy);
            document.Answers.Should().ContainKey(question.QuestionUid);
            document.Answers[question.QuestionUid].LegacyId.Should().Be(ScaleLegacyId);
            document.Answers[question.QuestionUid].PrimaryScale.Should().Be(ChecklistScaleLevelType.Enjoy);
            document.Answers[question.QuestionUid].SecondaryScale.Should().Be(ChecklistScaleLevelType.Curious);
            document.Answers[question.QuestionUid].Origin.Should().Be(ChecklistItemOriginType.Base);
            document.Answers[question.QuestionUid].ReviewStatus.Should().BeNull();
        }
    }

    [Test]
    public void Parse_WhenUnknownFormatVersion_ShouldThrowTypedException()
    {
        // Cenário: formatVersion maior que o conhecido (4).
        // Objetivo: Garantir erro tipado UnknownFormatVersion.
        var act = () => ChecklistAnswersDocument.Parse("""{"formatVersion":4,"answers":{}}""", Version, _catalog, _resolver);

        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.UnknownFormatVersion);
    }

    [Test]
    public void Parse_WhenPairDiverges_ShouldKeepUidAndCorrectLegacyId()
    {
        // Cenário: v2 com questionUid de uma pergunta e legacyId de outra.
        // Objetivo: Garantir que o UID prevalece e o legacyId é corrigido pelo catálogo (R-08).
        var question = Question(ScaleLegacyId);
        var json = $$$$"""
            {"formatVersion":2,"answers":{"{{{{question.QuestionUid}}}}":{
              "questionUid":"{{{{question.QuestionUid}}}}","legacyId":"{{{{OtherScaleLegacyId}}}}","primaryScale":"enjoy"}}}
            """;

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        using (Assert.EnterMultipleScope())
        {
            document.Answers.Should().ContainSingle();
            document.Answers[question.QuestionUid].LegacyId.Should().Be(ScaleLegacyId);
        }
    }

    [Test]
    public void Parse_WhenV2KeyIsLegacyId_ShouldNormalizeToUid()
    {
        // Cenário: v2 cuja chave é o ID legado.
        // Objetivo: Garantir a normalização para questionUid na leitura.
        var question = Question(ScaleLegacyId);
        var json = $$$$"""{"formatVersion":2,"answers":{"{{{{ScaleLegacyId}}}}":{"primaryScale":"enjoy"}}}""";

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        document.Answers.Should().ContainKey(question.QuestionUid);
    }

    [Test]
    public void Parse_WhenV2UnknownKey_ShouldDiscardAndCount()
    {
        // Cenário: v2 com chave de pergunta que não existe em nenhum catálogo.
        // Objetivo: Descartar e contar, sem erro.
        var json = """{"formatVersion":2,"answers":{"question_00000000-0000-0000-0000-000000000000":{"primaryScale":"enjoy"}}}""";

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        using (Assert.EnterMultipleScope())
        {
            document.Answers.Should().BeEmpty();
            document.DiscardedUnknownKeys.Should().Be(1);
        }
    }

    [Test]
    public void Parse_WhenV2UnknownOption_ShouldDiscardTheOptionAndTheEmptyEntry()
    {
        // Cenário: v2 cuja única opção não existe na pergunta.
        // Objetivo: Descartar a opção e, sem conteúdo restante, a resposta inteira.
        var json = $$$$"""{"formatVersion":2,"answers":{"{{{{SingleLegacyId}}}}":{"selectedOption":"opt_does_not_exist"}}}""";

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        using (Assert.EnterMultipleScope())
        {
            document.Answers.Should().BeEmpty();
            document.DiscardedUnknownOptions.Should().Be(1);
        }
    }

    [Test]
    public void Parse_WhenV1UnknownKeyAndOption_ShouldDiscardAndCount()
    {
        // Cenário: v1 tolerante com uma chave e uma opção desconhecidas.
        // Objetivo: Garantir descarte e contagem, sem falhar.
        var json = $$$$"""
            {"item_unknown":{"primaryScale":"enjoy"},
             "{{{{ScaleLegacyId}}}}":{"primaryScale":"enjoy"},
             "{{{{SingleLegacyId}}}}":{"selectedOption":"opt_does_not_exist"}}
            """;

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        using (Assert.EnterMultipleScope())
        {
            document.DiscardedUnknownKeys.Should().Be(1);
            document.DiscardedUnknownOptions.Should().Be(1);
            document.Answers.Keys.Should().Equal(Question(ScaleLegacyId).QuestionUid);
        }
    }

    [Test]
    public void Parse_WhenLegacyOther_ShouldNormalizeToSentinel()
    {
        // Cenário: escolha única e múltipla com o legado "other".
        // Objetivo: Garantir a normalização para "__other__" (D-17) em ID e UID.
        var json = $$$$"""
            {"{{{{SingleLegacyId}}}}":{"selectedOption":"other","otherText":"x"},
             "{{{{MultipleLegacyId}}}}":{"selectedOptions":["other"],"otherText":"y"}}
            """;

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        var single = document.Answers[Question(SingleLegacyId).QuestionUid];
        var multiple = document.Answers[Question(MultipleLegacyId).QuestionUid];
        using (Assert.EnterMultipleScope())
        {
            single.SelectedOption.Should().Be(Sentinel);
            single.SelectedOptionUid.Should().Be(Sentinel);
            multiple.SelectedOptions.Should().Equal(Sentinel);
            multiple.SelectedOptionUids.Should().Equal(Sentinel);
        }
    }

    [Test]
    public void Parse_WhenSentinelOther_ShouldKeepSentinel()
    {
        // Cenário: escolha única com o sentinela "__other__" já gravado pelo FE.
        // Objetivo: Garantir que o sentinela permanece.
        var json = $$$$"""{"{{{{SingleLegacyId}}}}":{"selectedOption":"__other__","otherText":"x"}}""";

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        document.Answers[Question(SingleLegacyId).QuestionUid].SelectedOptionUid.Should().Be(Sentinel);
    }

    [Test]
    public void ToJson_WhenOptionUidsContainNull_ShouldEmitSentinelString()
    {
        // Cenário: rascunho exportado do FE com null em selectedOptionUids.
        // Objetivo: Garantir que o parser aceita null e a saída grava "__other__" como string.
        var question = Question(MultipleLegacyId);
        var option = question.Options[0];
        var json = $$$$"""
            {"formatVersion":2,"answers":{"{{{{question.QuestionUid}}}}":{
              "selectedOptionUids":["{{{{option.OptionUid}}}}",null],
              "selectedOptions":["{{{{option.LegacyId}}}}","__other__"],"otherText":"z"}}}
            """;

        var output = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver).ToJson();

        var entry = JsonNode.Parse(output)!["answers"]![question.QuestionUid]!;
        using (Assert.EnterMultipleScope())
        {
            entry["selectedOptionUids"]!.AsArray().Select(n => n!.GetValue<string>())
                .Should().Equal(option.OptionUid, Sentinel);
            entry["selectedOptions"]!.AsArray().Select(n => n!.GetValue<string>())
                .Should().Equal(option.LegacyId, Sentinel);
        }
    }

    [Test]
    public void ToJson_WhenRoundTripped_ShouldBeIdempotent()
    {
        // Cenário: v1 -> ToJson -> Parse -> ToJson.
        // Objetivo: Garantir que a segunda serialização é igual à primeira.
        var first = ChecklistAnswersDocument.Parse(LoadCorpus(), Version, _catalog, _resolver).ToJson();

        var second = ChecklistAnswersDocument.Parse(first, Version, _catalog, _resolver).ToJson();

        JsonNode.DeepEquals(JsonNode.Parse(first), JsonNode.Parse(second)).Should().BeTrue();
    }

    [Test]
    public void ToJson_ShouldFollowCatalogOrderAndKeyByUid()
    {
        // Cenário: respostas v1 informadas fora da ordem do catálogo.
        // Objetivo: Garantir saída determinística na ordem de Items e chaveada por UID.
        var document = ChecklistAnswersDocument.Parse(LoadCorpus(), Version, _catalog, _resolver);

        var keys = JsonNode.Parse(document.ToJson())!["answers"]!.AsObject().Select(p => p.Key).ToList();

        var expected = _catalog.GetSchema(Version)!.Items.Select(i => i.QuestionUid).Where(keys.Contains).ToList();
        keys.Should().Equal(expected);
    }

    [Test]
    public void ToJson_ShouldNotInventReviewStatusAndShouldPreserveExistingOne()
    {
        // Cenário: entradas com e sem reviewStatus.
        // Objetivo: Garantir que reviewStatus nunca é inventado e é preservado quando presente.
        var json = $$$$"""
            {"formatVersion":2,"answers":{
              "{{{{SingleLegacyId}}}}":{"selectedOption":"other","otherText":"a","reviewStatus":"prefilled"},
              "{{{{TextLegacyId}}}}":{"customText":"b"}}}
            """;

        var output = JsonNode.Parse(ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver).ToJson())!["answers"]!;

        using (Assert.EnterMultipleScope())
        {
            output[Question(SingleLegacyId).QuestionUid]!["reviewStatus"]!.GetValue<int>().Should().Be((int)ChecklistReviewStatusType.Prefilled);
            output[Question(TextLegacyId).QuestionUid]!.AsObject().ContainsKey("reviewStatus").Should().BeFalse();
        }
    }

    [Test]
    public void ToPublicJson_ShouldReturnV3WithoutOriginAndReviewStatus()
    {
        // Cenário: documento com origin e reviewStatus.
        // Objetivo: Garantir que a visão pública é v3 numérica, sem origin e reviewStatus, e mantém a escala 0 (D-21).
        var question = Question(ScaleLegacyId);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"primaryScale":0,"origin":0,"reviewStatus":1}}}""";
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        var publicJson = JsonNode.Parse(document.ToPublicJson())!;

        var entry = publicJson["answers"]![question.QuestionUid]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            publicJson["formatVersion"]!.GetValue<int>().Should().Be(ChecklistAnswersDocument.NumericFormatVersion);
            entry["primaryScale"]!.GetValue<int>().Should().Be(0);
            entry["questionUid"]!.GetValue<string>().Should().Be(question.QuestionUid);
            entry.ContainsKey("origin").Should().BeFalse();
            entry.ContainsKey("reviewStatus").Should().BeFalse();
        }
    }

    [TestCase(0)]
    [TestCase("\"prefilled\"")]
    public void ToPublicJson_ShouldOmitUnconfirmedPrefilledEntries(object prefilled)
    {
        // Cenário: uma resposta pré-preenchida não confirmada (número 0 ou texto), uma revisada e uma sem reviewStatus.
        // Objetivo: só a não confirmada some da visão pública; ToJson mantém as três.
        var unconfirmed = Question(ScaleLegacyId);
        var reviewed = Question(OtherScaleLegacyId);
        var plain = Question(SingleLegacyId);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{unconfirmed.QuestionUid}}}}":{"primaryScale":3,"reviewStatus":{{{{prefilled}}}}},"{{{{reviewed.QuestionUid}}}}":{"primaryScale":0,"reviewStatus":1},"{{{{plain.QuestionUid}}}}":{"customText":"x"}}}""";
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        var publicAnswers = JsonNode.Parse(document.ToPublicJson())!["answers"]!.AsObject();
        var storedAnswers = JsonNode.Parse(document.ToJson())!["answers"]!.AsObject();

        using (Assert.EnterMultipleScope())
        {
            publicAnswers.ContainsKey(unconfirmed.QuestionUid).Should().BeFalse();
            publicAnswers.ContainsKey(reviewed.QuestionUid).Should().BeTrue();
            publicAnswers.ContainsKey(plain.QuestionUid).Should().BeTrue();
            storedAnswers.Count.Should().Be(3);
        }
    }

    [TestCase("{ not json secret-content")]
    [TestCase("")]
    [TestCase("[1,2]")]
    public void Parse_WhenInvalidJson_ShouldThrowWithoutContentInMessage(string json)
    {
        // Cenário: JSON malformado ou que não é objeto.
        // Objetivo: Garantir erro tipado cuja mensagem não carrega conteúdo da resposta.
        var act = () => ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        var exception = act.Should().Throw<ChecklistAnswersFormatException>().Which;
        using (Assert.EnterMultipleScope())
        {
            exception.Error.Should().Be(ChecklistAnswersFormatErrorType.InvalidJson);
            exception.Message.Should().NotContain("secret-content");
        }
    }

    [Test]
    public void Parse_WhenUnsupportedSchemaVersion_ShouldThrowTypedException()
    {
        // Cenário: versão de schema fora do catálogo.
        // Objetivo: Garantir erro tipado UnsupportedSchemaVersion.
        var act = () => ChecklistAnswersDocument.Parse("{}", "9.9", _catalog, _resolver);

        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.UnsupportedSchemaVersion);
    }

    [Test]
    public void Parse_WhenV2AnswersIsNotObject_ShouldThrowInvalidStructure()
    {
        // Cenário: v2 sem o objeto answers.
        // Objetivo: Garantir erro tipado InvalidStructure.
        var act = () => ChecklistAnswersDocument.Parse("""{"formatVersion":2}""", Version, _catalog, _resolver);

        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.InvalidStructure);
    }

    [Test]
    public void Parse_WhenOptionByUidAndByLegacyId_ShouldProduceParallelLists()
    {
        // Cenário: lista de opções informada só por ID legado e só por UID.
        // Objetivo: Garantir listas paralelas (UID e legado) com o mesmo conteúdo.
        var question = Question(MultipleLegacyId);
        var option = question.Options[0];
        var byLegacy = $$$$"""{"{{{{MultipleLegacyId}}}}":{"selectedOptions":["{{{{option.LegacyId}}}}"]}}""";
        var byUid = $$$$"""{"formatVersion":2,"answers":{"{{{{question.QuestionUid}}}}":{"selectedOptionUids":["{{{{option.OptionUid}}}}"]}}}""";

        var fromLegacy = ChecklistAnswersDocument.Parse(byLegacy, Version, _catalog, _resolver).Answers[question.QuestionUid];
        var fromUid = ChecklistAnswersDocument.Parse(byUid, Version, _catalog, _resolver).Answers[question.QuestionUid];

        using (Assert.EnterMultipleScope())
        {
            fromLegacy.SelectedOptionUids.Should().Equal(option.OptionUid);
            fromLegacy.SelectedOptions.Should().Equal(option.LegacyId);
            fromUid.SelectedOptionUids.Should().Equal(option.OptionUid);
            fromUid.SelectedOptions.Should().Equal(option.LegacyId);
        }
    }

    [Test]
    public void ToJson_WhenLegacyCorpus_ShouldKeyByUidAndPreserveContent()
    {
        // Cenário: corpus v1 real (escalas, escolhas e textos).
        // Objetivo: Garantir chave por questionUid, legacyId, origin=base, UIDs de opção e conteúdo intacto.
        var corpus = LoadCorpus();
        var original = JsonNode.Parse(corpus)!.AsObject();

        var document = ChecklistAnswersDocument.Parse(corpus, Version, _catalog, _resolver);

        var answers = JsonNode.Parse(document.ToStringsView())!["answers"]!.AsObject();
        using (Assert.EnterMultipleScope())
        {
            document.SourceFormat.Should().Be(ChecklistAnswersFormatType.Legacy);
            document.DiscardedUnknownKeys.Should().Be(0);
            document.DiscardedUnknownOptions.Should().Be(0);
            answers.Should().HaveCount(original.Count);
            foreach (var (legacyId, value) in original)
            {
                var question = Question(legacyId);
                var migrated = answers[question.QuestionUid]!.AsObject();
                migrated["questionUid"]!.GetValue<string>().Should().Be(question.QuestionUid);
                migrated["legacyId"]!.GetValue<string>().Should().Be(legacyId);
                migrated["origin"]!.GetValue<string>().Should().Be("base");
                migrated.ContainsKey("reviewStatus").Should().BeFalse();
                foreach (var (field, fieldValue) in value!.AsObject())
                {
                    JsonNode.DeepEquals(fieldValue, migrated[field]).Should().BeTrue($"{legacyId}.{field}");
                }

                if (value.AsObject().ContainsKey("selectedOption"))
                {
                    migrated["selectedOptionUid"]!.GetValue<string>().Should().StartWith("option_");
                }

                if (value.AsObject().ContainsKey("selectedOptions"))
                {
                    migrated["selectedOptionUids"]!.AsArray().Should().HaveCount(value["selectedOptions"]!.AsArray().Count);
                }
            }
        }
    }

    [Test]
    public void Parse_WhenAlreadyV2_ShouldReportV2SourceAndBeIdempotent()
    {
        // Cenário: v1 -> v2 -> v2 -> v2.
        // Objetivo: Garantir SourceFormat v2 a partir da segunda passagem e saída idêntica.
        var first = ChecklistAnswersDocument.Parse(LoadCorpus(), Version, _catalog, _resolver).ToStringsView();

        var secondDocument = ChecklistAnswersDocument.Parse(first, Version, _catalog, _resolver);
        var second = secondDocument.ToStringsView();
        var third = ChecklistAnswersDocument.Parse(second, Version, _catalog, _resolver).ToStringsView();

        using (Assert.EnterMultipleScope())
        {
            secondDocument.SourceFormat.Should().Be(ChecklistAnswersFormatType.Current);
            JsonNode.DeepEquals(JsonNode.Parse(first), JsonNode.Parse(second)).Should().BeTrue();
            JsonNode.DeepEquals(JsonNode.Parse(second), JsonNode.Parse(third)).Should().BeTrue();
        }
    }

    [Test]
    public void ToJson_WhenEmptyLegacyObject_ShouldEmitEmptyV3Document()
    {
        // Cenário: StartNew grava "{}".
        // Objetivo: Garantir { formatVersion: 3, answers: {} }.
        var output = ChecklistAnswersDocument.Parse("{}", Version, _catalog, _resolver).ToJson();

        JsonNode.DeepEquals(JsonNode.Parse(output), JsonNode.Parse("""{"formatVersion":3,"answers":{}}"""))
            .Should().BeTrue();
    }

    [Test]
    public void ToJson_WhenSyntheticChoicesWithOther_ShouldNormalizeAndKeepOtherText()
    {
        // Cenário: single_choice, multiple_choice e restricted_text com "other" e "__other__".
        // Objetivo: Garantir "__other__" em ID e UID, e textos preservados.
        var json = """
            {"item_safeword_system":{"selectedOption":"other","otherText":"palavra"},
             "item_aftercare_preferences":{"selectedOptions":["opt_ac_blanket_warmth","__other__"],"otherText":"colo"},
             "item_medical_allergies":{"customText":"nenhuma"}}
            """;

        var output = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver).ToJson();

        var answers = JsonNode.Parse(output)!["answers"]!.AsObject().Select(p => p.Value!.AsObject()).ToList();
        var single = answers.Single(a => a["legacyId"]!.GetValue<string>() == SingleLegacyId);
        var multiple = answers.Single(a => a["legacyId"]!.GetValue<string>() == MultipleLegacyId);
        var text = answers.Single(a => a["legacyId"]!.GetValue<string>() == TextLegacyId);
        using (Assert.EnterMultipleScope())
        {
            single["selectedOption"]!.GetValue<string>().Should().Be(Sentinel);
            single["selectedOptionUid"]!.GetValue<string>().Should().Be(Sentinel);
            multiple["selectedOptions"]!.AsArray().Select(n => n!.GetValue<string>())
                .Should().Equal("opt_ac_blanket_warmth", Sentinel);
            multiple["selectedOptionUids"]!.AsArray()[1]!.GetValue<string>().Should().Be(Sentinel);
            multiple["selectedOptionUids"]!.AsArray()[0]!.GetValue<string>().Should().StartWith("option_");
            multiple["otherText"]!.GetValue<string>().Should().Be("colo");
            text["customText"]!.GetValue<string>().Should().Be("nenhuma");
        }
    }

    [TestCase("__other__", true)]
    [TestCase("other", false)]
    [TestCase("", false)]
    [TestCase(null, false)]
    public void IsOtherSentinel_ShouldMatchOnlyExactSentinel(string? value, bool expected)
    {
        // Cenário: valores diversos de opção.
        // Objetivo: Garantir comparação ordinal exata com o sentinela.
        ChecklistAnswersDocument.IsOtherSentinel(value).Should().Be(expected);
    }

    [Test]
    public void ContainsOtherSentinel_ShouldHandleNullAndMembership()
    {
        // Cenário: coleção nula, sem e com o sentinela.
        // Objetivo: Garantir false para nulo/ausente e true quando presente.
        using (Assert.EnterMultipleScope())
        {
            ChecklistAnswersDocument.ContainsOtherSentinel(null).Should().BeFalse();
            ChecklistAnswersDocument.ContainsOtherSentinel(["a", "other"]).Should().BeFalse();
            ChecklistAnswersDocument.ContainsOtherSentinel(["a", "__other__"]).Should().BeTrue();
        }
    }

    [Test]
    public void Parse_WhenV1V2AndV3Fixtures_ShouldNormalizeToSameDocument()
    {
        // Cenário: A mesma resposta de escala (primária enjoy, secundária not_applicable) em v1, v2 e v3.
        // Objetivo: Garantir que os três formatos geram as mesmas entradas e o mesmo JSON persistido (v3).
        var question = Question(ScaleLegacyId);
        var v1 = $$$$"""{"{{{{ScaleLegacyId}}}}":{"primaryScale":"enjoy","secondaryScale":"not_applicable"}}""";
        var v2 = $$$$"""{"formatVersion":2,"answers":{"{{{{question.QuestionUid}}}}":{"primaryScale":"enjoy","secondaryScale":"not_applicable","origin":"base"}}}""";
        var v3 = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"primaryScale":4,"secondaryScale":0,"origin":0}}}""";

        var d1 = ChecklistAnswersDocument.Parse(v1, Version, _catalog, _resolver);
        var d2 = ChecklistAnswersDocument.Parse(v2, Version, _catalog, _resolver);
        var d3 = ChecklistAnswersDocument.Parse(v3, Version, _catalog, _resolver);

        using (Assert.EnterMultipleScope())
        {
            d1.SourceFormat.Should().Be(ChecklistAnswersFormatType.Legacy);
            d2.SourceFormat.Should().Be(ChecklistAnswersFormatType.Current);
            d3.SourceFormat.Should().Be(ChecklistAnswersFormatType.Numeric);
            d2.Answers[question.QuestionUid].Should().Be(d1.Answers[question.QuestionUid]);
            d3.Answers[question.QuestionUid].Should().Be(d1.Answers[question.QuestionUid]);
            d1.Answers[question.QuestionUid].SecondaryScale.Should().Be(ChecklistScaleLevelType.NotApplicable);
            d1.ToJson().Should().Be(d2.ToJson()).And.Be(d3.ToJson());
            d1.HasUnmappedValues.Should().BeFalse();
        }
    }

    [Test]
    public void ToJson_WhenRoundTrippedAsV3_ShouldBeDeterministicAndNumeric()
    {
        // Cenário: Documento v3 com escalas 0 e 5, origin 0 e reviewStatus 0 relido e regravado duas vezes.
        // Objetivo: Garantir saída idêntica, numérica, preservando os valores 0.
        var question = Question(ScaleLegacyId);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"primaryScale":0,"secondaryScale":5,"origin":0,"reviewStatus":0}}}""";

        var first = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver).ToJson();
        var second = ChecklistAnswersDocument.Parse(first, Version, _catalog, _resolver).ToJson();
        var entry = JsonNode.Parse(second)!["answers"]![question.QuestionUid]!.AsObject();

        using (Assert.EnterMultipleScope())
        {
            second.Should().Be(first);
            JsonNode.Parse(first)!["formatVersion"]!.GetValue<int>().Should().Be(ChecklistAnswersDocument.NumericFormatVersion);
            entry["primaryScale"]!.GetValue<int>().Should().Be(0);
            entry["secondaryScale"]!.GetValue<int>().Should().Be(5);
            entry["origin"]!.GetValue<int>().Should().Be(0);
            entry["reviewStatus"]!.GetValue<int>().Should().Be(0);
        }
    }

    [Test]
    public void Parse_WhenZeroValues_ShouldKeepThemMappedAndNotNull()
    {
        // Cenário: v3 com primaryScale 0 (NotApplicable) e reviewStatus 0 (Prefilled).
        // Objetivo: Garantir que 0 não é tratado como ausência.
        var question = Question(ScaleLegacyId);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"primaryScale":0,"reviewStatus":0}}}""";

        var entry = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver).Answers[question.QuestionUid];

        using (Assert.EnterMultipleScope())
        {
            entry.PrimaryScale.Should().Be(ChecklistScaleLevelType.NotApplicable);
            entry.SecondaryScale.Should().BeNull();
            entry.ReviewStatus.Should().Be(ChecklistReviewStatusType.Prefilled);
            entry.HasUnmappedValues.Should().BeFalse();
        }
    }

    [TestCase("""{"formatVersion":3,"answers":{"{0}":{"primaryScale":99,"origin":0}}}""", "99")]
    [TestCase("""{"formatVersion":3,"answers":{"{0}":{"primaryScale":-1,"origin":0}}}""", "-1")]
    [TestCase("""{"formatVersion":3,"answers":{"{0}":{"primaryScale":1.5,"origin":0}}}""", "1.5")]
    [TestCase("""{"formatVersion":2,"answers":{"{0}":{"primaryScale":"bogus","origin":"base"}}}""", "\"bogus\"")]
    [TestCase("""{"formatVersion":3,"answers":{"{0}":{"primaryScale":true,"origin":0}}}""", "true")]
    public void Parse_WhenScaleIsUnmapped_ShouldPreserveRawAndFlagUnmappedValues(string template, string expectedRaw)
    {
        // Cenário: Escala fora do mapa (número desconhecido, fracionário, string desconhecida ou tipo inesperado).
        // Objetivo: Garantir enum nulo, bruto preservado, HasUnmappedValues verdadeiro e bruto regravado sem alteração.
        var question = Question(ScaleLegacyId);
        var json = template.Replace("{0}", question.QuestionUid, StringComparison.Ordinal);

        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);
        var entry = document.Answers[question.QuestionUid];
        var written = JsonNode.Parse(document.ToJson())!["answers"]![question.QuestionUid]!["primaryScale"]!;

        using (Assert.EnterMultipleScope())
        {
            entry.PrimaryScale.Should().BeNull();
            entry.RawPrimaryScale.Should().Be(expectedRaw);
            entry.HasUnmappedValues.Should().BeTrue();
            document.HasUnmappedValues.Should().BeTrue();
            written.ToJsonString().Should().Be(expectedRaw);
        }
    }

    [TestCase(ChecklistAnswersFormatType.Legacy, false)]
    [TestCase(ChecklistAnswersFormatType.Current, true)]
    [TestCase(ChecklistAnswersFormatType.Numeric, true)]
    public void IsKeyed_ShouldBeTrueOnlyForV2AndV3(ChecklistAnswersFormatType format, bool expected)
    {
        // Cenário: Cada formato de respostas.
        // Objetivo: Garantir que só v2 e v3 são chaveados por UID.
        format.IsKeyed().Should().Be(expected);
    }

    [TestCase(0, ChecklistOptOutType.NotApplicable)]
    [TestCase(1, ChecklistOptOutType.PreferNotToAnswer)]
    public void Parse_WhenOptOutIsNumber_ShouldRoundTripInStoredAndPublicJson(int wire, ChecklistOptOutType expected)
    {
        // Cenário: Recusa numérica em v3, inclusive o 0 (Não se aplica).
        // Objetivo: Ler, regravar em ToJson e expor em ToPublicJson.
        // Arrange
        var question = Question(SingleLegacyId);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"optOut":{{{{wire}}}}}}}""";

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers[question.QuestionUid].OptOut.Should().Be(expected);
            document.HasUnmappedValues.Should().BeFalse();
            document.ToJson().Should().Contain("\"optOut\":" + wire);
            document.ToPublicJson().Should().Contain("\"optOut\":" + wire);
        }
    }

    [TestCase("not_applicable", 0)]
    [TestCase("prefer_not_to_answer", 1)]
    public void Parse_WhenOptOutIsLegacyString_ShouldWriteTheNumber(string wire, int expected)
    {
        // Cenário: v2 com a recusa em string.
        // Objetivo: Regravar como número em v3.
        // Arrange
        var json = $$$$"""{"formatVersion":2,"answers":{"{{{{TextLegacyId}}}}":{"optOut":"{{{{wire}}}}"}}}""";

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        document.ToJson().Should().Contain("\"optOut\":" + expected);
    }

    [TestCase(SingleLegacyId)]
    [TestCase(MultipleLegacyId)]
    [TestCase(TextLegacyId)]
    public void Parse_WhenOptOutComesWithContent_ShouldDiscardOptionsAndTexts(string legacyId)
    {
        // Cenário: Recusa enviada junto de opções, "Outro" e texto livre.
        // Objetivo: A recusa prevalece e o conteúdo é descartado sem erro (minimização).
        // Arrange
        var question = Question(legacyId);
        var option = question.Options.Count > 0 ? question.Options[0].LegacyId : Sentinel;
        var json = $$$$"""
            {"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"optOut":0,"selectedOption":"{{{{option}}}}",
              "selectedOptions":["{{{{option}}}}"],"otherText":"secret other","customText":"secret text"}}}
            """;

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        var entry = document.Answers[question.QuestionUid];
        using (Assert.EnterMultipleScope())
        {
            entry.OptOut.Should().Be(ChecklistOptOutType.NotApplicable);
            entry.SelectedOption.Should().BeNull();
            entry.SelectedOptionUid.Should().BeNull();
            entry.SelectedOptions.Should().BeNull();
            entry.SelectedOptionUids.Should().BeNull();
            entry.OtherText.Should().BeNull();
            entry.CustomText.Should().BeNull();
            document.ToJson().Should().NotContain("secret").And.NotContain("selectedOption");
        }
    }

    [TestCase(SingleLegacyId)]
    [TestCase(MultipleLegacyId)]
    public void Parse_WhenOptOutComesWithUnknownOptionUid_ShouldDiscardItWithoutError(string legacyId)
    {
        // Cenário: Recusa válida enviada junto de um UID de opção que não existe no catálogo (modo estrito).
        // Objetivo: A recusa prevalece; a opção é descartada sem resolução, sem erro 400.
        // Arrange
        var question = Question(legacyId);
        var json = $$$$"""
            {"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"optOut":1,"selectedOptionUid":"{{{{UnknownOptionUid}}}}",
              "selectedOptionUids":["{{{{UnknownOptionUid}}}}"]}}}
            """;

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        var entry = document.Answers[question.QuestionUid];
        using (Assert.EnterMultipleScope())
        {
            entry.OptOut.Should().Be(ChecklistOptOutType.PreferNotToAnswer);
            entry.SelectedOptionUid.Should().BeNull();
            entry.SelectedOptionUids.Should().BeNull();
            document.ToJson().Should().NotContain(UnknownOptionUid);
        }
    }

    [TestCase(ScaleLegacyId, "0")]
    [TestCase(ScaleLegacyId, "1")]
    public void Parse_WhenOptOutCannotApplyAndOptionUidIsUnknown_ShouldThrowUnknownOption(string legacyId, string wire)
    {
        // Cenário: Recusa em pergunta de escala junto de um UID de opção (tipo incompatível).
        // Objetivo: Pergunta sem opções recebendo opção continua rejeitada no modo estrito.
        // Arrange
        var question = Question(legacyId);
        var json = $$$$"""
            {"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"optOut":{{{{wire}}}},
              "selectedOptionUid":"{{{{UnknownOptionUid}}}}"}}}
            """;

        // Act
        var act = () => ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        act.Should().Throw<ChecklistAnswersFormatException>()
            .Which.Error.Should().Be(ChecklistAnswersFormatErrorType.UnknownOption);
    }

    [TestCase(SingleLegacyId, "9")]
    [TestCase(MultipleLegacyId, "\"nope\"")]
    public void Parse_WhenOptOutCannotApplyAndOptionUidIsUnknown_ShouldDiscardTheOptionAndKeepTheRawOptOut(string legacyId, string wire)
    {
        // Cenário: Recusa fora do mapa junto de um UID de opção inexistente em pergunta de escolha.
        // Objetivo: Descartar só a opção; o valor bruto da recusa mantém a resposta.
        // Arrange
        var question = Question(legacyId);
        var json = $$$$"""
            {"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"optOut":{{{{wire}}}},
              "selectedOptionUid":"{{{{UnknownOptionUid}}}}"}}}
            """;

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers[question.QuestionUid].SelectedOptionUid.Should().BeNull();
            document.Answers[question.QuestionUid].RawOptOut.Should().Be(wire);
            document.DiscardedUnknownOptions.Should().Be(1);
        }
    }

    [TestCase("9")]
    [TestCase("\"nope\"")]
    public void Parse_WhenOptOutIsUnknown_ShouldPreserveTheRawValueAndTheContent(string wire)
    {
        // Cenário: Recusa fora do mapa.
        // Objetivo: Não virar enum, preservar o bruto e não apagar o texto.
        // Arrange
        var question = Question(TextLegacyId);
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{question.QuestionUid}}}}":{"optOut":{{{{wire}}}},"customText":"kept"}}}""";

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers[question.QuestionUid].OptOut.Should().BeNull();
            document.HasUnmappedValues.Should().BeTrue();
            document.ToJson().Should().Contain("\"optOut\":" + wire).And.Contain("kept");
        }
    }

    [Test]
    public void Parse_WhenOptOutIsJsonNull_ShouldTreatItAsAbsent()
    {
        // Cenário: optOut null.
        // Objetivo: Equivaler a ausência.
        // Arrange
        var json = $$$$"""{"formatVersion":3,"answers":{"{{{{TextLegacyId}}}}":{"optOut":null,"customText":"kept"}}}""";

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        document.ToJson().Should().NotContain("optOut").And.Contain("kept");
    }

    private ChecklistSchemaItemDefinition Question(string legacyId)
    {
        _catalog.TryResolveItem(Version, legacyId, out var question).Should().BeTrue();
        return question!;
    }

    private const string ViewModeAt = "2026-12-01T10:00:00.000Z";

    private static string JsonWithViewMode(string pair) => "{\"formatVersion\":3,\"answers\":{}" + pair + "}";

    private static string Pair(string mode, string date = ViewModeAt)
        => ",\"viewMode\":" + mode + ",\"viewModeUpdatedAt\":\"" + date + "\"";

    [TestCase(0, ChecklistViewModeType.Classic)]
    [TestCase(1, ChecklistViewModeType.QuickFill)]
    [TestCase(2, ChecklistViewModeType.Stepper)]
    [TestCase(3, ChecklistViewModeType.Full)]
    public void Parse_WhenViewModeIsValid_ShouldKeepItInTheStoredJsonOnly(int wire, ChecklistViewModeType expected)
    {
        // Cenário: Documento v3 com o par do modo, inclusive o 0 (Clássico).
        // Objetivo: Ler, regravar em ToJson e nunca expor em ToPublicJson.
        // Arrange
        var json = JsonWithViewMode(Pair(wire.ToString(System.Globalization.CultureInfo.InvariantCulture)));

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.ViewMode!.Mode.Should().Be(expected);
            document.ViewMode.UpdatedAtUtc.Should().Be(new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc));
            document.ViewMode.UpdatedAtUtc.Kind.Should().Be(DateTimeKind.Utc);
            document.ToJson().Should().Contain("\"viewMode\":" + wire).And.Contain("\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"");
            document.ToPublicJson().Should().NotContain("viewMode");
            ChecklistAnswersDocument.TryReadViewMode(document.ToJson()).Should().Be(document.ViewMode);
        }
    }

    [TestCase(",\"viewMode\":9,\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"")]
    [TestCase(",\"viewMode\":256,\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"")]
    [TestCase(",\"viewMode\":-1,\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"")]
    [TestCase(",\"viewMode\":\"classic\",\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"")]
    [TestCase(",\"viewMode\":{},\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"")]
    [TestCase(",\"viewMode\":1")]
    [TestCase(",\"viewMode\":1,\"viewModeUpdatedAt\":\"ontem\"")]
    [TestCase(",\"viewMode\":1,\"viewModeUpdatedAt\":5")]
    [TestCase(",\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"")]
    public void Parse_WhenViewModeIsInvalid_ShouldDiscardThePairAndKeepTheDocument(string pair)
    {
        // Cenário: Modo desconhecido, fora do intervalo de byte, de tipo errado ou sem data legível.
        // Objetivo: Ignorar o par sem falhar e sem alterar a saída.
        // Arrange
        var json = JsonWithViewMode(pair);

        // Act
        var document = ChecklistAnswersDocument.Parse(json, Version, _catalog, _resolver);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.ViewMode.Should().BeNull();
            document.ToJson().Should().Be(JsonWithViewMode(string.Empty));
            ChecklistAnswersDocument.TryReadViewMode(JsonWithViewMode(pair)).Should().BeNull();
        }
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("not json")]
    [TestCase("[]")]
    [TestCase("{\"viewMode\":1,\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"}")]
    [TestCase("{\"formatVersion\":99,\"viewMode\":1,\"viewModeUpdatedAt\":\"2026-12-01T10:00:00Z\"}")]
    public void TryReadViewMode_WhenPayloadCannotCarryIt_ShouldReturnNullWithoutThrowing(string? json)
    {
        // Cenário: Texto ilegível, v1 ou formato desconhecido.
        // Objetivo: Nunca lançar; v1 ignora o modo.
        // Arrange
        var payload = json;

        // Act
        var viewMode = ChecklistAnswersDocument.TryReadViewMode(payload);

        // Assert
        viewMode.Should().BeNull();
    }

    private const string MergedSchemaVersion = "3.1";
    private const string PhoneSexLegacyId = "item_phone_sex_others";
    private const string RetiredLegacyId = "item_phone_sex_partner";
    private const string RetiredUid = "question_f70ab8e7-a6dc-4d04-b022-800fca250f0d";

    private ChecklistSchemaItemDefinition PhoneSexQuestion() =>
        _catalog.GetSchema(ChecklistVersionType.Complete, MergedSchemaVersion)!
            .Items.Single(i => i.LegacyId == PhoneSexLegacyId);

    /// <summary>Monta o payload no formato pedido (1 é o mapa plano) preservando a ordem das chaves.</summary>
    private static string Payload(int format, params (string Key, string Entry)[] entries)
    {
        var map = "{" + string.Join(',', entries.Select(e => $"\"{e.Key}\":{e.Entry}")) + "}";
        return format == 1 ? map : $"{{\"formatVersion\":{format},\"answers\":{map}}}";
    }

    private ChecklistAnswersDocument ParseComplete(string json) =>
        ChecklistAnswersDocument.Parse(json, MergedSchemaVersion, _catalog, _resolver, ChecklistVersionType.Complete);

    [Test]
    public void Parse_WhenOnlyRetiredQuestionIsAnswered_ShouldUseItForTheRemainingOne(
        [Values(1, 2, 3)] int format,
        [Values("uidKey", "idKey", "innerUid", "innerLegacyId")] string identity)
    {
        // Cenário: Só a pergunta aposentada respondida, identificada por chave (UID ou id) ou por campo interno.
        // Objetivo: A resposta vale inteira para a pergunta que permanece, sem contar descarte.
        // Arrange
        var (key, inner) = identity switch
        {
            "uidKey" => (RetiredUid, string.Empty),
            "idKey" => (RetiredLegacyId, string.Empty),
            "innerUid" => ("unrelated", $"\"questionUid\":\"{RetiredUid}\","),
            _ => ("unrelated", $"\"legacyId\":\"{RetiredLegacyId}\",")
        };
        var json = Payload(format, (key, "{" + inner + "\"primaryScale\":\"favorite\",\"secondaryScale\":\"curious\"}"));
        var target = PhoneSexQuestion();

        // Act
        var document = ParseComplete(json);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers.Keys.Should().ContainSingle().Which.Should().Be(target.QuestionUid);
            var entry = document.Answers[target.QuestionUid];
            entry.LegacyId.Should().Be(PhoneSexLegacyId);
            entry.PrimaryScale.Should().Be(ChecklistScaleLevelType.Favorite);
            entry.SecondaryScale.Should().Be(ChecklistScaleLevelType.Curious);
            document.DiscardedUnknownKeys.Should().Be(0);
        }
    }

    [Test]
    public void Parse_WhenBothQuestionsAreAnswered_ShouldKeepTheRemainingOneInAnyKeyOrder(
        [Values(1, 2, 3)] int format,
        [Values("primaryScale", "secondaryScale")] string role,
        [Values(0, 1)] int level,
        [Values] bool retiredFirst)
    {
        // Cenário: As duas respondidas, a que permanece com um só papel (inclusive o valor 0), em qualquer ordem.
        // Objetivo: Vale a que permanece, sem herdar papel da aposentada e sem contar descarte.
        // Arrange
        var target = PhoneSexQuestion();
        (string Key, string Entry) kept = (target.QuestionUid, $"{{\"{role}\":{level}}}");
        (string Key, string Entry) retired = (RetiredUid, "{\"primaryScale\":3,\"secondaryScale\":3}");
        var json = retiredFirst ? Payload(format, retired, kept) : Payload(format, kept, retired);

        // Act
        var entry = ParseComplete(json);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            var answer = entry.Answers[target.QuestionUid];
            var expected = (ChecklistScaleLevelType)level;
            answer.PrimaryScale.Should().Be(role == "primaryScale" ? expected : null);
            answer.SecondaryScale.Should().Be(role == "secondaryScale" ? expected : null);
            entry.DiscardedUnknownKeys.Should().Be(0);
        }
    }

    [Test]
    public void Parse_WhenRemainingQuestionHasAnUnmappedScale_ShouldKeepItsRawValue()
    {
        // Cenário: A que permanece com primaryScale 99, fora do mapa, e a aposentada com 3.
        // Objetivo: A que permanece vence e o bruto é preservado.
        // Arrange
        var target = PhoneSexQuestion();
        var json = Payload(3, (RetiredUid, "{\"primaryScale\":3}"), (target.QuestionUid, "{\"primaryScale\":99}"));

        // Act
        var document = ParseComplete(json);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers[target.QuestionUid].RawPrimaryScale.Should().Be("99");
            document.Answers[target.QuestionUid].PrimaryScale.Should().BeNull();
        }
    }

    [Test]
    public void Parse_WhenRemainingQuestionHasNoScale_ShouldUseTheRetiredAnswer([Values(1, 2, 3)] int format)
    {
        // Cenário: A que permanece gravada sem escala em nenhum papel.
        // Objetivo: A resposta aposentada entra no lugar dela.
        // Arrange
        var target = PhoneSexQuestion();
        var json = Payload(format, (RetiredLegacyId, "{\"primaryScale\":0}"), (PhoneSexLegacyId, "{\"reviewStatus\":1}"));

        // Act
        var document = ParseComplete(json);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers[target.QuestionUid].PrimaryScale.Should().Be((ChecklistScaleLevelType)0);
            document.Answers[target.QuestionUid].ReviewStatus.Should().BeNull();
        }
    }

    [Test]
    public void Parse_WhenARemovedQuestionWasAnswered_ShouldDiscardItWithoutTouchingOtherQuestions(
        [Values(1, 2, 3)] int format,
        [Values(
            "item_public_visible_bondage",
            "item_name_change",
            "item_small_penis_humiliation",
            "item_sexual_inadequacy_humiliation",
            "item_public_verbal_humiliation",
            "item_emasculation",
            "item_privacy_removal")] string removedId)
    {
        // Cenário: Resposta de pergunta retirada sem transferência, junto de exibicionismo.
        // Objetivo: Descartar e contar, sem alterar as demais.
        // Arrange
        var json = Payload(format, (removedId, "{\"primaryScale\":3}"), ("item_exhibitionism", "{\"primaryScale\":1}"));

        // Act
        var document = ParseComplete(json);

        // Assert
        using (Assert.EnterMultipleScope())
        {
            document.Answers.Values.Should().ContainSingle()
                .Which.LegacyId.Should().Be("item_exhibitionism");
            document.Answers.Values.Single().PrimaryScale.Should().Be((ChecklistScaleLevelType)1);
            document.DiscardedUnknownKeys.Should().Be(1);
        }
    }

    [Test]
    public void MergedQuestions_ShouldPointToExistingScaleQuestionsAndToRemovedIds()
    {
        // Cenário: Integridade do mapa de unificação contra a Completa publicada.
        // Objetivo: O destino existe e é de escala; o id aposentado não existe mais.
        // Arrange
        var items = _catalog.GetSchema(ChecklistVersionType.Complete, MergedSchemaVersion)!.Items;

        // Act
        var merged = ChecklistMergedQuestions.All;

        // Assert
        using (Assert.EnterMultipleScope())
        {
            foreach (var question in merged)
            {
                items.Single(i => i.LegacyId == question.TargetId).Type.Should().Be(ChecklistQuestionType.ScaleMatrix);
                items.Should().NotContain(i => i.LegacyId == question.RetiredId || i.QuestionUid == question.RetiredUid);
            }
        }
    }
}
