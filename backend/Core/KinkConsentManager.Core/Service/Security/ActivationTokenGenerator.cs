using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.AspNetCore.WebUtilities;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Gerador de tokens opacos de ativação (32 bytes aleatórios em Base64URL sem padding) com hash SHA-256 hexadecimal.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.4 token opaco; destino sugerido: SmartCoreHub.Core.SDK.Service.Security.OpaqueTokenGenerator). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class ActivationTokenGenerator : IActivationTokenGenerator
{
    private const int TokenSizeInBytes = 32;

    /// <inheritdoc />
    public (string RawToken, string TokenHash) Generate()
    {
        var bytes = RandomNumberGenerator.GetBytes(TokenSizeInBytes);
        var rawToken = WebEncoders.Base64UrlEncode(bytes);
        return (rawToken, ComputeHash(rawToken));
    }

    /// <inheritdoc />
    public string ComputeHash(string rawToken)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(rawToken);

        var hashBytes = SHA256.HashData(Encoding.UTF8.GetBytes(rawToken));
        return Convert.ToHexString(hashBytes);
    }
}
