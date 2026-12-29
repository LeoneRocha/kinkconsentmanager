using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using FluentValidation;
using FluentValidation.Results;
using KinkConsentManager.Core.Domain.DTOs.Checklists;
using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models.Checklists;
using KinkConsentManager.Core.Domain.Validators.Extensions;

namespace KinkConsentManager.Core.Domain.Validators.Checklists;

/// <summary>
/// Validador do contrato de criação/atualização do checklist on-line (<see cref="UpsertUserKinkChecklistRequestDto"/>).
/// </summary>
public sealed partial class UpsertUserKinkChecklistRequestValidator : AbstractValidator<UpsertUserKinkChecklistRequestDto>
{
    /// <summary>Limite máximo permitido para o payload UTF-8 de respostas (512 KB).</summary>
    public const int MaxAnswersJsonBytes = 524_288;

    /// <summary>Idiomas suportados pelo checklist.</summary>
    private static readonly HashSet<string> AllowedLanguages = new(StringComparer.Ordinal)
    {
        "pt-BR",
        "en-US",
        "es-ES"
    };

    /// <summary>
    /// Inicializa as regras de validação com resolução dinâmica de mensagens por idioma via <see cref="IValidationMessageService"/>.
    /// </summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    /// <param name="schemaCatalog">Catálogo que define as versões de schema suportadas.</param>
    /// <param name="answerKeyResolver">Resolvedor de chaves de resposta (UID ou ID legado) usado na leitura do documento.</param>
    public UpsertUserKinkChecklistRequestValidator(
        IValidationMessageService messages,
        IChecklistSchemaCatalog schemaCatalog,
        IChecklistAnswerKeyResolver answerKeyResolver)
    {
        ArgumentNullException.ThrowIfNull(messages);
        ArgumentNullException.ThrowIfNull(schemaCatalog);
        ArgumentNullException.ThrowIfNull(answerKeyResolver);

        RuleFor(x => x.SchemaVersion)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "SchemaVersion"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.SchemaVersionRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MaximumLength(20)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "SchemaVersion", 20))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.SchemaVersionMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength)
            .Must(v => !string.IsNullOrWhiteSpace(v) && SchemaVersionRegex().IsMatch(v.Trim()))
                .When(x => !string.IsNullOrWhiteSpace(x.SchemaVersion), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.InvalidFormat, "{PropertyName} has an invalid format.", "SchemaVersion"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.SchemaVersionFormat")
                .WithMessageKey(ValidationMessageKeys.InvalidFormat)
            .Must(v => schemaCatalog.IsSupportedVersion(v.Trim()))
                .When(x => !string.IsNullOrWhiteSpace(x.SchemaVersion) && SchemaVersionRegex().IsMatch(x.SchemaVersion.Trim()), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistUnsupportedSchema, "The informed checklist schema version is not supported."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.SchemaVersionUnsupported")
                .WithMessageKey(ValidationMessageKeys.ChecklistUnsupportedSchema);

        // Só versões com catálogo registrado são aceitas (valor fora do enum, UserCustom, TemplateCustom e Complete sem catálogo caem aqui).
        RuleFor(x => x.VersionType)
            .Must(v => schemaCatalog.HasCatalog(v!.Value))
                .When(x => x.VersionType.HasValue)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistVersionTypeInvalid, "Invalid checklist version."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.VersionTypeInvalid")
                .WithMessageKey(ValidationMessageKeys.ChecklistVersionTypeInvalid);

        RuleFor(x => x.Language)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "Language"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.LanguageRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(IsSupportedLanguage)
                .When(x => !string.IsNullOrWhiteSpace(x.Language), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistInvalidLanguage, "Supported languages are en-US, pt-BR, and es-ES."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.LanguageUnsupported")
                .WithMessageKey(ValidationMessageKeys.ChecklistInvalidLanguage);

        RuleFor(x => x.AnswersJson)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "AnswersJson"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.AnswersJsonRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .Must(HaveAllowedByteSize)
                .When(x => !string.IsNullOrWhiteSpace(x.AnswersJson), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistPayloadTooLarge, "Checklist payload exceeds the maximum allowed size."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.AnswersJsonTooLarge")
                .WithMessageKey(ValidationMessageKeys.ChecklistPayloadTooLarge)
            .Must(BeValidJsonObject)
                .When(x => !string.IsNullOrWhiteSpace(x.AnswersJson) && HaveAllowedByteSize(x.AnswersJson), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.ChecklistInvalidJson, "AnswersJson must be a valid JSON object."))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.AnswersJsonInvalid")
                .WithMessageKey(ValidationMessageKeys.ChecklistInvalidJson);

        RuleFor(x => x).Custom((request, context) =>
        {
            if (!ShouldValidateAnswersContent(request, schemaCatalog))
            {
                return;
            }

            foreach (var messageKey in CollectAnswersViolations(request, schemaCatalog, answerKeyResolver))
            {
                context.AddFailure(CreateAnswersFailure(messages, messageKey));
            }
        });

        RuleFor(x => x.ExpectedVersion)
            .GreaterThanOrEqualTo(1)
                .When(x => x.ExpectedVersion.HasValue)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.InvalidFormat, "{PropertyName} has an invalid format.", "ExpectedVersion"))
                .WithErrorCode("KinkConsentManager.Domain.UpsertUserKinkChecklistValidator.ExpectedVersionInvalid")
                .WithMessageKey(ValidationMessageKeys.InvalidFormat);
    }

    /// <summary>Indica se o conteúdo estrutural das respostas pode ser validado, isto é, se versão, tamanho e JSON objeto já são válidos.</summary>
    private static bool ShouldValidateAnswersContent(UpsertUserKinkChecklistRequestDto request, IChecklistSchemaCatalog schemaCatalog)
    {
        // Versão, tamanho e JSON objeto já são cobertos por regras próprias; aqui só o conteúdo estrutural.
        return !string.IsNullOrWhiteSpace(request.SchemaVersion)
            && SchemaVersionRegex().IsMatch(request.SchemaVersion.Trim())
            && schemaCatalog.IsSupportedVersion(request.SchemaVersion.Trim())
            && HaveAllowedByteSize(request.AnswersJson)
            && BeValidJsonObject(request.AnswersJson);
    }

    /// <summary>Lê o documento e devolve as chaves de mensagem violadas, sem repetição; nunca carrega conteúdo da resposta.</summary>
    private static List<string> CollectAnswersViolations(
        UpsertUserKinkChecklistRequestDto request,
        IChecklistSchemaCatalog schemaCatalog,
        IChecklistAnswerKeyResolver answerKeyResolver)
    {
        var schemaVersion = request.SchemaVersion.Trim();
        var violations = new List<string>();

        // PUT sem versionType é o app antigo: as respostas enviadas são lidas pelo catálogo da Mínima (a mescla RC-61 guarda o resto).
        var versionType = request.VersionType is { } requested && schemaCatalog.HasCatalog(requested)
            ? requested
            : ChecklistVersionType.Minimal;

        ChecklistAnswersDocument document;
        try
        {
            document = ChecklistAnswersDocument.Parse(request.AnswersJson, schemaVersion, schemaCatalog, answerKeyResolver, versionType);
        }
        catch (ChecklistAnswersFormatException ex)
        {
            var key = MapFormatError(ex.Error);
            if (key is not null)
            {
                violations.Add(key);
            }

            return violations;
        }

        var schema = schemaCatalog.GetSchema(versionType, schemaVersion);
        if (schema is null)
        {
            return violations;
        }

        var itemsByUid = schema.Items.ToDictionary(i => i.QuestionUid, StringComparer.Ordinal);
        foreach (var entry in document.Answers.Values)
        {
            if (itemsByUid.TryGetValue(entry.QuestionUid, out var item))
            {
                AddEntryViolations(entry, item, document.SourceFormat.IsKeyed(), schema.ValidScales, violations);
            }
        }

        if (document.SourceFormat.IsKeyed()
            && HasInconsistentOptionLists(request.AnswersJson, document, answerKeyResolver.ForVersion(versionType)))
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistInconsistentOptionLists);
        }

        return violations;
    }

    /// <summary>Converte a falha de formato do documento na chave de mensagem; retorna <c>null</c> quando outra regra já a reporta.</summary>
    private static string? MapFormatError(ChecklistAnswersFormatErrorType error)
    {
        return error switch
        {
            ChecklistAnswersFormatErrorType.UnknownFormatVersion => ValidationMessageKeys.ChecklistUnsupportedFormatVersion,
            ChecklistAnswersFormatErrorType.UnknownQuestionKey => ValidationMessageKeys.ChecklistUnknownQuestion,
            ChecklistAnswersFormatErrorType.UnknownOption => ValidationMessageKeys.ChecklistInvalidOption,
            ChecklistAnswersFormatErrorType.InvalidStructure => ValidationMessageKeys.ChecklistInvalidJson,
            // InvalidJson e UnsupportedSchemaVersion já são reportados pelas regras de JSON e de versão.
            _ => null
        };
    }

    /// <summary>
    /// Acumula as violações de escala não mapeada, escala fora do catálogo da edição, recusa inválida, origem, status de revisão,
    /// uso indevido de "outro" e texto de "outro" acima do <c>maxLength</c> da pergunta em uma resposta.
    /// Escala fora do mapa é rejeitada só nos formatos chaveados (v2/v3), com a chave <c>InvalidOption</c>; o v1 segue tolerante.
    /// Escala mapeada fora de <paramref name="validScales"/> é rejeitada em qualquer formato, em cada papel.
    /// </summary>
    private static void AddEntryViolations(
        ChecklistAnswerEntry entry,
        ChecklistSchemaItemDefinition item,
        bool isKeyedFormat,
        IReadOnlySet<ChecklistScaleLevelType> validScales,
        List<string> violations)
    {
        AddScaleAndOptOutViolations(entry, item, isKeyedFormat, validScales, violations);
        AddOriginAndReviewViolations(entry, item, violations);
        AddOtherOptionViolations(entry, item, violations);
    }

    /// <summary>
    /// Acumula as violações de escala não mapeada (só nos formatos chaveados), de escala mapeada fora do catálogo da edição
    /// (qualquer formato, cada papel) e de recusa inválida. O nível 0 é valor válido e nunca é tratado como ausente.
    /// </summary>
    private static void AddScaleAndOptOutViolations(
        ChecklistAnswerEntry entry,
        ChecklistSchemaItemDefinition item,
        bool isKeyedFormat,
        IReadOnlySet<ChecklistScaleLevelType> validScales,
        List<string> violations)
    {
        if (isKeyedFormat && (entry.RawPrimaryScale is not null || entry.RawSecondaryScale is not null))
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistInvalidOption);
        }

        if (IsMappedScaleOutsideCatalog(entry.PrimaryScale, validScales)
            || IsMappedScaleOutsideCatalog(entry.SecondaryScale, validScales))
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistInvalidOption);
        }

        // A recusa só existe em pergunta sem escala; a escala já tem o próprio "Não se aplica".
        if (entry.RawOptOut is not null || (entry.OptOut.HasValue && item.Type == ChecklistQuestionType.ScaleMatrix))
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistInvalidOption);
        }
    }

    /// <summary>Indica se a escala mapeada existe e não pertence ao conjunto válido do catálogo da edição.</summary>
    private static bool IsMappedScaleOutsideCatalog(
        ChecklistScaleLevelType? scale,
        IReadOnlySet<ChecklistScaleLevelType> validScales)
    {
        return scale.HasValue && !validScales.Contains(scale.Value);
    }

    /// <summary>Acumula as violações de origem e de status de revisão.</summary>
    private static void AddOriginAndReviewViolations(
        ChecklistAnswerEntry entry,
        ChecklistSchemaItemDefinition item,
        List<string> violations)
    {
        if (entry.Origin != ChecklistItemOriginType.Base || entry.RawOrigin is not null)
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistUnsupportedOrigin);
        }

        if ((entry.ReviewStatus.HasValue || entry.RawReviewStatus is not null)
            && (!item.ProfileEligible || entry.RawReviewStatus is not null))
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistInvalidReviewStatus);
        }
    }

    /// <summary>Acumula as violações de uso indevido de "outro" e de texto de "outro" acima do <c>maxLength</c>.</summary>
    private static void AddOtherOptionViolations(
        ChecklistAnswerEntry entry,
        ChecklistSchemaItemDefinition item,
        List<string> violations)
    {
        var usesOther = ChecklistAnswersDocument.IsOtherSentinel(entry.SelectedOption)
            || ChecklistAnswersDocument.ContainsOtherSentinel(entry.SelectedOptions);
        if (usesOther && !item.AllowOtherOption)
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistOtherNotAllowed);
        }

        // Conta unidades UTF-16 sem aparar, como o atributo maxlength do HTML.
        if (entry.OtherText is { } otherText && item.MaxLength is { } maxLength && otherText.Length > maxLength)
        {
            AddOnce(violations, ValidationMessageKeys.ChecklistOtherTextTooLong);
        }
    }

    /// <summary>Em v2, <c>selectedOptionUids</c> e <c>selectedOptions</c> paralelas precisam ter o mesmo tamanho quando ambas existem.</summary>
    private static bool HasInconsistentOptionLists(
        string? json,
        ChecklistAnswersDocument document,
        IChecklistAnswerKeyResolver resolver)
    {
        using var parsed = JsonDocument.Parse(json!);
        if (!parsed.RootElement.TryGetProperty("answers", out var answers) || answers.ValueKind != JsonValueKind.Object)
        {
            return false;
        }

        // Entradas descartadas pela leitura (pergunta ou opções que não existem mais) não são conferidas.
        var values = answers.EnumerateObject()
            .Where(property => IsKept(property, document, resolver))
            .Select(property => property.Value);
        foreach (var value in values)
        {
            if (value.ValueKind == JsonValueKind.Object
                && value.TryGetProperty("selectedOptionUids", out var uids)
                && value.TryGetProperty("selectedOptions", out var legacy)
                && uids.ValueKind == JsonValueKind.Array
                && legacy.ValueKind == JsonValueKind.Array
                && uids.GetArrayLength() != legacy.GetArrayLength())
            {
                return true;
            }
        }

        return false;
    }

    /// <summary>Indica se a entrada bruta corresponde a uma resposta mantida no documento lido.</summary>
    private static bool IsKept(JsonProperty property, ChecklistAnswersDocument document, IChecklistAnswerKeyResolver resolver)
    {
        var id = property.Value.ValueKind == JsonValueKind.Object
            && property.Value.TryGetProperty("questionUid", out var uid)
            && uid.ValueKind == JsonValueKind.String
            && !string.IsNullOrWhiteSpace(uid.GetString())
                ? uid.GetString()
                : property.Name;
        return resolver.TryResolveQuestion(document.SchemaVersion, id, out var question)
            && document.Answers.ContainsKey(question.QuestionUid);
    }

    /// <summary>Adiciona a chave de mensagem à lista somente se ainda não estiver presente.</summary>
    private static void AddOnce(List<string> violations, string messageKey)
    {
        if (!violations.Contains(messageKey))
        {
            violations.Add(messageKey);
        }
    }

    /// <summary>Cria a falha de <c>AnswersJson</c> com mensagem localizada, código de erro e chave funcional; não inclui conteúdo das respostas.</summary>
    private static ValidationFailure CreateAnswersFailure(IValidationMessageService messages, string messageKey)
    {
        var fallback = messageKey switch
        {
            ValidationMessageKeys.ChecklistUnsupportedFormatVersion => "The checklist answers format version is not supported.",
            ValidationMessageKeys.ChecklistUnknownQuestion => "AnswersJson references a question that does not exist in the checklist.",
            ValidationMessageKeys.ChecklistInvalidOption => "AnswersJson references an option that is not valid for the question.",
            ValidationMessageKeys.ChecklistUnsupportedOrigin => "AnswersJson contains an unsupported answer origin.",
            ValidationMessageKeys.ChecklistInvalidReviewStatus => "AnswersJson contains an invalid review status.",
            ValidationMessageKeys.ChecklistOtherNotAllowed => "AnswersJson uses the \"other\" option in a question that does not allow it.",
            ValidationMessageKeys.ChecklistInconsistentOptionLists => "AnswersJson has option lists with inconsistent sizes.",
            ValidationMessageKeys.ChecklistOtherTextTooLong => "AnswersJson has an \"other\" text longer than the question allows.",
            _ => "AnswersJson must be a valid JSON object."
        };

        return new ValidationFailure(nameof(UpsertUserKinkChecklistRequestDto.AnswersJson), messages.GetMessage(messageKey, fallback))
        {
            ErrorCode = "KinkConsentManager.Domain.UpsertUserKinkChecklistValidator." + messageKey["Validation.Checklist.".Length..],
            CustomState = new FunctionalMessageKeyState(messageKey)
        };
    }

    /// <summary>Indica se o idioma informado é um dos suportados.</summary>
    private static bool IsSupportedLanguage(string? language) =>
        !string.IsNullOrWhiteSpace(language) && AllowedLanguages.Contains(language.Trim());

    /// <summary>Indica se o JSON existe e não excede <see cref="MaxAnswersJsonBytes"/> em UTF-8.</summary>
    private static bool HaveAllowedByteSize(string? json) =>
        json is not null && Encoding.UTF8.GetByteCount(json) <= MaxAnswersJsonBytes;

    /// <summary>Indica se o texto é um JSON cuja raiz é um objeto.</summary>
    private static bool BeValidJsonObject(string? json)
    {
        if (string.IsNullOrWhiteSpace(json))
        {
            return false;
        }

        try
        {
            using var document = JsonDocument.Parse(json);
            return document.RootElement.ValueKind == JsonValueKind.Object;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    /// <summary>Expressão que valida o formato <c>major.minor</c> ou <c>major.minor.patch</c> da versão do schema.</summary>
    // Aceita "major.minor" (formato atual, ex.: "2.0") e "major.minor.patch" (legado, ex.: "1.0.0").
    [GeneratedRegex(@"^\d+\.\d+(\.\d+)?$", RegexOptions.CultureInvariant)]
    private static partial Regex SchemaVersionRegex();
}
