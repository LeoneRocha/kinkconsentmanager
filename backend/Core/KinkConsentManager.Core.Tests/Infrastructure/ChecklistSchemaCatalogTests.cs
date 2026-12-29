using System.Text.Json;
using System.Text.Json.Nodes;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Infrastructure.Schemas.Providers;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class ChecklistSchemaCatalogTests
{
    private const string SafewordLegacyId = "item_safeword_system";
    private const string SafewordQuestionUid = "question_591cbd02-c955-4f49-a254-2b417284c1e3";
    private const string SafetyGroupLegacyId = "grp_safety_health";
    private const string SafetyGroupUid = "group_ccdf7e63-ec58-442f-be8c-f162b3248dc3";
    private const string TrafficLightLegacyId = "opt_sw_traffic_light";
    private const string TrafficLightOptionUid = "option_43807552-784b-4899-87bc-8ef0526694f6";

    [Test]
    public void GetSchema_WhenVersionsAreCurrentAndSuperseded_ShouldLoadBoth()
    {
        // Cenário: Catálogo padrão (orquestrador + provider embutido) consultado pelas versões 2.0 (atual), 1.1.0 e 1.0.0.
        // Objetivo: Confirmar a versão atual e a visão de compatibilidade com as mesmas perguntas; versão desconhecida devolve nulo.
        var sut = ChecklistCatalogTestFactory.Create();

        var current = sut.GetSchema("2.0");
        var legacy = sut.GetSchema("1.0.0");
        var legacy11 = sut.GetSchema("1.1.0");

        using (Assert.EnterMultipleScope())
        {
            current.Should().NotBeNull();
            current!.SchemaVersion.Should().Be("2.0");
            legacy11.Should().NotBeNull();
            legacy11!.SchemaVersion.Should().Be("1.1.0");
            legacy11.Items.Should().BeEquivalentTo(current.Items);
            legacy.Should().NotBeNull();
            legacy!.SchemaVersion.Should().Be("1.0.0");
            legacy.Items.Should().BeEquivalentTo(current.Items);
            current.Groups.Should().NotBeEmpty();
            sut.GetSchema("9.9.9").Should().BeNull();
            sut.GetSchema("  ").Should().BeNull();
        }
    }

    [Test]
    public void GetSchema_ShouldReturnGroupsAndItemsOrderedByOrder()
    {
        // Cenário: Catálogo embutido carregado pelo orquestrador.
        // Objetivo: Garantir ordenação por (ordem do grupo, ordem do item) e opções ordenadas.
        var schema = ChecklistCatalogTestFactory.Create().GetSchema("2.0")!;

        var groupOrders = schema.Groups.Select(g => g.Order).ToArray();
        var groupOrderByUid = schema.Groups.ToDictionary(g => g.GroupUid, g => g.Order);
        var itemKeys = schema.Items.Select(i => (groupOrderByUid[i.GroupUid], i.Order)).ToArray();

        using (Assert.EnterMultipleScope())
        {
            groupOrders.Should().BeInAscendingOrder();
            itemKeys.Should().BeInAscendingOrder();
            schema.Items.SelectMany(i => i.Options.Select(o => o.Order)).Should().NotBeEmpty();
            schema.Items.All(i => i.Options.Select(o => o.Order).SequenceEqual(i.Options.Select(o => o.Order).Order()))
                .Should().BeTrue();
        }
    }

    [Test]
    public void GetSchema_WhenCalledTwice_ShouldLoadFromProviderOnlyOnce()
    {
        // Cenário: Provider fake contando as cargas; duas consultas (versões distintas) à mesma origem.
        // Objetivo: Confirmar o cache por origem/versão: uma única carga bruta.
        var fake = new FakeProvider("fake", ReadEmbeddedJson());
        var sut = ChecklistCatalogTestFactory.Create(Mock.Of<IAppLogger>(), [fake], "fake");

        sut.GetSchema("2.0");
        sut.GetSchema("2.0");
        sut.GetSchema("1.0.0");

        fake.LoadCount.Should().Be(1);
    }

    [Test]
    public void GetSchema_WhenSourceIsConfigured_ShouldChooseProviderBySource()
    {
        // Cenário: Dois providers registrados (embutido e fake) com Source = "fake" na configuração.
        // Objetivo: Garantir que somente o provider da origem configurada seja acionado.
        var embedded = new FakeProvider("embedded", ReadEmbeddedJson());
        var fake = new FakeProvider("fake", ReadEmbeddedJson());
        var sut = ChecklistCatalogTestFactory.Create(Mock.Of<IAppLogger>(), [embedded, fake], "FAKE");

        var schema = sut.GetSchema("2.0");

        using (Assert.EnterMultipleScope())
        {
            schema.Should().NotBeNull();
            fake.LoadCount.Should().Be(1);
            embedded.LoadCount.Should().Be(0);
        }
    }

    [Test]
    public void GetSchema_WhenRequestOverridesSource_ShouldUseRequestedProvider()
    {
        // Cenário: Configuração em "embedded", mas o pedido escolhe a origem "fake".
        // Objetivo: Confirmar que a origem do pedido tem precedência sobre a configuração.
        var embedded = new FakeProvider("embedded", ReadEmbeddedJson());
        var fake = new FakeProvider("fake", ReadEmbeddedJson());
        var sut = ChecklistCatalogTestFactory.Create(Mock.Of<IAppLogger>(), [embedded, fake], "embedded");

        var schema = sut.GetSchema(new ChecklistCatalogRequest("2.0", "fake"));

        using (Assert.EnterMultipleScope())
        {
            schema.Should().NotBeNull();
            fake.LoadCount.Should().Be(1);
            embedded.LoadCount.Should().Be(0);
        }
    }

    [Test]
    public void GetSchema_WhenAlternativeProviderThrows_ShouldFallBackToEmbeddedWithoutLoggingContent()
    {
        // Cenário: Origem "fake" lança exceção ao carregar.
        // Objetivo: Cair no catálogo embutido e registrar apenas um aviso sem conteúdo do catálogo.
        var logger = new Mock<IAppLogger>();
        var failing = new FakeProvider("fake", exception: new InvalidOperationException("boom"));
        var sut = ChecklistCatalogTestFactory.Create(logger.Object, [failing, new EmbeddedChecklistCatalogProvider()], "fake");

        var schema = sut.GetSchema("2.0");

        using (Assert.EnterMultipleScope())
        {
            schema.Should().NotBeNull();
            schema!.Items.Should().HaveCount(ChecklistCatalogTestFactory.Create().GetSchema("2.0")!.Items.Count);
            logger.Verify(
                l => l.LogWarning(It.IsAny<string>(), It.IsAny<object[]>()),
                Times.Once);
        }
    }

    [Test]
    public void GetSchema_WhenAlternativeProviderReturnsInvalidCatalog_ShouldFallBackToEmbedded()
    {
        // Cenário: Origem "fake" devolve um catálogo com UID duplicado.
        // Objetivo: Rejeitar o catálogo inválido e usar o embutido.
        var invalid = Mutate(root =>
        {
            var items = root["groups"]![0]!["items"]!.AsArray();
            items[1]!["questionUid"] = items[0]!["questionUid"]!.GetValue<string>();
        });
        var sut = ChecklistCatalogTestFactory.Create(
            Mock.Of<IAppLogger>(),
            [new FakeProvider("fake", invalid), new EmbeddedChecklistCatalogProvider()],
            "fake");

        var schema = sut.GetSchema("2.0");

        schema!.Items.Select(i => i.QuestionUid).Should().OnlyHaveUniqueItems();
    }

    [Test]
    public void GetSchema_WhenSourceIsUnknown_ShouldThrowClearError()
    {
        // Cenário: Source configurada sem nenhum provider registrado que a atenda.
        // Objetivo: Falhar com mensagem clara (erro de configuração) em vez de devolver nulo.
        var sut = ChecklistCatalogTestFactory.Create(Mock.Of<IAppLogger>(), [new EmbeddedChecklistCatalogProvider()], "blob");

        var act = () => sut.GetSchema("2.0");

        act.Should().Throw<InvalidOperationException>().WithMessage("*'blob'*");
    }

    [Test]
    public void GetSchema_WhenCatalogHasDuplicatedUid_ShouldRejectWithoutFallback()
    {
        // Cenário: Provider de origem embutida devolvendo duas perguntas com o mesmo UID.
        // Objetivo: Rejeitar o catálogo (não há fallback para si mesmo).
        var json = Mutate(root =>
        {
            var items = root["groups"]![0]!["items"]!.AsArray();
            items[1]!["questionUid"] = items[0]!["questionUid"]!.GetValue<string>();
        });

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>().WithMessage("*duplicated uid*");
    }

    [Test]
    public void GetSchema_WhenUidPrefixDoesNotMatchEntityType_ShouldReject()
    {
        // Cenário: Grupo com UID de prefixo "question_" em vez de "group_".
        // Objetivo: Rejeitar o catálogo por prefixo incoerente com o tipo.
        var json = Mutate(root =>
            root["groups"]![0]!["groupUid"] = "question_ccdf7e63-ec58-442f-be8c-f162b3248dc3");

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>().WithMessage("*uid must be 'group_*");
    }

    [Test]
    public void GetSchema_WhenUidGuidIsInvalid_ShouldReject()
    {
        // Cenário: Opção com UID cujo sufixo não é um GUID válido em minúsculas.
        // Objetivo: Rejeitar o catálogo por GUID inválido.
        var json = Mutate(root =>
            root["groups"]![0]!["items"]![0]!["options"]![0]!["optionUid"] = "option_NOT-A-GUID");

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>().WithMessage("*uid must be 'option_*");
    }

    [Test]
    public void GetSchema_WhenOrderIsDuplicatedWithinParent_ShouldReject()
    {
        // Cenário: Duas perguntas do mesmo grupo com o mesmo order.
        // Objetivo: Rejeitar o catálogo por order duplicado no pai.
        var json = Mutate(root =>
        {
            var items = root["groups"]![0]!["items"]!.AsArray();
            items[1]!["order"] = items[0]!["order"]!.GetValue<int>();
        });

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>().WithMessage("*duplicated order*");
    }

    [Test]
    public void GetSchema_WhenItemGroupUidDoesNotMatchParent_ShouldReject()
    {
        // Cenário: Pergunta cujo groupUid aponta para outro grupo.
        // Objetivo: Rejeitar o catálogo por pai incoerente.
        var json = Mutate(root =>
            root["groups"]![0]!["items"]![0]!["groupUid"] = root["groups"]![1]!["groupUid"]!.GetValue<string>());

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>().WithMessage("*groupUid does not match*");
    }

    [Test]
    public void GetSchema_WhenJsonIsMalformed_ShouldRejectWithoutEchoingContent()
    {
        // Cenário: Conteúdo bruto que não é JSON.
        // Objetivo: Rejeitar com mensagem genérica, sem ecoar o conteúdo.
        var act = () => LoadWithEmbeddedKindProvider("{ segredo-no-conteudo");

        act.Should().Throw<InvalidOperationException>()
            .Where(e => !e.Message.Contains("segredo", StringComparison.Ordinal));
    }

    [Test]
    public void Resolution_ShouldRoundTripUidAndLegacyIdForGroupQuestionAndOption()
    {
        // Cenário: Conversão ida e volta entre UID e ID legado em grupo, pergunta e opção, nas duas versões.
        // Objetivo: Garantir equivalência 1:1 e resolução por UID ou ID legado.
        var sut = ChecklistCatalogTestFactory.Create();

        foreach (var version in new[] { "1.0.0", "1.1.0", "2.0" })
        {
            using (Assert.EnterMultipleScope())
            {
                sut.ToUid(version, SafetyGroupLegacyId).Should().Be(SafetyGroupUid);
                sut.ToUid(version, SafewordLegacyId).Should().Be(SafewordQuestionUid);
                sut.ToUid(version, TrafficLightLegacyId).Should().Be(TrafficLightOptionUid);
                sut.ToLegacyId(version, SafetyGroupUid).Should().Be(SafetyGroupLegacyId);
                sut.ToLegacyId(version, SafewordQuestionUid).Should().Be(SafewordLegacyId);
                sut.ToLegacyId(version, TrafficLightOptionUid).Should().Be(TrafficLightLegacyId);
                sut.TryResolveItem(version, SafewordLegacyId, out var byLegacy).Should().BeTrue();
                sut.TryResolveItem(version, SafewordQuestionUid, out var byUid).Should().BeTrue();
                byUid.Should().BeSameAs(byLegacy);
                sut.TryResolveOption(version, SafewordLegacyId, TrafficLightOptionUid, out var option).Should().BeTrue();
                option!.LegacyId.Should().Be(TrafficLightLegacyId);
                sut.TryResolveOption(version, SafewordQuestionUid, TrafficLightLegacyId, out _).Should().BeTrue();
            }
        }
    }

    [TestCase("1.0.0", "item_bondage_materials", "question_aaf5b303-e0ec-448b-84c8-99070f83f537")]
    [TestCase("1.1.0", "item_bondage_materials", "question_aaf5b303-e0ec-448b-84c8-99070f83f537")]
    [TestCase("2.0", "item_bondage_materials", "question_aaf5b303-e0ec-448b-84c8-99070f83f537")]
    [TestCase("3.0", "item_bondage_materials", "question_aaf5b303-e0ec-448b-84c8-99070f83f537")]
    [TestCase("1.0.0", "item_impact_tools", "question_e4789647-3198-4c41-8fde-e5dffd141c3e")]
    [TestCase("3.0", "item_impact_tools", "question_e4789647-3198-4c41-8fde-e5dffd141c3e")]
    public void Resolution_WhenItemMovedToPreferredGroup_ShouldResolveSameQuestionInEveryVersion(
        string version, string legacyId, string questionUid)
    {
        // Cenário: Itens movidos para o grupo novo, resolvidos pelo ID legado (v1) e pelo UID (v2/v3) em cada versão.
        // Objetivo: Garantir que respostas antigas continuem apontando para a mesma pergunta após a mudança de grupo.
        var sut = ChecklistCatalogTestFactory.Create();

        var byLegacy = sut.TryResolveItem(version, legacyId, out var legacyItem);
        var byUid = sut.TryResolveItem(version, questionUid, out var uidItem);

        using (Assert.EnterMultipleScope())
        {
            sut.IsSupportedVersion(version).Should().BeTrue();
            byLegacy.Should().BeTrue();
            byUid.Should().BeTrue();
            uidItem.Should().BeSameAs(legacyItem);
            sut.ToUid(version, legacyId).Should().Be(questionUid);
        }
    }

    [Test]
    public void Resolution_WhenBondageDurationMovedToSafetyGroup_ShouldKeepTheSameQuestionUid()
    {
        // Cenário: "Tempo máximo de contenção" passou do grupo de bondage para Segurança, Saúde e Aftercare.
        // Objetivo: O UID não muda, então respostas e padrões do perfil antigos continuam apontando para ela.
        var sut = ChecklistCatalogTestFactory.Create();

        var complete = sut.GetSchema(ChecklistVersionType.Complete, "3.1")!;
        var item = complete.Items.Single(i => i.LegacyId == "item_bondage_duration");
        var safety = complete.Groups.Single(g => g.LegacyId == SafetyGroupLegacyId);

        using (Assert.EnterMultipleScope())
        {
            item.QuestionUid.Should().Be("question_5a5df55a-f1bd-48cf-a1b8-066da6773867");
            item.GroupUid.Should().Be(safety.GroupUid);
            item.ProfileEligible.Should().BeTrue();
        }
    }

    [Test]
    public void Resolution_WhenKeyIsUnknown_ShouldReturnNullOrFalseWithoutThrowing()
    {
        // Cenário: Chaves desconhecidas, vazias ou de versão não suportada.
        // Objetivo: Nunca lançar exceção; devolver nulo/falso.
        var sut = ChecklistCatalogTestFactory.Create();

        using (Assert.EnterMultipleScope())
        {
            sut.ToUid("2.0", "item_unknown").Should().BeNull();
            sut.ToLegacyId("2.0", "question_00000000-0000-0000-0000-000000000000").Should().BeNull();
            sut.ToUid("9.9.9", SafewordLegacyId).Should().BeNull();
            sut.TryResolveItem("2.0", "", out _).Should().BeFalse();
            sut.TryResolveItem("2.0", TrafficLightOptionUid, out _).Should().BeFalse();
            sut.TryResolveOption("2.0", SafewordLegacyId, "opt_unknown", out _).Should().BeFalse();
        }
    }

    [TestCase("2.0", true)]
    [TestCase("1.0.0", true)]
    [TestCase("1.1.0", true)]
    [TestCase("1.0", true)]
    [TestCase("1.1", true)]
    [TestCase("9.9.9", false)]
    [TestCase("4.0", false)]
    [TestCase("3.0", true)]
    [TestCase("2.0", true)]
    [TestCase("1.2.0", false)]
    [TestCase("", false)]
    [TestCase(null, false)]
    public void IsSupportedVersion_ShouldAcceptOnlyCatalogVersionsAndNormalizedAliases(string? version, bool expected)
    {
        // Cenário: Versões do catálogo, aliases normalizados (1.0/1.1) e valores não suportados, vazios ou nulos.
        // Objetivo: Confirmar que apenas as versões conhecidas são aceitas, sem lançar exceção para vazio/nulo.
        var sut = ChecklistCatalogTestFactory.Create();

        var result = sut.IsSupportedVersion(version!);

        result.Should().Be(expected);
    }

    [Test]
    public void GetSchema_WhenVersionIsShortAlias_ShouldNormalizeToLegacyViews()
    {
        // Cenário: Consulta pelas versões abreviadas "1.0" e "1.1" e resolução de item com versão "1.0".
        // Objetivo: Garantir que o alias seja normalizado para as visões 1.0.0/1.1.0 e que TryResolveItem funcione.
        var sut = ChecklistCatalogTestFactory.Create();

        var v10 = sut.GetSchema("1.0");
        var v11 = sut.GetSchema("1.1");
        var resolved = sut.TryResolveItem("1.0", SafewordLegacyId, out var item);

        using (Assert.EnterMultipleScope())
        {
            v10.Should().NotBeNull();
            v10!.SchemaVersion.Should().Be("1.0.0");
            v11.Should().NotBeNull();
            v11!.SchemaVersion.Should().Be("1.1.0");
            resolved.Should().BeTrue();
            item.Should().NotBeNull();
            item!.QuestionUid.Should().Be(SafewordQuestionUid);
        }
    }

    [Test]
    public void GetSchema_WhenCatalogIsStringBased20_ShouldProduceSameSchemaAsNumeric30()
    {
        // Cenário: Mesmo catálogo em strings legadas (2.0) e em números (3.0), carregados por providers de origem embutida.
        // Objetivo: Confirmar que o parser tolerante gera a mesma definição (tipos, origens, papéis e escalas) nos dois formatos.
        // A Mínima não tem escolha única: a primeira pergunta recebe esse tipo só para cobrir os quatro.
        static void UseSingleChoice(JsonNode root) => root["groups"]![0]!["items"]![0]!["type"] = 0;
        var numeric = Mutate(UseSingleChoice);
        var strings = Mutate(root =>
        {
            UseSingleChoice(root);
            ToLegacyStrings(root);
        });

        var fromNumbers = LoadSchema(numeric);
        var fromStrings = LoadSchema(strings, "2.0");

        using (Assert.EnterMultipleScope())
        {
            fromStrings.ValidScales.Should().BeEquivalentTo(fromNumbers.ValidScales);
            JsonSerializer.Serialize(fromStrings.Items).Should().Be(JsonSerializer.Serialize(fromNumbers.Items));
            JsonSerializer.Serialize(fromStrings.Groups).Should().Be(JsonSerializer.Serialize(fromNumbers.Groups));
            fromNumbers.Items.Select(i => i.Type).Distinct().Should().BeEquivalentTo(Enum.GetValues<ChecklistQuestionType>());
        }
    }

    [Test]
    public void GetSchema_WhenCatalogIs30_ShouldResolveVersions20And30WithSameUids()
    {
        // Cenário: Catálogo 3.0 numérico que declara supersedes "2.0"; consulta pelas duas versões (R-1).
        // Objetivo: Garantir que respostas antigas em "2.0" continuam resolvendo pelos mesmos UIDs.
        var sut = ChecklistCatalogTestFactory.Create();

        var current = sut.GetSchema("3.0");
        var previous = sut.GetSchema("2.0");
        var resolved = sut.TryResolveItem("2.0", SafewordLegacyId, out var item);

        using (Assert.EnterMultipleScope())
        {
            current.Should().NotBeNull();
            previous.Should().NotBeNull();
            previous!.SchemaVersion.Should().Be("2.0");
            previous.Items.Select(i => i.QuestionUid).Should().Equal(current!.Items.Select(i => i.QuestionUid));
            resolved.Should().BeTrue();
            item!.QuestionUid.Should().Be(SafewordQuestionUid);
            sut.ToUid("2.0", SafewordLegacyId).Should().Be(sut.ToUid("3.0", SafewordLegacyId));
        }
    }

    [Test]
    public void GetSchema_WhenCatalogIs31WithRootVersionType_ShouldExposeMinimalVersionType()
    {
        // Cenário: Catálogo embutido 3.1 com "versionType": 0 apenas na raiz do arquivo.
        // Objetivo: Garantir que o 0 (Minimal) é lido como valor e que a visão 3.0 continua resolvendo.
        var sut = ChecklistCatalogTestFactory.Create();

        var current = sut.GetSchema("3.1");
        var previous = sut.GetSchema("3.0");

        using (Assert.EnterMultipleScope())
        {
            current.Should().NotBeNull();
            current!.VersionType.Should().Be(ChecklistVersionType.Minimal);
            previous.Should().NotBeNull();
            previous!.VersionType.Should().Be(ChecklistVersionType.Minimal);
            previous.Items.Select(i => i.QuestionUid).Should().Equal(current.Items.Select(i => i.QuestionUid));
        }
    }

    [Test]
    public void GetSchema_WhenCatalogIs30WithoutVersionType_ShouldDefaultToMinimal()
    {
        // Cenário: Catálogo 3.0 sem o campo "versionType" na raiz (arquivo anterior à versão do checklist).
        // Objetivo: Ausência é Minimal, nunca erro.
        var json = Mutate(root =>
        {
            root["schemaVersion"] = "3.0";
            root.AsObject().Remove("versionType");
            root["supersedes"] = new JsonArray("2.0");
        });

        var schema = LoadSchema(json, "3.0");

        schema.VersionType.Should().Be(ChecklistVersionType.Minimal);
    }

    [TestCase(2)]
    [TestCase(3)]
    [TestCase(4)]
    [TestCase(99)]
    [TestCase(-1)]
    public void GetSchema_WhenRootVersionTypeIsNotBaseVersion_ShouldRejectWithoutEchoingContent(int versionType)
    {
        // Cenário: Raiz do arquivo base com versionType UserCustom (2), TemplateCustom (3), Simplified (4) ou fora do enum.
        // Objetivo: Nos arquivos base só Minimal e Complete são aceitos; nenhum arquivo pode se declarar 4; a falha não ecoa o valor.
        var json = Mutate(root => root["versionType"] = versionType);

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>()
            .WithMessage("*versionType*")
            .Where(e => !e.Message.Contains("99", StringComparison.Ordinal));
    }

    [Test]
    public void GetSchema_WhenCatalogDeclaresDifferentVersionTypeThanRequested_ShouldRejectLoad()
    {
        // Cenário: Arquivo registrado para Minimal mas que declara versionType 1 (Complete) na raiz.
        // Objetivo: Impedir que um arquivo de outra versão seja servido sob a versão errada.
        var json = Mutate(root => root["versionType"] = 1);

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>().WithMessage("*versionType does not match*");
    }

    [TestCase(ChecklistVersionType.Minimal, true)]
    [TestCase(ChecklistVersionType.Complete, true)]
    [TestCase(ChecklistVersionType.Simplified, true)]
    [TestCase(ChecklistVersionType.UserCustom, false)]
    [TestCase((ChecklistVersionType)99, false)]
    public void GetSchema_WhenRequestVersionTypeHasNoCatalog_ShouldReturnSameResultAsOtherOverload(ChecklistVersionType versionType, bool expected)
    {
        // Cenário: Pedido com ChecklistCatalogRequest para versão com e sem catálogo (Simplificada reutiliza o arquivo da Completa).
        // Objetivo: A sobrecarga por pedido aplica a mesma guarda HasCatalog (sem catálogo => null).
        var sut = ChecklistCatalogTestFactory.Create();

        var byRequest = sut.GetSchema(new ChecklistCatalogRequest("3.1", null, versionType));
        var byVersionType = sut.GetSchema(versionType, "3.1");

        using (Assert.EnterMultipleScope())
        {
            (byRequest is not null).Should().Be(expected);
            (byVersionType is not null).Should().Be(expected);
        }
    }

    [TestCase(ChecklistVersionType.Minimal, true)]
    [TestCase(ChecklistVersionType.Complete, true)]
    [TestCase(ChecklistVersionType.Simplified, true)]
    [TestCase(ChecklistVersionType.UserCustom, false)]
    [TestCase(ChecklistVersionType.TemplateCustom, false)]
    [TestCase((ChecklistVersionType)99, false)]
    public void HasCatalog_ShouldBeTrueOnlyForRegisteredVersionTypes(ChecklistVersionType versionType, bool expected)
    {
        // Cenário: Registro versão -> catálogo embutido, com a Mínima (0), a Completa (1) e a Simplificada (4, mesmo arquivo da Completa).
        // Objetivo: Minimal, Complete e Simplified existem; reservados e valor fora do enum não existem e não têm schema.
        var sut = ChecklistCatalogTestFactory.Create();

        var has = sut.HasCatalog(versionType);
        var schema = sut.GetSchema(versionType, "3.1");

        using (Assert.EnterMultipleScope())
        {
            has.Should().Be(expected);
            (schema is not null).Should().Be(expected);
        }
    }

    [Test]
    public void GetSchema_WhenVersionTypeIsComplete_ShouldLoadTheCompleteFileWithTheMinimalQuestionsAndTheNewOnes()
    {
        // Cenário: Catálogo padrão consultado para a edição Mínima e para a Completa (arquivos embutidos distintos).
        // Objetivo: Completa com versionType 1 e mais grupos e perguntas; as da Mínima mantêm UID, grupo e order.
        var sut = ChecklistCatalogTestFactory.Create();

        var minimal = sut.GetSchema(ChecklistVersionType.Minimal, "3.1");
        var complete = sut.GetSchema(ChecklistVersionType.Complete, "3.1");

        minimal.Should().NotBeNull();
        complete.Should().NotBeNull();
        var minimalByUid = minimal!.Items.ToDictionary(i => i.QuestionUid, StringComparer.Ordinal);
        var completeByUid = complete!.Items.ToDictionary(i => i.QuestionUid, StringComparer.Ordinal);
        using (Assert.EnterMultipleScope())
        {
            minimal.VersionType.Should().Be(ChecklistVersionType.Minimal);
            complete.VersionType.Should().Be(ChecklistVersionType.Complete);
            complete.SchemaVersion.Should().Be(minimal.SchemaVersion);
            complete.Groups.Count.Should().BeGreaterThan(minimal.Groups.Count);
            complete.Items.Count.Should().BeGreaterThan(minimal.Items.Count);
            completeByUid.Keys.Should().Contain(minimalByUid.Keys);
            minimalByUid.Values.Should().OnlyContain(m =>
                completeByUid[m.QuestionUid].LegacyId == m.LegacyId
                && completeByUid[m.QuestionUid].Order == m.Order
                && completeByUid[m.QuestionUid].GroupUid == m.GroupUid);
            minimal.Items.Select(i => i.LegacyId).Should().NotContain("item_vaginal_sex");
            complete.Items.Select(i => i.LegacyId).Should().Contain("item_vaginal_sex");
            complete.Groups.Select(g => g.LegacyId).Should().Contain("grp_sexual_acts").And.Contain("grp_attraction_fantasy");
        }
    }

    [Test]
    public void GetSchema_WhenSimplified_ShouldExposeOnlyScaleQuestionsOfComplete()
    {
        // Cenário: Catálogo da Completa projetado na edição Simplificada.
        // Objetivo: A Simplificada expõe exatamente as perguntas de escala da Completa, com os mesmos UIDs, sem quantidade fixa.
        var sut = ChecklistCatalogTestFactory.Create();

        var complete = sut.GetSchema(ChecklistVersionType.Complete, "3.1");
        var simplified = sut.GetSchema(ChecklistVersionType.Simplified, "3.1");

        complete.Should().NotBeNull();
        simplified.Should().NotBeNull();
        var completeScaleUids = complete!.Items
            .Where(i => i.Type == ChecklistQuestionType.ScaleMatrix)
            .Select(i => i.QuestionUid)
            .ToArray();
        using (Assert.EnterMultipleScope())
        {
            simplified!.VersionType.Should().Be(ChecklistVersionType.Simplified);
            simplified.Items.Should().OnlyContain(i => i.Type == ChecklistQuestionType.ScaleMatrix);
            simplified.Items.Select(i => i.QuestionUid).Should().Equal(completeScaleUids);
            simplified.Items.Select(i => (i.QuestionUid, i.LegacyId, i.GroupUid, i.Order, i.RolePairId))
                .Should().Equal(complete.Items
                    .Where(i => i.Type == ChecklistQuestionType.ScaleMatrix)
                    .Select(i => (i.QuestionUid, i.LegacyId, i.GroupUid, i.Order, i.RolePairId)));
        }
    }

    [Test]
    public void GetSchema_WhenSimplified_ShouldDropGroupsWithoutQuestions()
    {
        // Cenário: A Completa tem grupos só de escolha ou texto; a Simplificada fica só com perguntas de escala.
        // Objetivo: Grupo sem pergunta restante sai da Simplificada; os grupos que ainda têm escala permanecem.
        var sut = ChecklistCatalogTestFactory.Create();

        var complete = sut.GetSchema(ChecklistVersionType.Complete, "3.1")!;
        var simplified = sut.GetSchema(ChecklistVersionType.Simplified, "3.1")!;

        var remainingGroupUids = simplified.Items.Select(i => i.GroupUid).ToHashSet(StringComparer.Ordinal);
        var droppedGroupUids = complete.Groups
            .Where(g => complete.Items.Where(i => i.GroupUid == g.GroupUid).All(i => i.Type != ChecklistQuestionType.ScaleMatrix))
            .Select(g => g.GroupUid)
            .ToArray();
        using (Assert.EnterMultipleScope())
        {
            droppedGroupUids.Should().NotBeEmpty();
            simplified.Groups.Select(g => g.GroupUid).Should().BeEquivalentTo(remainingGroupUids);
            simplified.Groups.Select(g => g.GroupUid).Should().NotContain(droppedGroupUids);
            simplified.Groups.Count.Should().BeLessThan(complete.Groups.Count);
        }
    }

    [Test]
    public void GetSchema_WhenSimplified_ShouldAllowOnlyFourScaleLevels()
    {
        // Cenário: Completa com os seis níveis de escala; Simplificada com Não, Talvez, Sim e Pular.
        // Objetivo: ValidScales fica só com 0, 1, 3 e 4; o 0 permanece porque o link Pular o grava.
        var sut = ChecklistCatalogTestFactory.Create();

        var simplified = sut.GetSchema(ChecklistVersionType.Simplified, "3.1")!;

        using (Assert.EnterMultipleScope())
        {
            simplified.ValidScales.Should().BeEquivalentTo(
            [
                ChecklistScaleLevelType.NotApplicable,
                ChecklistScaleLevelType.HardLimit,
                ChecklistScaleLevelType.Curious,
                ChecklistScaleLevelType.Enjoy,
            ]);
            simplified.ValidScales.Should().Contain(ChecklistScaleLevelType.NotApplicable);
            simplified.ValidScales.Should().NotContain(ChecklistScaleLevelType.SoftLimit);
            simplified.ValidScales.Should().NotContain(ChecklistScaleLevelType.Favorite);
        }
    }

    [Test]
    public void TryResolveItem_WhenQuestionIsNotScale_ShouldNotResolveInSimplified()
    {
        // Cenário: Pergunta de escolha (safeword) existe na Completa e não é de escala.
        // Objetivo: A Simplificada não resolve essa pergunta por ID legado nem por UID; a Completa continua resolvendo.
        var sut = ChecklistCatalogTestFactory.Create();

        var resolvedInSimplifiedByLegacy = sut.TryResolveItem(
            ChecklistVersionType.Simplified, "3.1", SafewordLegacyId, out _);
        var resolvedInSimplifiedByUid = sut.TryResolveItem(
            ChecklistVersionType.Simplified, "3.1", SafewordQuestionUid, out _);
        var resolvedInComplete = sut.TryResolveItem(
            ChecklistVersionType.Complete, "3.1", SafewordLegacyId, out var completeItem);

        using (Assert.EnterMultipleScope())
        {
            resolvedInSimplifiedByLegacy.Should().BeFalse();
            resolvedInSimplifiedByUid.Should().BeFalse();
            resolvedInComplete.Should().BeTrue();
            completeItem.Should().NotBeNull();
            completeItem!.Type.Should().NotBe(ChecklistQuestionType.ScaleMatrix);
        }
    }

    [Test]
    public void GetSchema_WhenSimplifiedIsLoaded_ShouldNotChangeComplete()
    {
        // Cenário: Completa carregada, depois a Simplificada (mesmo arquivo projetado) e de novo a Completa.
        // Objetivo: A projeção não altera o cache nem a definição da Completa (perguntas, escalas e versionType).
        var sut = ChecklistCatalogTestFactory.Create();

        var completeBefore = sut.GetSchema(ChecklistVersionType.Complete, "3.1")!;
        var completeItemUids = completeBefore.Items.Select(i => i.QuestionUid).ToArray();
        var completeScales = completeBefore.ValidScales.ToArray();
        var completeGroupUids = completeBefore.Groups.Select(g => g.GroupUid).ToArray();

        var simplified = sut.GetSchema(ChecklistVersionType.Simplified, "3.1");
        var completeAfter = sut.GetSchema(ChecklistVersionType.Complete, "3.1")!;

        using (Assert.EnterMultipleScope())
        {
            simplified.Should().NotBeNull();
            completeAfter.VersionType.Should().Be(ChecklistVersionType.Complete);
            completeAfter.Items.Select(i => i.QuestionUid).Should().Equal(completeItemUids);
            completeAfter.Groups.Select(g => g.GroupUid).Should().Equal(completeGroupUids);
            completeAfter.ValidScales.Should().BeEquivalentTo(completeScales);
            completeAfter.ValidScales.Should().HaveCount(6);
            completeAfter.Items.Should().Contain(i => i.Type != ChecklistQuestionType.ScaleMatrix);
            completeAfter.Should().BeSameAs(completeBefore);
        }
    }

    [Test]
    public void EmbeddedProvider_WhenVersionTypeIsCompleteOrUserCustom_ShouldSupportOnlyTheRegisteredOne()
    {
        // Cenário: Provider embutido consultado para Complete e Simplified (mesmo arquivo) e UserCustom (sem arquivo).
        // Objetivo: Suportar Complete e Simplified, carregar o recurso que declara versionType 1 e recusar UserCustom.
        var provider = new EmbeddedChecklistCatalogProvider();
        var complete = new ChecklistCatalogRequest("3.1", null, ChecklistVersionType.Complete);
        var simplified = new ChecklistCatalogRequest("3.1", null, ChecklistVersionType.Simplified);
        var userCustom = new ChecklistCatalogRequest("3.1", null, ChecklistVersionType.UserCustom);

        var raw = provider.LoadAsync(complete, CancellationToken.None).GetAwaiter().GetResult();
        var simplifiedRaw = provider.LoadAsync(simplified, CancellationToken.None).GetAwaiter().GetResult();
        using var document = JsonDocument.Parse(raw.Content);
        using var simplifiedDocument = JsonDocument.Parse(simplifiedRaw.Content);

        using (Assert.EnterMultipleScope())
        {
            provider.Supports(complete).Should().BeTrue();
            provider.Supports(simplified).Should().BeTrue();
            provider.Supports(userCustom).Should().BeFalse();
            document.RootElement.GetProperty("versionType").GetInt32().Should().Be((int)ChecklistVersionType.Complete);
            simplifiedDocument.RootElement.GetProperty("versionType").GetInt32().Should().Be((int)ChecklistVersionType.Complete);
            simplifiedRaw.Content.Should().Be(raw.Content);
        }
    }

    [TestCase(99)]
    [TestCase(-1)]
    [TestCase("not_a_type")]
    public void GetSchema_WhenQuestionTypeIsUnmapped_ShouldRejectWithoutEchoingContent(object invalidType)
    {
        // Cenário: Pergunta com `type` fora do mapa (número desconhecido, negativo ou string desconhecida).
        // Objetivo: Falha de carga do catálogo, sem ecoar o valor informado.
        var json = Mutate(root =>
            root["groups"]![0]!["items"]![0]!["type"] = JsonValue.Create(invalidType));

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>()
            .WithMessage("*type is not a mapped question type*")
            .Where(e => !e.Message.Contains("not_a_type", StringComparison.Ordinal) && !e.Message.Contains("99", StringComparison.Ordinal));
    }

    [Test]
    public void GetSchema_WhenScaleHasValueZero_ShouldKeepNotApplicableAsValidScale()
    {
        // Cenário: Catálogo 3.0 numérico cuja escala NotApplicable tem id e value 0.
        // Objetivo: Garantir que o 0 é uma escala válida (nunca tratado como ausente) e que o conjunto tem as 6 escalas.
        var schema = LoadSchema(ReadEmbeddedJson());

        schema.ValidScales.Should().Contain(ChecklistScaleLevelType.NotApplicable);
        schema.ValidScales.Should().HaveCount(6);
    }

    [Test]
    public void GetSchema_WhenScaleIdDiffersFromValue_ShouldReject()
    {
        // Cenário: Escala com id 1 e value 2 (modo híbrido exige id igual a value).
        // Objetivo: Rejeitar o catálogo na carga.
        var json = Mutate(root => root["scales"]![1]!["value"] = 2);

        var act = () => LoadWithEmbeddedKindProvider(json);

        act.Should().Throw<InvalidOperationException>().WithMessage("*id and value must be the same scale level*");
    }

    [TestCase(ChecklistVersionType.Minimal, 2)]
    [TestCase(ChecklistVersionType.Complete, 3)]
    public void GetSchema_WhenLoadingEmbeddedCatalog_ShouldSeparateChoiceGroupsFromScaleGroups(ChecklistVersionType versionType, int choiceGroups)
    {
        // Cenário: Catálogos embutidos da Mínima e da Completa.
        // Objetivo: Todo grupo declara o grupo de ordenação, e ele combina com o tipo das perguntas.
        var sut = ChecklistCatalogTestFactory.Create(Mock.Of<IAppLogger>(), [new EmbeddedChecklistCatalogProvider()], "embedded");

        var schema = sut.GetSchema(versionType, "3.1")!;

        var scaleGroupUids = schema.Items
            .Where(i => i.Type == ChecklistQuestionType.ScaleMatrix)
            .Select(i => i.GroupUid)
            .ToHashSet(StringComparer.Ordinal);
        using (Assert.EnterMultipleScope())
        {
            schema.Groups.Count(g => g.OrderGroup == ChecklistOrderGroupType.MultipleChoice).Should().Be(choiceGroups);
            schema.Groups.Should().OnlyContain(g =>
                g.OrderGroup == (scaleGroupUids.Contains(g.GroupUid) ? ChecklistOrderGroupType.ScaleChoice : ChecklistOrderGroupType.MultipleChoice));
        }
    }

    [TestCase(null)]
    [TestCase(9)]
    [TestCase("scale_choice")]
    public void GetSchema_WhenOrderGroupIsMissingOrUnmapped_ShouldLoadWithoutIt(object? orderGroup)
    {
        // Cenário: Grupo sem `orderGroup` (catálogo antigo), com número fora do mapa ou com texto.
        // Objetivo: Carregar o catálogo e deixar o campo nulo.
        var json = Mutate(root => root["groups"]![0]!["orderGroup"] = JsonValue.Create(orderGroup));

        var schema = LoadSchema(json);

        schema.Groups[0].OrderGroup.Should().BeNull();
    }

    [Test]
    public void GetSchema_WhenOptionalEnumsAreUnmapped_ShouldIgnoreThemAndLogOnlyTheCount()
    {
        // Cenário: Escala, papel de participante e rolePairId fora do mapa, em um catálogo por provider embutido.
        // Objetivo: Carregar ignorando os valores, usando origem Base por padrão, e registrar apenas a contagem (sem o conteúdo).
        var logger = new Mock<IAppLogger>();
        var loggedArgs = new List<object[]>();
        logger
            .Setup(l => l.LogWarning(It.IsAny<string>(), It.IsAny<object[]>()))
            .Callback<string, object[]>((_, args) => loggedArgs.Add(args));
        var json = Mutate(root =>
        {
            root["scales"]!.AsArray().Add(new JsonObject { ["id"] = 77, ["value"] = 77, ["order"] = 7 });
            root["groups"]![0]!["participantRoles"]!.AsArray().Add(88);
            root["groups"]![0]!["rolePairId"] = "secret-pair";
            root["groups"]![0]!["origin"] = 55;
        });

        var sut = ChecklistCatalogTestFactory.Create(logger.Object, [new FakeProvider("embedded", json)], "embedded");
        var schema = sut.GetSchema("3.0")!;

        using (Assert.EnterMultipleScope())
        {
            schema.ValidScales.Should().HaveCount(6);
            schema.Groups[0].RolePairId.Should().BeNull();
            schema.Groups[0].Origin.Should().Be(ChecklistItemOriginType.Base);
            schema.Groups[0].ParticipantRoles.Should().HaveCount(11);
            loggedArgs.Should().ContainSingle();
            loggedArgs[0].Should().Contain(4);
            loggedArgs[0].OfType<string>().Should().NotContain(text => text.Contains("secret", StringComparison.Ordinal));
        }
    }

    private static ChecklistSchemaDefinition LoadSchema(string json, string version = "3.0")
    {
        var provider = new FakeProvider("embedded", json);
        return ChecklistCatalogTestFactory.Create(Mock.Of<IAppLogger>(), [provider], "embedded").GetSchema(version)!;
    }

    /// <summary>Converte o catálogo numérico em strings legadas (formato 2.0) com `schemaVersion` "2.0".</summary>
    private static void ToLegacyStrings(JsonNode root)
    {
        static JsonNode Roles(JsonNode? roles) =>
            new JsonArray(roles!.AsArray().Select(r => (JsonNode?)ChecklistEnumWire.ToLegacy((ChecklistParticipantRoleType)r!.GetValue<int>())).ToArray());

        static void Node(JsonNode node)
        {
            node["origin"] = ChecklistEnumWire.ToLegacy((ChecklistItemOriginType)node["origin"]!.GetValue<int>());
            if (node["rolePairId"] is { } pair)
            {
                node["rolePairId"] = ChecklistEnumWire.ToLegacy((ChecklistRolePairType)pair.GetValue<int>());
            }

            if (node["participantRoles"] is { } roles)
            {
                node["participantRoles"] = Roles(roles);
            }
        }

        root["schemaVersion"] = "2.0";
        root["supersedes"] = new JsonArray("1.0.0", "1.1.0");
        root["participantRoles"] = Roles(root["participantRoles"]);
        foreach (var scale in root["scales"]!.AsArray())
        {
            var legacy = ChecklistEnumWire.ToLegacy((ChecklistScaleLevelType)scale!["id"]!.GetValue<int>());
            scale["id"] = legacy;
            scale["value"] = legacy;
        }

        foreach (var group in root["groups"]!.AsArray())
        {
            Node(group!);
            foreach (var item in group!["items"]!.AsArray())
            {
                Node(item!);
                item!["type"] = ChecklistEnumWire.ToLegacy((ChecklistQuestionType)item["type"]!.GetValue<int>());
            }
        }
    }

    private static string ReadEmbeddedJson()
    {
        var raw = new EmbeddedChecklistCatalogProvider()
            .LoadAsync(new ChecklistCatalogRequest("2.0"), CancellationToken.None)
            .GetAwaiter().GetResult();
        return raw.Content;
    }

    private static string Mutate(Action<JsonNode> mutation)
    {
        var root = JsonNode.Parse(ReadEmbeddedJson())!;
        mutation(root);
        return root.ToJsonString();
    }

    private static void LoadWithEmbeddedKindProvider(string json)
    {
        // Provider fake com Kind "embedded": não há fallback para si mesmo, então a rejeição aflora.
        var provider = new FakeProvider("embedded", json);
        ChecklistCatalogTestFactory.Create(Mock.Of<IAppLogger>(), [provider], "embedded").GetSchema("2.0");
    }

    private sealed class FakeProvider : IChecklistCatalogProvider
    {
        private readonly string? _content;
        private readonly Exception? _exception;

        public FakeProvider(string kind, string? content = null, Exception? exception = null)
        {
            Kind = kind;
            _content = content;
            _exception = exception;
        }

        public int LoadCount { get; private set; }

        public string Kind { get; }

        public bool Supports(ChecklistCatalogRequest request)
        {
            return string.Equals(request.Source, Kind, StringComparison.OrdinalIgnoreCase);
        }

        public Task<RawChecklistCatalog> LoadAsync(ChecklistCatalogRequest request, CancellationToken cancellationToken)
        {
            LoadCount++;
            return _exception is not null
                ? Task.FromException<RawChecklistCatalog>(_exception)
                : Task.FromResult(new RawChecklistCatalog(Kind, _content!));
        }
    }
}
