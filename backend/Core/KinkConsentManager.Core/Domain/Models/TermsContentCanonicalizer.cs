using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>
/// Forma canônica e hash do texto dos Termos: JSON compacto, chaves de objeto em ordem ordinal, textos em Unicode NFC
/// e UTF-8 sem BOM. Espaços e quebras de linha entre tokens (CRLF/LF do arquivo) não entram no resultado.
/// É a única função que produz o SHA-256 gravado; qualquer mudança nela invalida os hashes já guardados.
/// </summary>
public static class TermsContentCanonicalizer
{
    private static readonly JsonWriterOptions WriterOptions = new()
    {
        Indented = false,
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping
    };

    private static readonly JsonDocumentOptions ReaderOptions = new()
    {
        AllowTrailingCommas = false,
        CommentHandling = JsonCommentHandling.Disallow
    };

    /// <summary>Converte um JSON de Termos para o texto canônico.</summary>
    /// <param name="json">JSON de origem (com ou sem BOM, CRLF ou LF).</param>
    /// <exception cref="JsonException">JSON inválido ou objeto com chave duplicada.</exception>
    public static string Canonicalize(string json)
    {
        ArgumentNullException.ThrowIfNull(json);

        using var document = JsonDocument.Parse(json.TrimStart('\uFEFF'), ReaderOptions);
        using var stream = new MemoryStream();
        using (var writer = new Utf8JsonWriter(stream, WriterOptions))
        {
            WriteElement(writer, document.RootElement);
        }

        return Encoding.UTF8.GetString(stream.ToArray());
    }

    /// <summary>Calcula o SHA-256 (hex minúsculo) do texto canônico de <paramref name="json"/>.</summary>
    /// <param name="json">JSON de origem.</param>
    public static string ComputeSha256Hex(string json) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(Canonicalize(json))));

    /// <summary>SHA-256 (hex minúsculo) do texto em UTF-8, sem canonicalização (documentos Markdown dos Termos e da Política).</summary>
    /// <param name="text">Texto descomprimido, com LF.</param>
    public static string ComputeTextSha256Hex(string text) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(text)));

    private static void WriteElement(Utf8JsonWriter writer, JsonElement element)
    {
        switch (element.ValueKind)
        {
            case JsonValueKind.Object:
                writer.WriteStartObject();
                var seen = new HashSet<string>(StringComparer.Ordinal);
                var properties = element.EnumerateObject()
                    .Select(p => (Name: Normalize(p.Name), p.Value))
                    .OrderBy(p => p.Name, StringComparer.Ordinal)
                    .ToList();
                foreach (var (name, value) in properties)
                {
                    if (!seen.Add(name))
                    {
                        throw new JsonException("Duplicate property name in terms content.");
                    }

                    writer.WritePropertyName(name);
                    WriteElement(writer, value);
                }

                writer.WriteEndObject();
                break;
            case JsonValueKind.Array:
                writer.WriteStartArray();
                foreach (var item in element.EnumerateArray())
                {
                    WriteElement(writer, item);
                }

                writer.WriteEndArray();
                break;
            case JsonValueKind.String:
                writer.WriteStringValue(Normalize(element.GetString()!));
                break;
            case JsonValueKind.Number:
                writer.WriteRawValue(element.GetRawText());
                break;
            case JsonValueKind.True:
                writer.WriteBooleanValue(true);
                break;
            case JsonValueKind.False:
                writer.WriteBooleanValue(false);
                break;
            default:
                writer.WriteNullValue();
                break;
        }
    }

    private static string Normalize(string value) => value.Normalize(NormalizationForm.FormC);
}
