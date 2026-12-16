using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Security;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Provedor de chaves lido da seção <c>KcmCrypto</c> (configuração/variáveis de ambiente).
/// Um provedor Azure Key Vault pode substituí-lo por DI mantendo <see cref="IVersionedKeyProvider"/> (D-08).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.1 key ring versionado; destino sugerido: SmartCoreHub.Core.SDK.Service.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class ConfigurationVersionedKeyProvider : IVersionedKeyProvider
{
    private const int MinKeyLength = 32;
    private const int NonceLength = 12;
    private const int TagLength = 16;
    private const int DekLength = 32;

    private readonly KcmCryptoOptions _options;

    /// <summary>Inicializa o provedor com as opções <c>KcmCrypto</c>.</summary>
    public ConfigurationVersionedKeyProvider(IOptions<KcmCryptoOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value;
    }

    /// <inheritdoc />
    public int GetCurrentVersion(KeyKindType kind)
    {
        var ring = GetRing(kind);
        if (ring.CurrentVersion <= 0)
        {
            throw new InvalidOperationException($"KcmCrypto:{kind}:CurrentVersion is missing or invalid.");
        }

        return ring.CurrentVersion;
    }

    /// <inheritdoc />
    public IReadOnlyList<int> GetAvailableVersions(KeyKindType kind) =>
        GetRing(kind).Keys.Keys
            .Select(k => int.TryParse(k, NumberStyles.None, CultureInfo.InvariantCulture, out var v) ? v : 0)
            .Where(v => v > 0)
            .Distinct()
            .OrderByDescending(v => v)
            .ToArray();

    /// <inheritdoc />
    public byte[] DerivePepperKey(int version, string purpose)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(purpose);
        var secret = GetKeyMaterial(KeyKindType.Pepper, version);
        return HKDF.DeriveKey(HashAlgorithmName.SHA256, secret, 32, salt: null, info: Encoding.UTF8.GetBytes(purpose));
    }

    /// <inheritdoc />
    public byte[] WrapDek(ReadOnlySpan<byte> dek, out int kekVersion)
    {
        if (dek.Length != DekLength)
        {
            throw new ArgumentException("DEK must have 32 bytes.", nameof(dek));
        }

        kekVersion = GetCurrentVersion(KeyKindType.Kek);
        var key = DeriveKek(kekVersion);
        var nonce = RandomNumberGenerator.GetBytes(NonceLength);
        var wrapped = new byte[IVersionedKeyProvider.WrappedDekLength];
        var cipher = wrapped.AsSpan(NonceLength + TagLength, DekLength);
        var tag = wrapped.AsSpan(NonceLength, TagLength);
        nonce.CopyTo(wrapped, 0);

        using var aes = new AesGcm(key, TagLength);
        aes.Encrypt(nonce, dek, cipher, tag);
        CryptographicOperations.ZeroMemory(key);
        return wrapped;
    }

    /// <inheritdoc />
    public byte[] UnwrapDek(ReadOnlySpan<byte> wrappedDek, int kekVersion)
    {
        if (wrappedDek.Length != IVersionedKeyProvider.WrappedDekLength)
        {
            throw new CryptographicException("Wrapped DEK has an invalid length.");
        }

        var key = DeriveKek(kekVersion);
        var dek = new byte[DekLength];
        try
        {
            using var aes = new AesGcm(key, TagLength);
            aes.Decrypt(
                wrappedDek[..NonceLength],
                wrappedDek.Slice(NonceLength + TagLength, DekLength),
                wrappedDek.Slice(NonceLength, TagLength),
                dek);
            return dek;
        }
        finally
        {
            CryptographicOperations.ZeroMemory(key);
        }
    }

    /// <inheritdoc />
    public void ValidateConfiguration()
    {
        foreach (var kind in new[] { KeyKindType.Pepper, KeyKindType.Kek })
        {
            var current = GetCurrentVersion(kind);
            var versions = GetAvailableVersions(kind);
            if (!versions.Contains(current))
            {
                throw new InvalidOperationException(
                    $"KcmCrypto:{kind}:Keys:{current} is missing (CurrentVersion = {current}).");
            }

            foreach (var version in versions)
            {
                _ = GetKeyMaterial(kind, version);
            }
        }
    }

    private byte[] DeriveKek(int version)
    {
        var secret = GetKeyMaterial(KeyKindType.Kek, version);
        return HKDF.DeriveKey(
            HashAlgorithmName.SHA256, secret, 32, salt: null, info: Encoding.UTF8.GetBytes(KeyPurposes.KekWrap));
    }

    private byte[] GetKeyMaterial(KeyKindType kind, int version)
    {
        var ring = GetRing(kind);
        if (!ring.Keys.TryGetValue(version.ToString(CultureInfo.InvariantCulture), out var base64)
            || string.IsNullOrWhiteSpace(base64))
        {
            throw new InvalidOperationException($"KcmCrypto:{kind}:Keys:{version} is not configured.");
        }

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(base64.Trim());
        }
        catch (FormatException)
        {
            throw new InvalidOperationException($"KcmCrypto:{kind}:Keys:{version} is not valid base64.");
        }

        if (bytes.Length < MinKeyLength)
        {
            throw new InvalidOperationException(
                $"KcmCrypto:{kind}:Keys:{version} must have at least {MinKeyLength} bytes.");
        }

        return bytes;
    }

    private KcmKeyRingOptions GetRing(KeyKindType kind) => kind switch
    {
        KeyKindType.Pepper => _options.Pepper,
        KeyKindType.Kek => _options.Kek,
        _ => throw new ArgumentOutOfRangeException(nameof(kind)),
    };
}
