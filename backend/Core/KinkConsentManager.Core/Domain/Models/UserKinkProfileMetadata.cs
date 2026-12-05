using System.Text.Json;
using System.Text.Json.Serialization;
using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>Payload tipado persistido na coluna Metadata (jsonb) de UserKinkProfile.</summary>
public sealed class UserKinkProfileMetadata
{
    /// <summary>Role IDs (≥ 1 no save válido).</summary>
    public List<string> Roles { get; set; } = new();

    /// <summary>Tolerância à dor.</summary>
    public ProfilePainTolerance PainTolerance { get; set; }

    /// <summary>Experiência teórica.</summary>
    public ProfileExperienceLevel TheoreticalExperience { get; set; }

    /// <summary>Anos quando TheoreticalExperience = Custom.</summary>
    public int? TheoreticalExperienceYears { get; set; }

    /// <summary>Experiência prática.</summary>
    public ProfileExperienceLevel PracticalExperience { get; set; }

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
}

/// <summary>Item de relacionamento. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileRelationshipType
{
    /// <summary>Discriminador do tipo.</summary>
    public ProfileRelationshipTypeKind Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse em local. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileLocation
{
    /// <summary>Discriminador do local.</summary>
    public ProfileLocationKind Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>Item de interesse/categoria. CustomText só quando Kind = Custom.</summary>
public sealed class ProfileInterestCategory
{
    /// <summary>Discriminador da categoria.</summary>
    public ProfileInterestCategoryKind Kind { get; set; }

    /// <summary>Texto livre quando Kind = Custom.</summary>
    public string? CustomText { get; set; }
}

/// <summary>
/// Options JSON compartilhadas para persistência compacta em JSONB (Metadata / ProfileSnapshot):
/// grava enums como números inteiros para reduzir tamanho no banco, mantendo leitura compatível
/// com registros legados gravados com strings (<c>[JsonStringEnumMemberName]</c>) e preservando
/// campos de texto livre (<c>CustomText</c>, <c>DisplayName</c>, <c>Roles</c>) como string.
/// </summary>
public static class ProfileMetadataJsonOptions
{
    /// <summary>Instância compartilhada (camelCase + escrita numérica de enums com leitura retrocompatível).</summary>
    public static JsonSerializerOptions Default { get; } = Create();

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

    private sealed class NumericWriteCompatibleEnumConverterFactory : JsonConverterFactory
    {
        private readonly JsonStringEnumConverter _stringFallbackFactory = new();

        public override bool CanConvert(Type typeToConvert) => typeToConvert.IsEnum;

        public override JsonConverter CreateConverter(Type typeToConvert, JsonSerializerOptions options)
        {
            var fallback = _stringFallbackFactory.CreateConverter(typeToConvert, options)
                ?? throw new InvalidOperationException(
                    $"Unable to create enum fallback converter for {typeToConvert.Name}.");
            var converterType = typeof(NumericWriteCompatibleEnumConverter<>).MakeGenericType(typeToConvert);
            return (JsonConverter)Activator.CreateInstance(converterType, fallback)!;
        }
    }

    private sealed class NumericWriteCompatibleEnumConverter<TEnum>(JsonConverter<TEnum> stringFallback)
        : JsonConverter<TEnum>
        where TEnum : struct, Enum
    {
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

        public override void Write(
            Utf8JsonWriter writer,
            TEnum value,
            JsonSerializerOptions options)
            => writer.WriteNumberValue(Convert.ToInt64(value));
    }
}
