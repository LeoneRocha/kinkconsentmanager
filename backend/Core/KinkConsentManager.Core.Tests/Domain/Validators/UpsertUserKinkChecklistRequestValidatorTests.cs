using System.Globalization;
using System.Text.Json.Nodes;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Checklists;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using KinkConsentManager.Core.Infrastructure.Data;
using KinkConsentManager.Core.Infrastructure.Schemas;
using KinkConsentManager.Core.Service.Services;
using KinkConsentManager.Core.Tests.Infrastructure;
using KinkConsentManager.Core.Service.Localization;
using Microsoft.Extensions.DependencyInjection;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Infrastructure.DependencyInjection;

namespace KinkConsentManager.Core.Tests.Domain.Validators;

[TestFixture]
public sealed class UpsertUserKinkChecklistRequestValidatorTests
{
    private ServiceProvider _serviceProvider = null!;
    private ChecklistSchemaCatalog _catalog = null!;
    private UpsertUserKinkChecklistRequestValidator _validator = null!;

    [SetUp]
    public void SetUp()
    {
        var services = new ServiceCollection();
        services.AddSmartCoreHubFunctionalMessages(
            options =>
            {
                options.DefaultCulture = new CultureInfo("en-US");
                options.SupportedCultures = new List<CultureInfo>
                {
                    new("en-US"),
                    new("pt-BR"),
                    new("es-ES")
                };
            },
            typeof(KinkConsentManagerDbContext).Assembly,
            "KinkConsentManager.Core.Infrastructure.Localization.Resources");
        services.AddScoped<IValidationMessageService, ValidationMessageService>();

        _catalog = ChecklistCatalogTestFactory.Create();
        _serviceProvider = services.BuildServiceProvider();
        var messages = _serviceProvider.GetRequiredService<IValidationMessageService>();
        _validator = new UpsertUserKinkChecklistRequestValidator(messages, _catalog, new ChecklistAnswerKeyResolver(_catalog));
    }

    [TearDown]
    public void TearDown()
    {
        _serviceProvider.Dispose();
    }

    [Test]
    public async Task ValidateAsync_WhenVersionTypeIsNullOrExplicitMinimal_ShouldSucceed()
    {
        // Cenário: versionType ausente (app antigo) e 0 (Minimal) explícito.
        // Objetivo: Ambos válidos; o 0 nunca é tratado como ausente.
        var withoutVersionType = new UpsertUserKinkChecklistRequestDto("3.1", "pt-BR", "{}", DateTime.UtcNow);
        var explicitMinimal = withoutVersionType with { VersionType = ChecklistVersionType.Minimal };

        var first = await _validator.ValidateAsync(withoutVersionType);
        var second = await _validator.ValidateAsync(explicitMinimal);

        using (Assert.EnterMultipleScope())
        {
            first.IsValid.Should().BeTrue();
            second.IsValid.Should().BeTrue();
        }
    }

    [Test]
    public async Task ValidateAsync_WhenVersionTypeIsComplete_ShouldPass()
    {
        // Cenário: PUT com versionType 1 (Complete), que agora tem catálogo embutido, e respostas vazias.
        // Objetivo: Aceitar a edição Completa na validação do upsert.
        var request = new UpsertUserKinkChecklistRequestDto("3.1", "pt-BR", "{}", DateTime.UtcNow, VersionType: ChecklistVersionType.Complete);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [TestCase(ChecklistVersionType.UserCustom)]
    [TestCase(ChecklistVersionType.TemplateCustom)]
    [TestCase((ChecklistVersionType)99)]
    public async Task ValidateAsync_WhenVersionTypeHasNoCatalog_ShouldFailWithInvalidKey(ChecklistVersionType versionType)
    {
        // Cenário: Edições sem catálogo embutido (UserCustom 2 e TemplateCustom 3) ou valor fora do enum (99).
        // Objetivo: Rejeitar com o código VersionTypeInvalid.
        var request = new UpsertUserKinkChecklistRequestDto("3.1", "pt-BR", "{}", DateTime.UtcNow, VersionType: versionType);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == "VersionType" && e.ErrorCode.EndsWith("VersionTypeInvalid"));
    }

    [TestCase("pt-BR")]
    [TestCase("en-US")]
    [TestCase("es-ES")]
    public async Task ValidateAsync_WhenPayloadIsValid_ShouldSucceed(string supportedLanguage)
    {
        // Cenário: Payload válido com versão de schema, idioma suportado, objeto JSON e ExpectedVersion positivo.
        // Objetivo: Garantir aprovação sem falhas de validação.
        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            supportedLanguage,
            "{\"item_rope\":{\"primaryScale\":\"enjoy\"}}",
            DateTime.UtcNow,
            1);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [TestCase("2.0")]
    [TestCase("1.0")]
    [TestCase("1.0.0")]
    [TestCase("1.1.0")]
    public async Task ValidateAsync_WhenSchemaVersionHasTwoOrThreeParts_ShouldSucceed(string validVersion)
    {
        // Cenário: SchemaVersion no formato atual de dois números ("2.0") ou no legado de três ("1.0.0", "1.1.0").
        // Objetivo: Aceitar as duas formas sem falha de validação.
        var request = new UpsertUserKinkChecklistRequestDto(
            validVersion,
            "pt-BR",
            "{}",
            DateTime.UtcNow);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [TestCase("9.9.9")]
    [TestCase("4.0")]
    [TestCase("1.2.0")]
    public async Task ValidateAsync_WhenSchemaVersionHasValidFormatButIsNotSupported_ShouldFailWithUnsupportedSchema(string unsupportedVersion)
    {
        // Cenário: SchemaVersion com formato válido, mas fora do catálogo (corrente 2.0 e substituídas 1.0.0/1.1.0).
        // Objetivo: Rejeitar com ValidationMessageKeys.ChecklistUnsupportedSchema e o código de erro dedicado.
        var request = new UpsertUserKinkChecklistRequestDto(
            unsupportedVersion,
            "pt-BR",
            "{}",
            DateTime.UtcNow);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().ContainSingle();
        result.Errors[0].PropertyName.Should().Be(nameof(UpsertUserKinkChecklistRequestDto.SchemaVersion));
        result.Errors[0].ErrorCode.Should().Be("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.SchemaVersionUnsupported");
        (result.Errors[0].CustomState as FunctionalMessageKeyState)?.MessageKey.Should().Be(ValidationMessageKeys.ChecklistUnsupportedSchema);
    }

    [TestCase("v1")]
    [TestCase("1")]
    [TestCase("1.0.0.0")]
    [TestCase("abc")]
    [TestCase("")]
    public async Task ValidateAsync_WhenSchemaVersionHasUnsupportedFormat_ShouldFailWithInvalidFormat(string invalidVersion)
    {
        // Cenário: SchemaVersion fora do formato major.minor[.patch] (ex.: "v1", "1" ou "1.0.0.0").
        // Objetivo: Rejeitar com ValidationMessageKeys.InvalidFormat.
        var request = new UpsertUserKinkChecklistRequestDto(
            invalidVersion,
            "pt-BR",
            "{}",
            DateTime.UtcNow);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(UpsertUserKinkChecklistRequestDto.SchemaVersion));
    }

    [TestCase("nl-NL")]
    [TestCase("sv-SE")]
    public async Task ValidateAsync_WhenLanguageIsUnsupported_ShouldLocalizeMessageInEnPtAndEs(string unsupportedLanguage)
    {
        // Cenário: Idioma não suportado enviado com cultura ativa en-US, pt-BR e es-ES.
        // Objetivo: Garantir erro Validation.Checklist.InvalidLanguage localizado dinamicamente.
        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            unsupportedLanguage,
            "{}",
            DateTime.UtcNow);

        var originalCulture = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = new CultureInfo("en-US");
            var enResult = await _validator.ValidateAsync(request);

            CultureInfo.CurrentUICulture = new CultureInfo("pt-BR");
            var ptResult = await _validator.ValidateAsync(request);

            CultureInfo.CurrentUICulture = new CultureInfo("es-ES");
            var esResult = await _validator.ValidateAsync(request);

            enResult.IsValid.Should().BeFalse();
            ptResult.IsValid.Should().BeFalse();
            esResult.IsValid.Should().BeFalse();
            (enResult.Errors[0].CustomState as FunctionalMessageKeyState)?.MessageKey.Should().Be(ValidationMessageKeys.ChecklistInvalidLanguage);
            (ptResult.Errors[0].CustomState as FunctionalMessageKeyState)?.MessageKey.Should().Be(ValidationMessageKeys.ChecklistInvalidLanguage);
            (esResult.Errors[0].CustomState as FunctionalMessageKeyState)?.MessageKey.Should().Be(ValidationMessageKeys.ChecklistInvalidLanguage);
            enResult.Errors[0].ErrorMessage.Should().Contain("Supported languages");
            ptResult.Errors[0].ErrorMessage.Should().Contain("idiomas suportados");
            esResult.Errors[0].ErrorMessage.Should().Contain("idiomas soportados");
        }
        finally
        {
            CultureInfo.CurrentUICulture = originalCulture;
        }
    }

    [TestCase("{invalid-json")]
    [TestCase("[1, 2, 3]")]
    [TestCase("\"string-only\"")]
    [TestCase("123")]
    public async Task ValidateAsync_WhenAnswersJsonIsMalformedOrNotJsonObject_ShouldFail(string invalidJson)
    {
        // Cenário: AnswersJson malformado ou raiz JSON que não seja Object (array, string, número).
        // Objetivo: Rejeitar com Validation.Checklist.InvalidJson.
        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "en-US",
            invalidJson,
            DateTime.UtcNow);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => (e.CustomState as FunctionalMessageKeyState) != null && ((FunctionalMessageKeyState)e.CustomState).MessageKey == ValidationMessageKeys.ChecklistInvalidJson);
    }

    [Test]
    public async Task ValidateAsync_WhenAnswersJsonExceeds512Kb_ShouldFailWithPayloadTooLarge()
    {
        // Cenário: Payload AnswersJson excedendo 524.288 bytes (512 KB).
        // Objetivo: Proteger banco e API contra payloads abusivos com Validation.Checklist.PayloadTooLarge.
        var largeContent = new string('a', UpsertUserKinkChecklistRequestValidator.MaxAnswersJsonBytes + 32);
        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "pt-BR",
            $"{{\"item\":\"{largeContent}\"}}",
            DateTime.UtcNow);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => (e.CustomState as FunctionalMessageKeyState) != null && ((FunctionalMessageKeyState)e.CustomState).MessageKey == ValidationMessageKeys.ChecklistPayloadTooLarge);
    }

    [TestCase(0)]
    [TestCase(-1)]
    public async Task ValidateAsync_WhenExpectedVersionIsNonPositive_ShouldFail(int expectedVersion)
    {
        // Cenário: ExpectedVersion informado com valor <= 0.
        // Objetivo: Garantir que ExpectedVersion seja >= 1 quando fornecido.
        var request = new UpsertUserKinkChecklistRequestDto(
            "1.0.0",
            "pt-BR",
            "{}",
            DateTime.UtcNow,
            expectedVersion);

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(e => e.PropertyName == nameof(UpsertUserKinkChecklistRequestDto.ExpectedVersion));
    }

    [Test]
    public async Task ValidateAsync_WhenV1HasUnknownKey_ShouldSucceed()
    {
        // Cenário: Corpo v1 (mapa plano) com uma chave inexistente no catálogo.
        // Objetivo: Garantir a política tolerante de v1: aceita e descarta a chave, sem falha de validação.
        var request = CreateRequest("{\"item_does_not_exist\":{\"primaryScale\":\"enjoy\"}}");

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenV2IsValid_ShouldSucceed()
    {
        // Cenário: Corpo v2 com perguntas conhecidas, origin base e reviewStatus válido em pergunta elegível.
        // Objetivo: Garantir aprovação sem falhas.
        var scale = Item(i => i.Type == ChecklistQuestionType.ScaleMatrix);
        var eligible = Item(i => i.ProfileEligible && i.Type == ChecklistQuestionType.MultipleChoice);
        var request = CreateV2Request(new JsonObject
        {
            [scale.QuestionUid] = new JsonObject { ["primaryScale"] = "enjoy", ["origin"] = "base" },
            [eligible.QuestionUid] = new JsonObject
            {
                ["selectedOptionUids"] = new JsonArray(eligible.Options[0].OptionUid),
                ["reviewStatus"] = "prefilled"
            }
        });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenFormatVersionIsUnknown_ShouldFailWithUnsupportedFormatVersion()
    {
        // Cenário: formatVersion = 4.
        // Objetivo: Rejeitar com Validation.Checklist.UnsupportedFormatVersion.
        var request = CreateRequest("{\"formatVersion\":4,\"answers\":{}}");

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistUnsupportedFormatVersion);
    }

    [TestCase("item_does_not_exist")]
    [TestCase("option_11111111-1111-4111-8111-111111111111")]
    [TestCase("question_not-a-guid")]
    [TestCase("question_11111111-1111-4111-8111-111111111111")]
    public async Task ValidateAsync_WhenV2HasUnknownOrMalformedQuestionKey_ShouldDiscardItAndSucceed(string key)
    {
        // Cenário: Corpo v2 com chave desconhecida, UID com prefixo errado, GUID inválido ou GUID inexistente.
        // Objetivo: Descartar a entrada sem rejeitar o documento.
        var request = CreateV2Request(new JsonObject { [key] = new JsonObject { ["primaryScale"] = "enjoy" } });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenV2OptionDoesNotExistInQuestion_ShouldDiscardItAndSucceed()
    {
        // Cenário: Corpo v2 com opção inexistente na pergunta.
        // Objetivo: Descartar a opção sem rejeitar o documento.
        var question = Item(i => i.Type == ChecklistQuestionType.MultipleChoice);
        var request = CreateV2Request(new JsonObject
        {
            [question.QuestionUid] = new JsonObject { ["selectedOption"] = "opt_does_not_exist" }
        });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenOriginIsNotBase_ShouldFailWithUnsupportedOrigin()
    {
        // Cenário: Resposta v2 com origin = custom (reservado para o futuro).
        // Objetivo: Rejeitar com Validation.Checklist.UnsupportedOrigin.
        var scale = Item(i => i.Type == ChecklistQuestionType.ScaleMatrix);
        var request = CreateV2Request(new JsonObject
        {
            [scale.QuestionUid] = new JsonObject { ["primaryScale"] = "enjoy", ["origin"] = "custom" }
        });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistUnsupportedOrigin);
    }

    [Test]
    public async Task ValidateAsync_WhenReviewStatusIsOutsideAllowedSet_ShouldFailWithInvalidReviewStatus()
    {
        // Cenário: reviewStatus = approved em pergunta elegível ao perfil.
        // Objetivo: Rejeitar com Validation.Checklist.InvalidReviewStatus.
        var eligible = Item(i => i.ProfileEligible && i.Type == ChecklistQuestionType.MultipleChoice);
        var request = CreateV2Request(new JsonObject
        {
            [eligible.QuestionUid] = new JsonObject
            {
                ["selectedOptionUid"] = eligible.Options[0].OptionUid,
                ["reviewStatus"] = "approved"
            }
        });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidReviewStatus);
    }

    [Test]
    public async Task ValidateAsync_WhenReviewStatusIsOnNonEligibleQuestion_ShouldFailWithInvalidReviewStatus()
    {
        // Cenário: reviewStatus válido (reviewed) em pergunta que não é ProfileEligible.
        // Objetivo: Rejeitar com Validation.Checklist.InvalidReviewStatus.
        var scale = Item(i => i.Type == ChecklistQuestionType.ScaleMatrix && !i.ProfileEligible);
        var request = CreateV2Request(new JsonObject
        {
            [scale.QuestionUid] = new JsonObject { ["primaryScale"] = "enjoy", ["reviewStatus"] = "reviewed" }
        });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidReviewStatus);
    }

    [TestCase(2, 99)]
    [TestCase(3, 99)]
    [TestCase(3, -1)]
    [TestCase(2, "bogus")]
    public async Task ValidateAsync_WhenScaleIsUnmapped_ShouldFailWithInvalidOption(int formatVersion, object scale)
    {
        // Cenário: Corpo v2 ou v3 com escala primária fora do mapa de enumeradores (número ou texto desconhecido).
        // Objetivo: Rejeitar com a chave existente Validation.Checklist.InvalidOption, sem eco do valor.
        var item = Item(i => i.Type == ChecklistQuestionType.ScaleMatrix);
        var entry = new JsonObject();
        entry["primaryScale"] = scale is int number ? JsonValue.Create(number) : JsonValue.Create((string)scale);
        var request = CreateVersionedRequest(formatVersion, new JsonObject { [item.QuestionUid] = entry });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidOption);
    }

    [TestCase(0)]
    [TestCase(1)]
    public async Task ValidateAsync_WhenV3ReviewStatusIsPrefilledOrReviewed_ShouldSucceed(int reviewStatus)
    {
        // Cenário: Corpo v3 numérico com reviewStatus 0 (Prefilled) ou 1 (Reviewed) em pergunta elegível.
        // Objetivo: Garantir que o valor 0 não seja tratado como ausente e que ambos sejam aceitos.
        var eligible = Item(i => i.ProfileEligible && i.Type == ChecklistQuestionType.MultipleChoice);
        var request = CreateVersionedRequest(3, new JsonObject
        {
            [eligible.QuestionUid] = new JsonObject
            {
                ["selectedOptionUid"] = eligible.Options[0].OptionUid,
                ["origin"] = 0,
                ["reviewStatus"] = reviewStatus
            }
        });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenV3ReviewStatusIsOutsideTheMap_ShouldFailWithInvalidReviewStatus()
    {
        // Cenário: Corpo v3 com reviewStatus 5 (fora do mapa) em pergunta elegível.
        // Objetivo: Rejeitar com Validation.Checklist.InvalidReviewStatus.
        var eligible = Item(i => i.ProfileEligible && i.Type == ChecklistQuestionType.MultipleChoice);
        var request = CreateVersionedRequest(3, new JsonObject
        {
            [eligible.QuestionUid] = new JsonObject
            {
                ["selectedOptionUid"] = eligible.Options[0].OptionUid,
                ["reviewStatus"] = 5
            }
        });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidReviewStatus);
    }

    [TestCase("__other__")]
    [TestCase("other")]
    public async Task ValidateAsync_WhenOtherIsUsedInQuestionWithoutAllowOtherOption_ShouldFailWithOtherNotAllowed(string otherValue)
    {
        // Cenário: "outro" (sentinela ou legado) em pergunta sem AllowOtherOption.
        // Objetivo: Rejeitar com Validation.Checklist.OtherNotAllowed.
        var scale = Item(i => i.Type == ChecklistQuestionType.ScaleMatrix && !i.AllowOtherOption);
        var request = CreateV2Request(new JsonObject
        {
            [scale.QuestionUid] = new JsonObject { ["selectedOption"] = otherValue }
        });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistOtherNotAllowed);
    }

    [Test]
    public async Task ValidateAsync_WhenOtherIsUsedInQuestionThatAllowsIt_ShouldSucceed()
    {
        // Cenário: "outro" em pergunta com AllowOtherOption.
        // Objetivo: Garantir aprovação.
        var multi = Item(i => i.Type == ChecklistQuestionType.MultipleChoice && i.AllowOtherOption);
        var request = CreateV2Request(new JsonObject
        {
            [multi.QuestionUid] = new JsonObject
            {
                ["selectedOptionUids"] = new JsonArray("__other__"),
                ["selectedOptions"] = new JsonArray("__other__"),
                ["otherText"] = "texto"
            }
        });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [TestCase(2, 120, true)]
    [TestCase(2, 121, false)]
    [TestCase(3, 120, true)]
    [TestCase(3, 121, false)]
    public async Task ValidateAsync_WhenOtherTextReachesQuestionMaxLength_ShouldEnforceLimit(
        int formatVersion,
        int length,
        bool expectedValid)
    {
        // Cenário: Texto de "outro" no limite (120) e um acima (121) em pergunta com maxLength 120.
        // Objetivo: Aceitar 120 e recusar 121 com Validation.Checklist.OtherTextTooLong.
        var multi = Item(i => i.Type == ChecklistQuestionType.MultipleChoice && i.AllowOtherOption && i.MaxLength == 120);
        var request = CreateVersionedRequest(formatVersion, new JsonObject
        {
            [multi.QuestionUid] = new JsonObject
            {
                ["selectedOptionUids"] = new JsonArray("__other__"),
                ["selectedOptions"] = new JsonArray("__other__"),
                ["otherText"] = new string('a', length)
            }
        });

        // Act
        var result = await _validator.ValidateAsync(request);

        // Assert
        if (expectedValid)
        {
            result.IsValid.Should().BeTrue();
        }
        else
        {
            AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistOtherTextTooLong);
        }
    }

    [Test]
    public async Task ValidateAsync_WhenOtherTextExceedsLimitOnlyByTrailingSpaces_ShouldFail()
    {
        // Cenário: 118 letras seguidas de 3 espaços (121 caracteres) em pergunta com maxLength 120.
        // Objetivo: Contar sem aparar e recusar com Validation.Checklist.OtherTextTooLong.
        var multi = Item(i => i.Type == ChecklistQuestionType.MultipleChoice && i.AllowOtherOption && i.MaxLength == 120);
        var request = CreateV2Request(new JsonObject
        {
            [multi.QuestionUid] = new JsonObject
            {
                ["selectedOptionUids"] = new JsonArray("__other__"),
                ["selectedOptions"] = new JsonArray("__other__"),
                ["otherText"] = new string('a', 118) + "   "
            }
        });

        // Act
        var result = await _validator.ValidateAsync(request);

        // Assert
        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistOtherTextTooLong);
    }

    [TestCase("en-US", "longer than the question allows")]
    [TestCase("pt-BR", "excede o limite")]
    [TestCase("es-ES", "supera el límite")]
    public async Task ValidateAsync_WhenV1OtherTextIsTooLong_ShouldLocalizeMessage(string culture, string expectedFragment)
    {
        // Cenário: Corpo v1 (mapa plano) com texto de "outro" de 121 caracteres, em cada cultura suportada.
        // Objetivo: Aplicar o limite também ao v1 e devolver a mensagem localizada.
        var originalCulture = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentUICulture = new CultureInfo(culture);
            var question = Item(i => i.Type == ChecklistQuestionType.MultipleChoice && i.AllowOtherOption && i.MaxLength == 120);
            var request = CreateRequest(new JsonObject
            {
                [question.LegacyId] = new JsonObject { ["selectedOption"] = "__other__", ["otherText"] = new string('a', 121) }
            }.ToJsonString());

            // Act
            var result = await _validator.ValidateAsync(request);

            // Assert
            AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistOtherTextTooLong);
            result.Errors[0].ErrorMessage.Should().Contain(expectedFragment);
        }
        finally
        {
            CultureInfo.CurrentUICulture = originalCulture;
        }
    }

    [Test]
    public async Task ValidateAsync_WhenOptionListsHaveDifferentSizes_ShouldFailWithInconsistentOptionLists()
    {
        // Cenário: selectedOptionUids com 1 item e selectedOptions com 2 itens.
        // Objetivo: Rejeitar com Validation.Checklist.InconsistentOptionLists.
        var multi = Item(i => i.Type == ChecklistQuestionType.MultipleChoice);
        var request = CreateV2Request(new JsonObject
        {
            [multi.QuestionUid] = new JsonObject
            {
                ["selectedOptionUids"] = new JsonArray(multi.Options[0].OptionUid),
                ["selectedOptions"] = new JsonArray(multi.Options[0].LegacyId, multi.Options[1].LegacyId)
            }
        });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInconsistentOptionLists);
    }

    [Test]
    public async Task ValidateAsync_WhenAnswersAreRejected_ShouldNotEchoAnswerContentInMessage()
    {
        // Cenário: Corpo v2 rejeitado (opção em pergunta de escala) com um marcador sensível na opção e no texto.
        // Objetivo: Garantir que nenhuma mensagem de erro contenha o conteúdo enviado.
        const string marker = "SENSITIVE_MARKER_123";
        var scale = Item(i => i.Type == ChecklistQuestionType.ScaleMatrix);
        var request = CreateV2Request(new JsonObject
        {
            [scale.QuestionUid] = new JsonObject { ["selectedOption"] = marker, ["customText"] = marker }
        });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().NotContain(e => e.ErrorMessage.Contains(marker, StringComparison.Ordinal));
    }

    [TestCase("pt-BR", "questão")]
    [TestCase("es-ES", "pregunta")]
    [TestCase("en-US", "question")]
    public async Task ValidateAsync_WhenQuestionIsUnknown_ShouldLocalizeMessage(string culture, string expectedFragment)
    {
        // Cenário: Pergunta só da Completa enviada como Mínima, com cultura ativa pt-BR, es-ES e en-US.
        // Objetivo: Garantir mensagem localizada para Validation.Checklist.UnknownQuestion.
        CultureInfo.CurrentUICulture = new CultureInfo(culture);
        var request = CreateV2Request(new JsonObject { ["item_vaginal_sex"] = new JsonObject() });

        var result = await _validator.ValidateAsync(request);

        result.Errors.Should().ContainSingle()
            .Which.ErrorMessage.Should().Contain(expectedFragment);
    }

    [TestCase("item_safeword_system", true)]
    [TestCase("item_safeword_system", false)]
    [TestCase("item_safer_sex_barriers", true)]
    [TestCase("item_safer_sex_barriers", false)]
    public async Task ValidateAsync_WhenQuestionBecameMultipleChoice_ShouldAcceptListAndLegacySingleOption(string legacyId, bool asList)
    {
        // Cenário: pergunta que passou de única a múltipla escolha, com duas opções ou com a opção única de um app antigo.
        // Objetivo: Aceitar os dois formatos.
        // Arrange
        var item = CompleteItem(legacyId);
        var entry = asList
            ? new JsonObject { ["selectedOptionUids"] = new JsonArray(item.Options[0].OptionUid, item.Options[2].OptionUid) }
            : new JsonObject { ["selectedOptionUid"] = item.Options[0].OptionUid };

        // Act
        var result = await _validator.ValidateAsync(CreateCompleteRequest(item, entry));

        // Assert
        item.Type.Should().Be(ChecklistQuestionType.MultipleChoice);
        result.IsValid.Should().BeTrue();
    }

    [TestCase("item_photos_videos", 5)]
    [TestCase("item_visible_marks", 4)]
    [TestCase("item_real_names", 4)]
    [TestCase("item_attraction_older_partners", 3)]
    [TestCase("item_fantasy_creatures", 3)]
    [TestCase("item_fantasy_transformation", 3)]
    [TestCase("item_fantasy_futanari", 3)]
    [TestCase("item_fantasy_vore", 3)]
    public async Task ValidateAsync_WhenConvertedQuestionUsesEachOfItsOptions_ShouldSucceed(string legacyId, int optionCount)
    {
        // Cenário: pergunta da Completa que virou escolha única, respondida com cada uma das opções.
        // Objetivo: Aceitar todas as opções novas.
        var item = CompleteItem(legacyId);

        item.Type.Should().Be(ChecklistQuestionType.SingleChoice);
        item.Options.Should().HaveCount(optionCount);
        foreach (var option in item.Options)
        {
            var result = await _validator.ValidateAsync(
                CreateCompleteRequest(item, new JsonObject { ["selectedOptionUid"] = option.OptionUid }));

            result.IsValid.Should().BeTrue();
        }
    }

    [Test]
    public async Task ValidateAsync_WhenConvertedQuestionUsesOptionOfAnotherQuestion_ShouldFailWithInvalidOption()
    {
        // Cenário: opção de "Marcas visíveis" enviada em "Fotos e vídeos".
        // Objetivo: Rejeitar com Validation.Checklist.InvalidOption.
        var photos = CompleteItem("item_photos_videos");
        var otherOption = CompleteItem("item_visible_marks").Options[0].OptionUid;

        var result = await _validator.ValidateAsync(
            CreateCompleteRequest(photos, new JsonObject { ["selectedOptionUid"] = otherOption }));

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidOption);
    }

    [TestCase(0)]
    [TestCase(1)]
    [TestCase(5)]
    public async Task ValidateAsync_WhenConvertedQuestionStillSendsLegacyScale_ShouldSucceed(int scale)
    {
        // Cenário: app antigo envia a escala numa pergunta que virou escolha única.
        // Objetivo: Não bloquear o salvamento (a escala é ignorada pela completude).
        var item = CompleteItem("item_real_names");

        var result = await _validator.ValidateAsync(
            CreateCompleteRequest(item, new JsonObject { ["primaryScale"] = scale }));

        result.IsValid.Should().BeTrue();
    }

    [TestCase(ChecklistQuestionType.SingleChoice, 0)]
    [TestCase(ChecklistQuestionType.MultipleChoice, 1)]
    [TestCase(ChecklistQuestionType.RestrictedText, 0)]
    public async Task ValidateAsync_WhenNonScaleQuestionHasOptOut_ShouldSucceed(ChecklistQuestionType type, int optOut)
    {
        // Cenário: Recusa em cada tipo sem escala, inclusive o valor 0.
        // Objetivo: Aceitar o PUT (na Completa, que tem todos os tipos).
        // Arrange
        var item = _catalog.GetSchema(ChecklistVersionType.Complete, "3.1")!.Items.First(i => i.Type == type);
        var request = CreateCompleteRequest(item, new JsonObject { ["optOut"] = optOut });

        // Act
        var result = await _validator.ValidateAsync(request);

        // Assert
        result.IsValid.Should().BeTrue();
    }

    [TestCase(ChecklistQuestionType.RestrictedText, 2)]
    [TestCase(ChecklistQuestionType.ScaleMatrix, 0)]
    [TestCase(ChecklistQuestionType.ScaleMatrix, 1)]
    public async Task ValidateAsync_WhenOptOutIsUnknownOrOnScaleQuestion_ShouldFailWithInvalidOption(ChecklistQuestionType type, int optOut)
    {
        // Cenário: Valor fora do mapa ou recusa em pergunta de escala.
        // Objetivo: Rejeitar com InvalidOption.
        // Arrange
        var item = Item(i => i.Type == type);
        var request = CreateVersionedRequest(3, new JsonObject { [item.QuestionUid] = new JsonObject { ["optOut"] = optOut } });

        // Act
        var result = await _validator.ValidateAsync(request);

        // Assert
        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidOption);
    }

    [TestCase(2)]
    [TestCase(5)]
    public async Task ValidateAsync_WhenSimplifiedUsesDisallowedScale_ShouldFailWithInvalidOption(int scale)
    {
        // Cenário: PUT da Simplificada (4) com nível mapeado 2 ou 5, que o catálogo da edição não aceita.
        // Objetivo: Recusar com Validation.Checklist.InvalidOption em v1, v2 e v3.
        var item = SimplifiedScaleItem();

        foreach (var formatVersion in new[] { 1, 2, 3 })
        {
            var result = await _validator.ValidateAsync(
                CreateEditionScaleRequest(ChecklistVersionType.Simplified, formatVersion, item, new JsonObject { ["primaryScale"] = scale }));

            AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidOption);
        }
    }

    [TestCase(2)]
    [TestCase(5)]
    public async Task ValidateAsync_WhenCompleteUsesScaleTwoOrFive_ShouldSucceed(int scale)
    {
        // Cenário: PUT da Completa (1) com os níveis 2 e 5, que o catálogo da edição aceita.
        // Objetivo: Manter o comportamento atual: os seis níveis mapeados passam.
        var item = CompleteScaleItem();
        var request = CreateEditionScaleRequest(
            ChecklistVersionType.Complete,
            3,
            item,
            new JsonObject { ["primaryScale"] = scale });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [TestCase(0)]
    [TestCase(1)]
    [TestCase(3)]
    [TestCase(4)]
    public async Task ValidateAsync_WhenSimplifiedUsesAllowedScale_ShouldSucceed(int scale)
    {
        // Cenário: PUT da Simplificada (4) com nível 0, 1, 3 ou 4, inclusive o 0 do link Pular.
        // Objetivo: Aceitar só os níveis de ValidScales; o 0 nunca é tratado como ausente.
        var item = SimplifiedScaleItem();
        var request = CreateEditionScaleRequest(
            ChecklistVersionType.Simplified,
            3,
            item,
            new JsonObject { ["primaryScale"] = scale });

        var result = await _validator.ValidateAsync(request);

        result.IsValid.Should().BeTrue();
    }

    [Test]
    public async Task ValidateAsync_WhenSimplifiedHasDisallowedScaleOnlyOnSecondary_ShouldFailWithInvalidOption()
    {
        // Cenário: Simplificada com o papel primário em nível permitido (1) e o secundário em nível 2.
        // Objetivo: Recusar o nível inválido mesmo quando só o segundo papel o traz.
        var item = SimplifiedDualRoleScaleItem();
        var request = CreateEditionScaleRequest(
            ChecklistVersionType.Simplified,
            3,
            item,
            new JsonObject { ["primaryScale"] = 1, ["secondaryScale"] = 2 });

        var result = await _validator.ValidateAsync(request);

        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidOption);
    }

    [TestCase("[123]")]
    [TestCase("[\"\"]")]
    public async Task ValidateAsync_WhenOptionListItemHasNoIdentifier_ShouldFailWithInvalidOption(string list)
    {
        // Cenário: Lista de opções com item não textual ou vazio.
        // Objetivo: Recusar; não é opção removida do catálogo.
        // Arrange
        var item = Item(i => i.Type == ChecklistQuestionType.MultipleChoice);
        var request = CreateV2Request(new JsonObject
        {
            [item.QuestionUid] = new JsonObject { ["selectedOptionUids"] = JsonNode.Parse(list) }
        });

        // Act
        var result = await _validator.ValidateAsync(request);

        // Assert
        AssertSingleAnswersFailure(result, ValidationMessageKeys.ChecklistInvalidOption);
    }

    private ChecklistSchemaItemDefinition CompleteItem(string legacyId) =>
        _catalog.GetSchema(ChecklistVersionType.Complete, "3.1")!.Items.Single(i => i.LegacyId == legacyId);

    private ChecklistSchemaItemDefinition SimplifiedScaleItem() =>
        _catalog.GetSchema(ChecklistVersionType.Simplified, "3.1")!.Items.First(i => i.Type == ChecklistQuestionType.ScaleMatrix);

    private ChecklistSchemaItemDefinition CompleteScaleItem() =>
        _catalog.GetSchema(ChecklistVersionType.Complete, "3.1")!.Items.First(i => i.Type == ChecklistQuestionType.ScaleMatrix);

    private ChecklistSchemaItemDefinition SimplifiedDualRoleScaleItem()
    {
        var schema = _catalog.GetSchema(ChecklistVersionType.Simplified, "3.1")!;
        var dualGroupUids = schema.Groups
            .Where(g => g.RolePairId is { } pair && pair != ChecklistRolePairType.General)
            .Select(g => g.GroupUid)
            .ToHashSet(StringComparer.Ordinal);
        return schema.Items.First(i => i.Type == ChecklistQuestionType.ScaleMatrix && dualGroupUids.Contains(i.GroupUid));
    }

    private static UpsertUserKinkChecklistRequestDto CreateEditionScaleRequest(
        ChecklistVersionType versionType,
        int formatVersion,
        ChecklistSchemaItemDefinition item,
        JsonObject entry)
    {
        var answersJson = formatVersion == 1
            ? new JsonObject { [item.LegacyId] = entry }.ToJsonString()
            : new JsonObject
            {
                ["formatVersion"] = formatVersion,
                ["answers"] = new JsonObject { [item.QuestionUid] = entry }
            }.ToJsonString();
        return CreateRequest(answersJson, "3.1") with { VersionType = versionType };
    }

    private static UpsertUserKinkChecklistRequestDto CreateCompleteRequest(ChecklistSchemaItemDefinition item, JsonObject entry)
    {
        var root = new JsonObject { ["formatVersion"] = 3, ["answers"] = new JsonObject { [item.QuestionUid] = entry } };
        return CreateRequest(root.ToJsonString(), "3.1") with { VersionType = ChecklistVersionType.Complete };
    }

    private static void AssertSingleAnswersFailure(FluentValidation.Results.ValidationResult result, string messageKey)
    {
        using (Assert.EnterMultipleScope())
        {
            result.IsValid.Should().BeFalse();
            result.Errors.Should().ContainSingle();
            result.Errors[0].PropertyName.Should().Be(nameof(UpsertUserKinkChecklistRequestDto.AnswersJson));
            (result.Errors[0].CustomState as FunctionalMessageKeyState)?.MessageKey.Should().Be(messageKey);
        }
    }

    private ChecklistSchemaItemDefinition Item(Func<ChecklistSchemaItemDefinition, bool> predicate)
    {
        return _catalog.GetSchema("2.0")!.Items.First(predicate);
    }

    private static UpsertUserKinkChecklistRequestDto CreateRequest(string answersJson, string schemaVersion = "2.0")
    {
        return new UpsertUserKinkChecklistRequestDto(schemaVersion, "pt-BR", answersJson, DateTime.UtcNow);
    }

    private static UpsertUserKinkChecklistRequestDto CreateVersionedRequest(int formatVersion, JsonObject answers)
    {
        var root = new JsonObject { ["formatVersion"] = formatVersion, ["answers"] = answers };
        return CreateRequest(root.ToJsonString());
    }

    private static UpsertUserKinkChecklistRequestDto CreateV2Request(JsonObject answers)
    {
        var root = new JsonObject { ["formatVersion"] = 2, ["answers"] = answers };
        return CreateRequest(root.ToJsonString());
    }

    [TestCase("{\"item_phone_sex_partner\":{\"primaryScale\":\"enjoy\"}}")]
    [TestCase("{\"formatVersion\":3,\"answers\":{\"question_f70ab8e7-a6dc-4d04-b022-800fca250f0d\":{\"primaryScale\":0}}}")]
    public async Task ValidateAsync_WhenAnswersUseTheRetiredQuestion_ShouldPass(string answersJson)
    {
        // Cenário: PUT de um cliente com o id ou UID aposentado, em v1 e v3.
        // Objetivo: Continuar aceito.
        // Arrange
        var request = new UpsertUserKinkChecklistRequestDto(
            "3.1", "pt-BR", answersJson, DateTime.UtcNow, VersionType: ChecklistVersionType.Complete);

        // Act
        var result = await _validator.ValidateAsync(request);

        // Assert
        result.IsValid.Should().BeTrue();
    }
}
