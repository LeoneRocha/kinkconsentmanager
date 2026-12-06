using System.IO.Compression;
using System.Text;
using System.Text.Json;
using SmartCoreHub.Core.SDK.Domain.Compression;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>
/// Serializa e comprime payloads de perfil (<see cref="UserKinkProfileMetadata"/> e
/// <see cref="SharedProfileSnapshot"/>) usando <see cref="ICompressionService"/> (Zstd Optimal) do
/// <c>SmartCoreHub.Core.SDK</c>, gravando Base64 como string JSON escalar compatível com <c>jsonb</c>
/// e mantendo leitura retrocompatível para objetos JSON legados sem compressão.
/// </summary>
public static class ProfileJsonPayloadSerializer
{
    private static readonly ICompressionService DefaultCompressionService =
        new CompressionService(new CompressionAdapterFactory());

    /// <summary>Serializa o payload para JSON compacto não comprimido (usado em comparações de change tracking).</summary>
    public static string SerializeCompactJson<T>(T value) =>
        JsonSerializer.Serialize(value, ProfileMetadataJsonOptions.Default);

    /// <summary>
    /// Serializa o payload para JSON compacto e o comprime via <c>SmartCoreHub.Core.SDK</c> (Zstd Optimal),
    /// retornando uma string JSON escalar (<c>"&lt;base64&gt;"</c>) válida para colunas <c>jsonb</c>.
    /// </summary>
    public static string SerializeCompressed<T>(T value, ICompressionService? compressionService = null)
    {
        var json = SerializeCompactJson(value);
        var plainBytes = Encoding.UTF8.GetBytes(json);
        var service = compressionService ?? DefaultCompressionService;
        var compressedBytes = service.Compress(plainBytes, ECompressionType.Zstd, CompressionLevel.Optimal);
        return JsonSerializer.Serialize(Convert.ToBase64String(compressedBytes));
    }

    /// <summary>
    /// Desserializa um payload comprimido (<c>"&lt;base64&gt;"</c>) ou um objeto JSON legado (<c>{...}</c>).
    /// </summary>
    public static T? Deserialize<T>(string? storedPayload, ICompressionService? compressionService = null)
    {
        if (string.IsNullOrWhiteSpace(storedPayload))
        {
            return default;
        }

        var trimmed = storedPayload.TrimStart();
        if (trimmed.StartsWith('{'))
        {
            return JsonSerializer.Deserialize<T>(storedPayload, ProfileMetadataJsonOptions.Default);
        }

        var base64 = trimmed.StartsWith('"')
            ? JsonSerializer.Deserialize<string>(storedPayload)
            : trimmed;

        if (string.IsNullOrWhiteSpace(base64))
        {
            return default;
        }

        var compressedBytes = Convert.FromBase64String(base64);
        var service = compressionService ?? DefaultCompressionService;
        var plainBytes = service.Decompress(compressedBytes, ECompressionType.Zstd);
        var json = Encoding.UTF8.GetString(plainBytes);
        return JsonSerializer.Deserialize<T>(json, ProfileMetadataJsonOptions.Default);
    }
}
