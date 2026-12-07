using System.Security.Cryptography;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Gera logins aleatórios para contas criadas por identidade externa (<c>user_</c> + 8 caracteres <c>[a-z0-9]</c>).
/// </summary>
public static class GeneratedLoginFactory
{
    /// <summary>Prefixo dos logins gerados.</summary>
    public const string Prefix = "user_";

    /// <summary>Quantidade de caracteres aleatórios após o prefixo.</summary>
    public const int RandomLength = 8;

    /// <summary>Máximo de tentativas em caso de colisão.</summary>
    public const int MaxAttempts = 5;

    private const string Alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

    /// <summary>Gera um novo login candidato (criptograficamente aleatório).</summary>
    public static string Create() => Prefix + RandomNumberGenerator.GetString(Alphabet, RandomLength);
}
