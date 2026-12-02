namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Gera tokens opacos de ativação de conta e calcula o hash SHA-256 persistido.
/// </summary>
public interface IActivationTokenGenerator
{
    /// <summary>Gera um token criptográfico (Base64URL sem padding) e o respectivo hash SHA-256 hexadecimal.</summary>
    (string RawToken, string TokenHash) Generate();

    /// <summary>Calcula o hash SHA-256 hexadecimal do token cru informado.</summary>
    /// <param name="rawToken">Token em texto cru.</param>
    string ComputeHash(string rawToken);
}
