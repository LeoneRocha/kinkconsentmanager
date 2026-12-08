using System.Text;
using System.Text.Json;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Security;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Lê o formato legado do checklist (<c>AnswersJson</c>) sem depender das flags atuais:
/// 1) JSON puro (<c>{</c>); 2) Zstd puro (<c>28 B5 2F FD</c>); 3) cifrado v0 (<c>SecuritySettings:AesGcmSettings:Key</c>).
/// </summary>
public sealed class LegacyPayloadReader
{
    private readonly ICryptoService _cryptoService;
    private readonly ICompressionService _compressionService;
    private readonly string? _legacyKey;

    /// <summary>Inicializa o leitor legado.</summary>
    public LegacyPayloadReader(
        ICryptoService cryptoService,
        ICompressionService compressionService,
        string? legacyKey)
    {
        _cryptoService = cryptoService ?? throw new ArgumentNullException(nameof(cryptoService));
        _compressionService = compressionService ?? throw new ArgumentNullException(nameof(compressionService));
        _legacyKey = legacyKey;
    }

    /// <summary>Lê um payload legado para JSON em texto claro.</summary>
    public string Read(string storedAnswersJson)
    {
        ArgumentNullException.ThrowIfNull(storedAnswersJson);
        var trimmed = storedAnswersJson.Trim();
        if (string.IsNullOrEmpty(trimmed) || trimmed[0] == '{')
        {
            return storedAnswersJson;
        }

        try
        {
            var base64Payload = trimmed[0] == '"'
                ? JsonSerializer.Deserialize<string>(trimmed)
                  ?? throw new PayloadUnreadableException("Stored checklist payload string cannot be null.")
                : trimmed;

            var payloadBytes = Convert.FromBase64String(base64Payload);
            if (StartsWithZstdMagic(payloadBytes))
            {
                var decompressed = _compressionService.Decompress(payloadBytes, ECompressionType.Zstd);
                return Encoding.UTF8.GetString(decompressed);
            }

            if (string.IsNullOrWhiteSpace(_legacyKey))
            {
                throw new PayloadUnreadableException("Legacy v0 key is not configured.");
            }

            var decrypted = _cryptoService.DecryptBytes(payloadBytes, _legacyKey, ECryptoServiceType.AesGcm);
            if (StartsWithZstdMagic(decrypted))
            {
                decrypted = _compressionService.Decompress(decrypted, ECompressionType.Zstd);
            }

            return Encoding.UTF8.GetString(decrypted);
        }
        catch (PayloadUnreadableException)
        {
            throw;
        }
        catch (Exception ex)
        {
            throw new PayloadUnreadableException("Unable to read legacy checklist payload.", ex);
        }
    }

    private static bool StartsWithZstdMagic(ReadOnlySpan<byte> bytes) =>
        bytes.Length >= 4 && bytes[0] == 0x28 && bytes[1] == 0xB5 && bytes[2] == 0x2F && bytes[3] == 0xFD;
}
