using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using Microsoft.AspNetCore.WebUtilities;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Gerador de tokens opacos de ativação (32 bytes aleatórios em Base64URL sem padding) com hash SHA-256 hexadecimal.
/// </summary>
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
