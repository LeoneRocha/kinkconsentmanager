using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using SmartCoreHub.Core.SDK.Domain.Compression;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>
/// Serializa e comprime payloads de perfil (<see cref="UserKinkProfileMetadata"/> e
/// <see cref="SharedProfileSnapshot"/>) usando <see cref="ICompressionService"/> do <c>SmartCoreHub.Core.SDK</c>
/// com a definição única de compressão da aplicação (<see cref="ApplicationCompressionOptions"/>),
/// gravando Base64 como string JSON escalar compatível com <c>jsonb</c>
/// e mantendo leitura retrocompatível para objetos JSON legados sem compressão.
/// </summary>
/// <remarks>
/// Estático porque é consumido por value converters do EF Core (sem DI); a configuração é aplicada uma vez no
/// startup via <see cref="Configure"/>. Sem chamada, vale o padrão de <see cref="ApplicationCompressionOptions"/>.
/// </remarks>
public static class ProfileJsonPayloadSerializer
{
    private static readonly ICompressionService DefaultCompressionService =
        new CompressionService(new CompressionAdapterFactory());

    private static ApplicationCompressionOptions _compressionOptions = new();

    /// <summary>Definição de compressão em uso.</summary>
    public static ApplicationCompressionOptions CompressionOptions => _compressionOptions;

    /// <summary>Aplica a definição única de compressão da aplicação (seção <c>Compression</c>).</summary>
    public static void Configure(ApplicationCompressionOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        _compressionOptions = options;
    }

    /// <summary>Serializa o payload para JSON compacto não comprimido (usado em comparações de change tracking).</summary>
    public static string SerializeCompactJson<T>(T value) =>
        JsonSerializer.Serialize(value, ProfileMetadataJsonOptions.Default);

    /// <summary>
    /// Serializa o payload para JSON compacto e o comprime via <c>SmartCoreHub.Core.SDK</c> com o algoritmo configurado,
    /// retornando uma string JSON escalar (<c>"&lt;base64&gt;"</c>) válida para colunas <c>jsonb</c>.
    /// Com compressão desligada (<c>Compression:Algorithm = None</c>) retorna o JSON compacto sem compressão.
    /// </summary>
    public static string SerializeCompressed<T>(T value, ICompressionService? compressionService = null)
    {
        var json = SerializeCompactJson(value);
        var options = _compressionOptions;
        if (!options.IsEnabled)
        {
            return json;
        }

        var plainBytes = Encoding.UTF8.GetBytes(json);
        var service = compressionService ?? DefaultCompressionService;
        var compressedBytes = service.Compress(plainBytes, options.Algorithm, options.Level);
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
        var plainBytes = service.Decompress(compressedBytes, _compressionOptions.Algorithm);
        var json = Encoding.UTF8.GetString(plainBytes);
        return JsonSerializer.Deserialize<T>(json, ProfileMetadataJsonOptions.Default);
    }
}
