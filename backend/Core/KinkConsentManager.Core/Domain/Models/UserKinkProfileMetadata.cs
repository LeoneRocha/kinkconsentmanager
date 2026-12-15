using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.Catalogs;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>Payload tipado persistido na coluna Metadata (jsonb) de UserKinkProfile.</summary>
public sealed class UserKinkProfileMetadata
{
    /// <summary>Role IDs (≥ 1 no save válido; persistidos como códigos numéricos compactos).</summary>
    [JsonConverter(typeof(ProfileRolesCompactJsonConverter))]
    public List<string> Roles { get; set; } = new();

    /// <summary>Tolerância à dor.</summary>
    public ProfilePainToleranceType PainTolerance { get; set; }

    /// <summary>Experiência teórica.</summary>
    public ProfileExperienceLevelType TheoreticalExperience { get; set; }

    /// <summary>Anos quando TheoreticalExperience = Custom.</summary>
    public int? TheoreticalExperienceYears { get; set; }

    /// <summary>Experiência prática.</summary>
    public ProfileExperienceLevelType PracticalExperience { get; set; }

    /// <summary>Anos quando PracticalExperience = Custom.</summary>
    public int? PracticalExperienceYears { get; set; }

    /// <summary>Tipos de relacionamento.</summary>
    public List<ProfileRelationshipType> RelationshipTypes { get; set; } = new();

    /// <summary>Interesses em locais.</summary>
    public List<ProfileLocation> Locations { get; set; } = new();

    /// <summary>Subcategorias / interesses.</summary>
    public List<ProfileInterestCategory> InterestCategories { get; set; } = new();

    /// <summary>Preferência padrão do usuário para incluir seus interesses ao compartilhar ou exportar checklists.</summary>
    public bool IncludeProfileInShareByDefault { get; set; }

    /// <summary>
    /// Respostas padrão do checklist (somente perguntas <c>profileEligible</c>); chave = <c>questionUid</c>.
    /// Dado sensível: vive só na parte protegida do perfil e nunca entra em snapshot público, exportação ou log.
    /// </summary>
    public Dictionary<string, ProfileChecklistDefault> ChecklistDefaults { get; set; } = new(StringComparer.Ordinal);
}

/// <summary>
/// Resposta padrão de uma pergunta elegível do checklist, no formato v2 sem <c>origin</c>/<c>reviewStatus</c>
/// (esses campos são atribuídos no pré-preenchimento).
/// </summary>
public sealed class ProfileChecklistDefault
{
    /// <summary>UID da pergunta (<c>question_&lt;guid&gt;</c>); quando informado, precisa coincidir com a chave.</summary>
    public string? QuestionUid { get; set; }

    /// <summary>ID legado da pergunta (opcional; se informado, precisa coincidir com o catálogo).</summary>
    public string? LegacyId { get; set; }

    /// <summary>Opção escolhida (<c>option_&lt;guid&gt;</c> ou <c>__other__</c>) em perguntas de escolha única.</summary>
    public string? SelectedOptionUid { get; set; }

    /// <summary>Opções escolhidas (<c>option_&lt;guid&gt;</c> ou <c>__other__</c>) em perguntas de múltipla escolha.</summary>
    public List<string>? SelectedOptionUids { get; set; }

    /// <summary>Texto de "Outro", exigido quando <c>__other__</c> está selecionada.</summary>
    public string? OtherText { get; set; }

    /// <summary>Texto livre de perguntas <c>restricted_text</c>.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Item de relacionamento. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileRelationshipType
{
    /// <summary>Discriminador do tipo.</summary>
    public ProfileRelationshipTypeKindType Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse em local. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileLocation
{
    /// <summary>Discriminador do local.</summary>
    public ProfileLocationKindType Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse/categoria. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileInterestCategory
{
    /// <summary>Discriminador da categoria.</summary>
    public ProfileInterestCategoryKindType Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>
/// Options JSON compartilhadas para persistência compacta em JSONB (Metadata / ProfileSnapshot):
/// grava enums e papéis (<c>Roles</c>) como números inteiros para reduzir tamanho no banco,
/// mantendo leitura compatível com registros legados gravados com strings
/// (<c>[JsonStringEnumMemberName]</c> e role IDs em string) e preservando campos de texto livre
/// (<c>CustomText</c>, <c>DisplayName</c>) como string.
/// </summary>
public static class ProfileMetadataJsonOptions
{
    /// <summary>Instância compartilhada (camelCase + escrita numérica de enums com leitura retrocompatível).</summary>
    public static JsonSerializerOptions Default { get; } = Create();

    /// <summary>Cria as opções JSON compartilhadas (camelCase, sem nulos e enums numéricos).</summary>
    private static JsonSerializerOptions Create()
    {
        var options = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
            WriteIndented = false
        };
        options.Converters.Add(new NumericWriteCompatibleEnumConverterFactory());
        return options;
    }

    /// <summary>Fábrica de conversor que grava enums como número e lê número ou string.</summary>
    private sealed class NumericWriteCompatibleEnumConverterFactory : JsonConverterFactory
    {
        private readonly JsonStringEnumConverter _stringFallbackFactory = new();

        /// <summary>Indica que o conversor atende qualquer tipo enum.</summary>
        public override bool CanConvert(Type typeToConvert) => typeToConvert.IsEnum;

        /// <summary>Cria o conversor numérico específico para o enum, com fallback de leitura por string.</summary>
        public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options)
        {
            var fallback = _stringFallbackFactory.CreateConverter(typeToConvert, options)
                ?? throw new InvalidOperationException(
                    $"Unable to create enum fallback converter for {typeToConvert.Name}.");
            var converterType = typeof(NumericWriteCompatibleEnumConverter<>).MakeGenericType(typeToConvert);
            return (JsonConverter)Activator.CreateInstance(converterType, fallback)!;
        }
    }

    /// <summary>Conversor que grava o enum como inteiro e lê tanto números quanto nomes legados em string.</summary>
    private sealed class NumericWriteCompatibleEnumConverter<TEnum>(JsonConverter<TEnum> stringFallback)
        : JsonConverter<TEnum>
        where TEnum : struct, Enum
    {
        /// <summary>Lê o enum a partir de número ou, na ausência dele, pelo conversor de string.</summary>
        public override TEnum Read(
            ref Utf8JsonReader reader,
            Type typeToConvert,
            JsonSerializerOptions options)
        {
            if (reader.TokenType == JsonTokenType.Number)
            {
                return (TEnum)Enum.ToObject(typeof(TEnum), reader.GetInt64());
            }

            return stringFallback.Read(ref reader, typeToConvert, options);
        }

        /// <summary>Grava o valor do enum como inteiro.</summary>
        public override void Write(
            Utf8JsonWriter writer,
            TEnum value,
            JsonSerializerOptions options)
            => writer.WriteNumberValue(Convert.ToInt64(value));
    }
}

/// <summary>
/// Serializa <c>Roles</c> como códigos numéricos (<see cref="ProfileParticipantRoleType"/>) para economizar
/// espaço no JSONB, mantendo desserialização compatível com role IDs legados em string.
/// </summary>
public sealed class ProfileRolesCompactJsonConverter : JsonConverter<List<string>>
{
    /// <inheritdoc />
    public override List<string> Read(
        ref Utf8JsonReader reader,
        Type typeToConvert,
        JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null)
        {
            return new List<string>();
        }

        if (reader.TokenType != JsonTokenType.StartArray)
        {
            throw new JsonException($"Expected StartArray for roles, got {reader.TokenType}.");
        }

        var roles = new List<string>();
        while (reader.Read())
        {
            if (reader.TokenType == JsonTokenType.EndArray)
            {
                return roles;
            }

            if (reader.TokenType == JsonTokenType.Number)
            {
                var code = reader.GetInt16();
                if (UserProfileCatalogs.TryGetRoleId(code, out var roleId))
                {
                    roles.Add(roleId);
                }
            }
            else if (reader.TokenType == JsonTokenType.String)
            {
                var roleId = reader.GetString();
                if (!string.IsNullOrWhiteSpace(roleId))
                {
                    roles.Add(roleId.Trim());
                }
            }
            else if (reader.TokenType != JsonTokenType.Null)
            {
                throw new JsonException($"Unexpected token {reader.TokenType} in roles array.");
            }
        }

        throw new JsonException("Unexpected end of JSON while reading roles array.");
    }

    /// <inheritdoc />
    public override void Write(
        Utf8JsonWriter writer,
        List<string> value,
        JsonSerializerOptions options)
    {
        writer.WriteStartArray();
        if (value is not null)
        {
            foreach (var roleId in value)
            {
                if (UserProfileCatalogs.TryGetRoleCode(roleId, out var code))
                {
                    writer.WriteNumberValue(code);
                }
                else if (!string.IsNullOrWhiteSpace(roleId))
                {
                    writer.WriteStringValue(roleId.Trim());
                }
            }
        }

        writer.WriteEndArray();
    }
}
