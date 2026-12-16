using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Security;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>Implementação de <see cref="IIdentifierHasher"/> (HMAC-SHA256 + HKDF por finalidade).</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.3 blind index; destino sugerido: SmartCoreHub.Core.SDK.Service.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class IdentifierHasher : IIdentifierHasher
{
    private readonly IVersionedKeyProvider _keys;

    /// <summary>Inicializa o hasher com o provedor de chaves.</summary>
    public IdentifierHasher(IVersionedKeyProvider keys)
    {
        _keys = keys ?? throw new ArgumentNullException(nameof(keys));
    }

    /// <inheritdoc />
    public int CurrentVersion => _keys.GetCurrentVersion(KeyKindType.Pepper);

    /// <inheritdoc />
    public IReadOnlyList<int> AvailableVersions => _keys.GetAvailableVersions(KeyKindType.Pepper);

    /// <inheritdoc />
    public string Compute(string purpose, string canonicalInput, int? pepperVersion = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(purpose);
        ArgumentNullException.ThrowIfNull(canonicalInput);

        var key = _keys.DerivePepperKey(pepperVersion ?? CurrentVersion, purpose);
        try
        {
            var mac = HMACSHA256.HashData(key, Encoding.UTF8.GetBytes(canonicalInput));
            return Convert.ToHexString(mac);
        }
        finally
        {
            CryptographicOperations.ZeroMemory(key);
        }
    }

    /// <inheritdoc />
    public bool Verify(string purpose, string canonicalInput, string expectedHex, int pepperVersion)
    {
        if (string.IsNullOrWhiteSpace(expectedHex))
        {
            return false;
        }

        var computed = Encoding.ASCII.GetBytes(Compute(purpose, canonicalInput, pepperVersion));
        var expected = Encoding.ASCII.GetBytes(expectedHex.Trim().ToUpperInvariant());
        return computed.Length == expected.Length && CryptographicOperations.FixedTimeEquals(computed, expected);
    }
}
