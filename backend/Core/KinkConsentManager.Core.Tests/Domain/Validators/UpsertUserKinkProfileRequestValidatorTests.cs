using System.Globalization;
using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using KinkConsentManager.Core.Domain.Validators.Profiles;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Service.Localization;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class UpsertUserKinkProfileRequestValidatorTests
{
    private const string Version = "3.1";
    private const ChecklistQuestionType SingleChoice = ChecklistQuestionType.SingleChoice;
    private const ChecklistQuestionType MultipleChoice = ChecklistQuestionType.MultipleChoice;
    private const ChecklistQuestionType RestrictedText = ChecklistQuestionType.RestrictedText;
    private const string SaferSexBarriersLegacyId = "item_safer_sex_barriers";

    private ServiceProvider _serviceProvider = null!;
    private IChecklistSchemaCatalog _catalog = null!;
    private IValidator<UpsertUserKinkProfileRequestDto> _sut = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures =
                [
                    new CultureInfo("en-US"),
                    new CultureInfo("pt-BR")
                ];
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();
        services.AddValidatorsFromAssemblyContaining<UpsertUserKinkProfileRequestValidator>();
        services.AddSingleton<IChecklistSchemaCatalog>(ChecklistCatalogTestFactory.Create());
        services.AddSingleton<IChecklistAnswerKeyResolver, ChecklistAnswerKeyResolver>();

        _serviceProvider = services.BuildServiceProvider();
        _catalog = _serviceProvider.GetRequiredService<IChecklistSchemaCatalog>();
        _sut = _serviceProvider.GetRequiredService<IValidator<UpsertUserKinkProfileRequestDto>>();
    }

    [TearDown]
    public void TearDown() => _serviceProvider.Dispose();

    [Test]
    public async Task Validate_WhenPayloadIsValid_ShouldSucceed()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest());
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenDisplayNameBlank_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with { DisplayName = "   " });
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(UpsertUserKinkProfileRequestDto.DisplayName));
    }

    [Test]
    public async Task Validate_WhenRolesEmpty_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with { Roles = Array.Empty<string>() });
        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(UpsertUserKinkProfileRequestDto.Roles));
    }

    [Test]
    public async Task Validate_WhenRoleNotInCatalog_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with { Roles = ["not-a-role"] });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenNotInformedMixed_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            RelationshipTypes =
            [
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.NotInformed },
                new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.Monogamy }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomWithoutText_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKindType.Custom, CustomText = null }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomTextOnNonCustom_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            Locations =
            [
                new ProfileLocation { Kind = ProfileLocationKindType.Private, CustomText = "nope" }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenDuplicateKinds_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            InterestCategories =
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage },
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage }
            ]
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenCustomExperienceWithoutYears_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            TheoreticalExperience = ProfileExperienceLevelType.Custom,
            TheoreticalExperienceYears = null
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenNonCustomExperienceWithYears_ShouldFail()
    {
        var result = await _sut.ValidateAsync(CreateValidRequest() with
        {
            PracticalExperience = ProfileExperienceLevelType.Years0To3,
            PracticalExperienceYears = 2
        });
        result.IsValid.Should().BeFalse();
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsAreValidForAllEligibleQuestions_ShouldSucceed()
    {
        // Cenário: Defaults preenchidos para todas as perguntas elegíveis (múltipla escolha e texto restrito).
        // Objetivo: Garantir que payload coerente com o catálogo seja aceito.
        var defaults = BuildValidDefaultsForAllEligible();

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        using (Assert.EnterMultipleScope())
        {
            defaults.Should().HaveCount(_catalog.GetSchema(Version)!.Items.Count(i => i.ProfileEligible));
            result.IsValid.Should().BeTrue();
        }
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsAreNullOrEmpty_ShouldSucceed()
    {
        // Cenário: Campo ausente (preserva) e objeto vazio (limpa).
        // Objetivo: Ambos são válidos; a semântica é tratada no serviço.
        var absent = await _sut.ValidateAsync(CreateValidRequest());
        var empty = await _sut.ValidateAsync(CreateValidRequest() with
        {
            ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>()
        });

        using (Assert.EnterMultipleScope())
        {
            absent.IsValid.Should().BeTrue();
            empty.IsValid.Should().BeTrue();
        }
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsQuestionKeyIsLegacyId_ShouldFailWithUnknownQuestionKey()
    {
        // Cenário: Chave pelo ID legado de uma pergunta existente (só vale o questionUid).
        // Objetivo: Rejeitar com a chave de mensagem de pergunta desconhecida.
        var eligible = GetEligible(SingleChoice);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [eligible.LegacyId] = new() { SelectedOptionUid = eligible.Options[0].OptionUid }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsUnknownQuestion);
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsQuestionOrOptionDoesNotExist_ShouldSucceed()
    {
        // Cenário: Padrão de pergunta removida e opção removida de pergunta existente.
        // Objetivo: Ignorar ambos sem 422.
        // Arrange
        var multiple = GetEligible(MultipleChoice);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            ["question_00000000-0000-4000-8000-000000000000"] = new() { CustomText = "x" },
            [multiple.QuestionUid] = new()
            {
                SelectedOptionUids = [multiple.Options[0].OptionUid, "option_00000000-0000-4000-8000-000000000000"]
            }
        };

        // Act
        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsQuestionIsNotEligible_ShouldFailWithNotEligibleKey()
    {
        // Cenário: Pergunta scale_matrix (Dar/Receber), que não é elegível ao perfil.
        // Objetivo: Rejeitar com a chave de não elegível.
        var notEligible = _catalog.GetSchema(Version)!.Items.First(i => !i.ProfileEligible);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [notEligible.QuestionUid] = new() { SelectedOptionUid = "option_x" }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsNotEligible);
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsOptionIsInvalid_ShouldFailWithInvalidOptionKey()
    {
        // Cenário: Opção de outra pergunta e ID legado de uma opção existente (só vale o optionUid).
        // Objetivo: Rejeitar com a chave de opção inválida.
        var single = GetEligible(SingleChoice);
        var multiple = GetEligible(MultipleChoice);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [multiple.QuestionUid] = new()
            {
                SelectedOptionUids = [single.Options[0].OptionUid, multiple.Options[0].LegacyId]
            }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsInvalidOption);
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsOptionIsEmpty_ShouldFailWithInvalidOptionKey()
    {
        // Cenário: Lista de opções com um item vazio.
        // Objetivo: Recusar; não é opção removida do catálogo.
        // Arrange
        var multiple = GetEligible(MultipleChoice);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [multiple.QuestionUid] = new() { SelectedOptionUids = [""] }
        };

        // Act
        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        // Assert
        AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsInvalidOption);
    }

    [TestCase(SingleChoice)]
    [TestCase(MultipleChoice)]
    public async Task Validate_WhenChecklistDefaultsUseOtherInQuestionThatForbidsIt_ShouldFailWithOtherNotAllowedKey(ChecklistQuestionType type)
    {
        // Cenário: "__other__" em pergunta elegível sem allowOtherOption (catálogo atual sempre permite, então usa resolver simulado).
        // Objetivo: Rejeitar com a chave de "Outro" não permitido.
        const string questionUid = "question_33333333-3333-4333-8333-333333333333";
        var question = new ChecklistSchemaItemDefinition(
            questionUid, "group_x", "legacy_q", "legacy_q", type, 1, ChecklistItemOriginType.Base, true, [], AllowOtherOption: false, MaxLength: 50);
        var resolver = new Mock<IChecklistAnswerKeyResolver>();
        resolver.Setup(r => r.ForVersion(ChecklistVersionType.Complete)).Returns(resolver.Object);
        resolver
            .Setup(r => r.TryResolveQuestion(Version, questionUid, out It.Ref<ChecklistSchemaItemDefinition?>.IsAny))
            .Returns(new TryResolveQuestionCallback((string _, string? _, out ChecklistSchemaItemDefinition? q) =>
            {
                q = question;
                return true;
            }));
        var sut = new UpsertUserKinkProfileRequestValidator(
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            resolver.Object);
        var value = type == SingleChoice
            ? new ProfileChecklistDefault { SelectedOptionUid = ChecklistAnswersDocument.OtherOptionSentinel, OtherText = "x" }
            : new ProfileChecklistDefault { SelectedOptionUids = [ChecklistAnswersDocument.OtherOptionSentinel], OtherText = "x" };

        var result = await sut.ValidateAsync(CreateValidRequest() with
        {
            ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault> { [questionUid] = value }
        });

        AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsOtherNotAllowed);
    }

    [TestCase(true)]
    [TestCase(false)]
    public async Task Validate_WhenChecklistDefaultsAnswerCompleteOnlyMultipleChoiceQuestion_ShouldSucceed(bool asList)
    {
        // Cenário: Padrão do perfil para item_safer_sex_barriers (elegível só na Completa), em lista ou no formato antigo de escolha única.
        // Objetivo: O PUT do perfil aceita os dois formatos, pois os padrões são validados contra a edição Completa.
        var question = GetCompleteOnlyEligible();
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [question.QuestionUid] = asList
                ? new() { SelectedOptionUids = [question.Options[0].OptionUid, question.Options[2].OptionUid] }
                : new() { SelectedOptionUid = question.Options[0].OptionUid }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        using (Assert.EnterMultipleScope())
        {
            question.LegacyId.Should().Be(SaferSexBarriersLegacyId);
            question.Type.Should().Be(MultipleChoice);
            result.IsValid.Should().BeTrue();
        }
    }

    [TestCase("item_photos_videos")]
    [TestCase("item_fantasy_vore")]
    public async Task Validate_WhenChecklistDefaultsAnswerConvertedQuestion_ShouldSucceed(string legacyId)
    {
        // Cenário: Padrão do perfil para uma pergunta que passou a escolha única.
        // Objetivo: A pergunta é elegível e o PUT do perfil aceita a opção.
        var question = _catalog.GetSchema(ChecklistVersionType.Complete, Version)!.Items.Single(i => i.LegacyId == legacyId);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [question.QuestionUid] = new() { SelectedOptionUid = question.Options[2].OptionUid }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        result.IsValid.Should().BeTrue();
    }

    [TestCase("question_0609eec6-567b-40e4-8c84-214e77d9b9ca")]
    [TestCase("item_attraction_amputees")]
    public async Task Validate_WhenChecklistDefaultsAnswerRemovedQuestion_ShouldSucceed(string key)
    {
        // Cenário: App antigo em cache envia o padrão da pergunta removida, por UID ou ID legado.
        // Objetivo: A chave é ignorada na validação, sem 422.
        // Arrange
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [key] = new() { SelectedOptionUid = "option_x" }
        };

        // Act
        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsAnswerNewScaleQuestion_ShouldFailWithNotEligibleKey()
    {
        // Cenário: Pergunta nova da Completa de escala (não elegível ao perfil; o catálogo ainda não tem nova de múltipla escolha).
        // Objetivo: Rejeitar com a chave de pergunta não elegível.
        var minimalUids = _catalog.GetSchema(Version)!.Items.Select(i => i.QuestionUid).ToHashSet(StringComparer.Ordinal);
        var scale = _catalog.GetSchema(ChecklistVersionType.Complete, Version)!.Items
            .First(i => !minimalUids.Contains(i.QuestionUid) && i.Type == ChecklistQuestionType.ScaleMatrix);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [scale.QuestionUid] = new() { CustomText = "x" }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsNotEligible);
    }

    private ChecklistSchemaItemDefinition GetCompleteOnlyEligible() =>
        _catalog.GetSchema(ChecklistVersionType.Complete, Version)!.Items.Single(i => i.QuestionUid != null && i.LegacyId == SaferSexBarriersLegacyId);

    private delegate bool TryResolveQuestionCallback(string schemaVersion, string? uid, out ChecklistSchemaItemDefinition? question);

    [Test]
    public async Task Validate_WhenChecklistDefaultsTextExceedsMaxLength_ShouldFailWithTextTooLongKey()
    {
        // Cenário: Texto de "Outro" e texto livre acima do maxLength declarado no catálogo.
        // Objetivo: Rejeitar com a chave de texto longo demais.
        var multiple = GetEligible(MultipleChoice);
        var text = GetEligible(RestrictedText);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [multiple.QuestionUid] = new()
            {
                SelectedOptionUids = [ChecklistAnswersDocument.OtherOptionSentinel],
                OtherText = new string('a', multiple.MaxLength!.Value + 1)
            },
            [text.QuestionUid] = new() { CustomText = new string('b', text.MaxLength!.Value + 1) }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsTextTooLong);
    }

    [TestCase(300, true)]
    [TestCase(301, false)]
    public async Task Validate_WhenQuestionHasNoMaxLength_ShouldApplyDefaultCeilingOf300(int length, bool expectedValid)
    {
        // Cenário: Pergunta de texto livre sem maxLength no catálogo e texto no limite / acima do teto padrão de segurança.
        // Objetivo: Aceitar até 300 caracteres e rejeitar 301 com a chave de texto longo demais.
        const string questionUid = "question_44444444-4444-4444-8444-444444444444";
        var question = new ChecklistSchemaItemDefinition(
            questionUid, "group_x", "legacy_q", "legacy_q", RestrictedText, 1, ChecklistItemOriginType.Base, true, [], AllowOtherOption: false, MaxLength: null);
        var resolver = new Mock<IChecklistAnswerKeyResolver>();
        resolver.Setup(r => r.ForVersion(ChecklistVersionType.Complete)).Returns(resolver.Object);
        resolver
            .Setup(r => r.TryResolveQuestion(Version, questionUid, out It.Ref<ChecklistSchemaItemDefinition?>.IsAny))
            .Returns(new TryResolveQuestionCallback((string _, string? _, out ChecklistSchemaItemDefinition? q) =>
            {
                q = question;
                return true;
            }));
        var sut = new UpsertUserKinkProfileRequestValidator(
            _serviceProvider.GetRequiredService<IValidationMessageService>(),
            resolver.Object);

        var result = await sut.ValidateAsync(CreateValidRequest() with
        {
            ChecklistDefaults = new Dictionary<string, ProfileChecklistDefault>
            {
                [questionUid] = new() { CustomText = new string('c', length) }
            }
        });

        result.IsValid.Should().Be(expectedValid);
        if (!expectedValid)
        {
            AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsTextTooLong);
        }
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsTextIsAtMaxLength_ShouldSucceed()
    {
        // Cenário: Texto exatamente no limite do catálogo.
        // Objetivo: O limite é inclusivo.
        var text = GetEligible(RestrictedText);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [text.QuestionUid] = new() { CustomText = new string('b', text.MaxLength!.Value) }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsShapeMismatchesQuestionType_ShouldFailWithInvalidValueKey()
    {
        // Cenário: Escolha única sem opção, múltipla com lista vazia, texto sem conteúdo,
        // "Outro" sem OtherText, os dois formatos de opção juntos, OtherText sem "Outro" e identidade divergente da chave.
        // Objetivo: Cada formato incoerente com o tipo da pergunta é rejeitado como valor inválido.
        var single = GetEligible(SingleChoice);
        var multiple = GetEligible(MultipleChoice);
        var text = GetEligible(RestrictedText);

        var cases = new Dictionary<string, ProfileChecklistDefault>[]
        {
            new() { [single.QuestionUid] = new() },
            new() { [multiple.QuestionUid] = new() { SelectedOptionUids = [] } },
            new() { [text.QuestionUid] = new() { CustomText = "   " } },
            new() { [multiple.QuestionUid] = new() { SelectedOptionUids = [ChecklistAnswersDocument.OtherOptionSentinel] } },
            new() { [multiple.QuestionUid] = new() { SelectedOptionUid = multiple.Options[0].OptionUid, SelectedOptionUids = [multiple.Options[1].OptionUid] } },
            new() { [single.QuestionUid] = new() { SelectedOptionUid = single.Options[0].OptionUid, OtherText = "x" } },
            new() { [single.QuestionUid] = new() { QuestionUid = multiple.QuestionUid, SelectedOptionUid = single.Options[0].OptionUid } },
            new() { [multiple.QuestionUid] = new() { SelectedOptionUids = [multiple.Options[0].OptionUid, multiple.Options[0].OptionUid] } },
            new() { [text.QuestionUid] = new() { SelectedOptionUid = single.Options[0].OptionUid, CustomText = "x" } }
        };

        foreach (var defaults in cases)
        {
            var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

            AssertSingleKey(result, ProfileMessageKeys.ChecklistDefaultsInvalidValue);
        }
    }

    [Test]
    public async Task Validate_WhenChecklistDefaultsFail_ShouldNotLeakAnswerContentInMessages()
    {
        // Cenário: Texto sensível inválido (acima do limite) enviado nos defaults.
        // Objetivo: A mensagem de erro nunca carrega o conteúdo informado (LGPD).
        var text = GetEligible(RestrictedText);
        var secret = new string('s', text.MaxLength!.Value + 1);
        var defaults = new Dictionary<string, ProfileChecklistDefault>
        {
            [text.QuestionUid] = new() { CustomText = secret }
        };

        var result = await _sut.ValidateAsync(CreateValidRequest() with { ChecklistDefaults = defaults });

        result.Errors.Should().NotContain(e => e.ErrorMessage.Contains(secret));
    }

    private ChecklistSchemaItemDefinition GetEligible(ChecklistQuestionType type) =>
        _catalog.GetSchema(ChecklistVersionType.Complete, Version)!.Items.First(i => i.ProfileEligible && i.Type == type);

    private Dictionary<string, ProfileChecklistDefault> BuildValidDefaultsForAllEligible()
    {
        var result = new Dictionary<string, ProfileChecklistDefault>();
        foreach (var item in _catalog.GetSchema(Version)!.Items.Where(i => i.ProfileEligible))
        {
            result[item.QuestionUid] = item.Type switch
            {
                ChecklistQuestionType.SingleChoice => new ProfileChecklistDefault { SelectedOptionUid = item.Options[0].OptionUid },
                ChecklistQuestionType.MultipleChoice => new ProfileChecklistDefault { SelectedOptionUids = [item.Options[0].OptionUid] },
                _ => new ProfileChecklistDefault { CustomText = "texto" }
            };
        }

        return result;
    }

    private static void AssertSingleKey(FluentValidation.Results.ValidationResult result, string expectedKey)
    {
        result.IsValid.Should().BeFalse();
        result.Errors.Should().OnlyContain(e =>
            e.PropertyName == nameof(UpsertUserKinkProfileRequestDto.ChecklistDefaults)
            && e.CustomState is FunctionalMessageKeyState
            && ((FunctionalMessageKeyState)e.CustomState).MessageKey == expectedKey);
    }

    private static UpsertUserKinkProfileRequestDto CreateValidRequest() =>
        new(
            "Nick",
            ["top", "switch"],
            ProfilePainToleranceType.Medium,
            ProfileExperienceLevelType.Years3To5,
            null,
            ProfileExperienceLevelType.Custom,
            7,
            [new ProfileRelationshipType { Kind = ProfileRelationshipTypeKindType.NotInformed }],
            [new ProfileLocation { Kind = ProfileLocationKindType.Private }],
            [
                new ProfileInterestCategory { Kind = ProfileInterestCategoryKindType.Bondage },
                new ProfileInterestCategory
                {
                    Kind = ProfileInterestCategoryKindType.Custom,
                    CustomText = "Impact play soft"
                }
            ]);
}
