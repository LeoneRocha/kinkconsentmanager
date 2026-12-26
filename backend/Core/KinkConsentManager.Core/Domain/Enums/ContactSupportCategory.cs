using System.Text.Json;
using System.Text.Json.Serialization;

namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>
/// Conversor JSON estrito para <see cref="ContactSupportCategory"/>:
/// aceita apenas nomes snake_case declarados em <see cref="JsonStringEnumMemberNameAttribute"/>
/// e rejeita valores numéricos (ex.: <c>0</c>) ou desconhecidos.
/// </summary>
public sealed class ContactSupportCategoryJsonConverter()
    : JsonStringEnumConverter<ContactSupportCategory>(namingPolicy: null, allowIntegerValues: false);

/// <summary>
/// Conversor JSON estrito para <see cref="Nullable{ContactSupportCategory}"/> usado na propriedade do DTO,
/// garantindo precedência sobre o <see cref="JsonStringEnumConverter"/> global.
/// </summary>
public sealed class NullableContactSupportCategoryJsonConverter : JsonConverter<ContactSupportCategory?>
{
    private static readonly JsonConverter<ContactSupportCategory> InnerConverter =
        (JsonConverter<ContactSupportCategory>)new ContactSupportCategoryJsonConverter()
            .CreateConverter(typeof(ContactSupportCategory), new JsonSerializerOptions());

    /// <inheritdoc />
    public override ContactSupportCategory? Read(
        ref Utf8JsonReader reader,
        Type typeToConvert,
        JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.Null)
        {
            return null;
        }

        if (reader.TokenType != JsonTokenType.String)
        {
            throw new JsonException("Contact category must be a valid snake_case string.");
        }

        return InnerConverter.Read(ref reader, typeof(ContactSupportCategory), options);
    }

    /// <inheritdoc />
    public override void Write(
        Utf8JsonWriter writer,
        ContactSupportCategory? value,
        JsonSerializerOptions options)
    {
        if (!value.HasValue)
        {
            writer.WriteNullValue();
            return;
        }

        InnerConverter.Write(writer, value.Value, options);
    }
}

/// <summary>Categoria de suporte selecionada no formulário de contato (wire JSON snake_case).</summary>
[JsonConverter(typeof(ContactSupportCategoryJsonConverter))]
public enum ContactSupportCategory
{
    /// <summary>Wire JSON: <c>suggestion</c>.</summary>
    [JsonStringEnumMemberName("suggestion")]
    Suggestion = 0,

    /// <summary>Wire JSON: <c>complaint</c>.</summary>
    [JsonStringEnumMemberName("complaint")]
    Complaint = 1,

    /// <summary>Wire JSON: <c>help</c>.</summary>
    [JsonStringEnumMemberName("help")]
    Help = 2,

    /// <summary>Wire JSON: <c>usage_question</c>.</summary>
    [JsonStringEnumMemberName("usage_question")]
    UsageQuestion = 3,

    /// <summary>Wire JSON: <c>technical_bug</c>.</summary>
    [JsonStringEnumMemberName("technical_bug")]
    TechnicalBug = 4,

    /// <summary>Wire JSON: <c>account_access</c>.</summary>
    [JsonStringEnumMemberName("account_access")]
    AccountAccess = 5,

    /// <summary>Wire JSON: <c>privacy_lgpd</c>.</summary>
    [JsonStringEnumMemberName("privacy_lgpd")]
    PrivacyLgpd = 6,

    /// <summary>Wire JSON: <c>security_abuse</c>.</summary>
    [JsonStringEnumMemberName("security_abuse")]
    SecurityAbuse = 7,

    /// <summary>Wire JSON: <c>partnership_press</c>.</summary>
    [JsonStringEnumMemberName("partnership_press")]
    PartnershipPress = 8,

    /// <summary>Wire JSON: <c>other</c>.</summary>
    [JsonStringEnumMemberName("other")]
    Other = 9
}
