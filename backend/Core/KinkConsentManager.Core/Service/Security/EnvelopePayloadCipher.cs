using System.Buffers.Binary;
using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Security;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Cifra e decifra payloads no formato autodescritivo <c>KCM1:&lt;base64&gt;</c>:
/// DEK aleatória de 32 bytes por registro, AES-256-GCM nos dados com AAD vinculado ao <see cref="PayloadContext"/>,
/// KEK versionada via <see cref="IVersionedKeyProvider"/> e compressão Zstd opcional indicada no cabeçalho.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.2 envelope encryption (prefixo KCM1: configurável); destino sugerido: SmartCoreHub.Core.SDK.Service.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class EnvelopePayloadCipher
{
    /// <summary>Prefixo textual do envelope armazenado em colunas <c>jsonb</c>/<c>text</c>.</summary>
    public const string Prefix = "KCM1:";

    private const byte FormatVersion = 1;
    private const byte CompressionNone = 0;
    private const byte CompressionZstd = 1;
    private const int NonceLength = 12;
    private const int TagLength = 16;
    private const int DekLength = 32;
    private const int HeaderLength = 1 + 1 + 2 + IVersionedKeyProvider.WrappedDekLength + NonceLength; // 76

    private readonly IVersionedKeyProvider _keys;
    private readonly ICompressionService _compression;

    /// <summary>Inicializa o cifrador de envelope.</summary>
    public EnvelopePayloadCipher(IVersionedKeyProvider keys, ICompressionService compression)
    {
        _keys = keys ?? throw new ArgumentNullException(nameof(keys));
        _compression = compression ?? throw new ArgumentNullException(nameof(compression));
    }

    /// <summary>Indica se o valor armazenado está no formato <c>KCM1:</c>.</summary>
    public static bool IsEnvelope(string? stored) =>
        !string.IsNullOrWhiteSpace(stored) && stored.AsSpan().TrimStart().StartsWith(Prefix, StringComparison.Ordinal);

    /// <summary>Cifra <paramref name="plainBytes"/> no formato <c>KCM1:&lt;base64&gt;</c>.</summary>
    public string Encrypt(
        ReadOnlySpan<byte> plainBytes,
        PayloadContext context,
        bool compress,
        out short kekVersion)
    {
        var dataToEncrypt = plainBytes.ToArray();
        byte compressionId = CompressionNone;
        if (compress && dataToEncrypt.Length > 0)
        {
            dataToEncrypt = _compression.Compress(dataToEncrypt, ECompressionType.Zstd, CompressionLevel.Optimal);
            compressionId = CompressionZstd;
        }

        var dek = RandomNumberGenerator.GetBytes(DekLength);
        try
        {
            var wrappedDek = _keys.WrapDek(dek, out var kv);
            kekVersion = checked((short)kv);

            var dataNonce = RandomNumberGenerator.GetBytes(NonceLength);
            var aad = BuildAad(context, FormatVersion);
            var output = new byte[HeaderLength + dataToEncrypt.Length + TagLength];

            output[0] = FormatVersion;
            output[1] = compressionId;
            BinaryPrimitives.WriteUInt16BigEndian(output.AsSpan(2, 2), checked((ushort)kv));
            wrappedDek.CopyTo(output.AsSpan(4, IVersionedKeyProvider.WrappedDekLength));
            dataNonce.CopyTo(output.AsSpan(4 + IVersionedKeyProvider.WrappedDekLength, NonceLength));

            var cipherSpan = output.AsSpan(HeaderLength, dataToEncrypt.Length);
            var tagSpan = output.AsSpan(HeaderLength + dataToEncrypt.Length, TagLength);

            using var aes = new AesGcm(dek, TagLength);
            aes.Encrypt(dataNonce, dataToEncrypt, cipherSpan, tagSpan, aad);

            return Prefix + Convert.ToBase64String(output);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(dek);
        }
    }

    /// <summary>Decifra um payload <c>KCM1:&lt;base64&gt;</c> validando o AAD.</summary>
    public byte[] Decrypt(string envelope, PayloadContext context)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(envelope);
        var trimmed = envelope.Trim();
        if (!trimmed.StartsWith(Prefix, StringComparison.Ordinal))
        {
            throw new PayloadUnreadableException("Payload is not in KCM1 format.");
        }

        byte[] raw;
        try
        {
            raw = Convert.FromBase64String(trimmed[Prefix.Length..]);
        }
        catch (FormatException ex)
        {
            throw new PayloadUnreadableException("Invalid KCM1 base64 payload.", ex);
        }

        if (raw.Length < HeaderLength + TagLength)
        {
            throw new PayloadUnreadableException("KCM1 payload is truncated.");
        }

        var version = raw[0];
        if (version != FormatVersion)
        {
            throw new PayloadUnreadableException($"Unsupported KCM1 format version {version}.");
        }

        var compressionId = raw[1];
        var kekVersion = BinaryPrimitives.ReadUInt16BigEndian(raw.AsSpan(2, 2));
        var wrappedDek = raw.AsSpan(4, IVersionedKeyProvider.WrappedDekLength);
        var dataNonce = raw.AsSpan(4 + IVersionedKeyProvider.WrappedDekLength, NonceLength);
        var cipherLen = raw.Length - HeaderLength - TagLength;
        var cipherSpan = raw.AsSpan(HeaderLength, cipherLen);
        var tagSpan = raw.AsSpan(HeaderLength + cipherLen, TagLength);
        var aad = BuildAad(context, version);

        byte[] dek;
        try
        {
            dek = _keys.UnwrapDek(wrappedDek, kekVersion);
        }
        catch (Exception ex) when (ex is CryptographicException or InvalidOperationException)
        {
            throw new PayloadUnreadableException("Unable to unwrap KCM1 DEK.", ex);
        }

        try
        {
            var plain = new byte[cipherLen];
            using var aes = new AesGcm(dek, TagLength);
            aes.Decrypt(dataNonce, cipherSpan, tagSpan, plain, aad);

            return compressionId switch
            {
                CompressionNone => plain,
                CompressionZstd => _compression.Decompress(plain, ECompressionType.Zstd),
                _ => throw new PayloadUnreadableException($"Unsupported KCM1 compression id {compressionId}."),
            };
        }
        catch (CryptographicException ex)
        {
            throw new PayloadUnreadableException("KCM1 authentication failed.", ex);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(dek);
        }
    }

    private static byte[] BuildAad(PayloadContext context, byte formatVersion) =>
        Encoding.UTF8.GetBytes($"kcm|{context.Kind}|{context.PayloadId:D}|{context.UserKinkId}|f{formatVersion}");
}
