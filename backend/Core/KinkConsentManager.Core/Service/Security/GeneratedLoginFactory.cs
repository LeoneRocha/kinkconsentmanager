using System.Globalization;
using System.Security.Cryptography;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Gera logins temporários e neutros em gênero para contas criadas por identidade externa
/// no formato <c>name_</c> + <c>yyyyMMddHHmm</c> (UTC) + 6 dígitos aleatórios
/// (ex.: <c>name_202612070508492173</c>).
/// </summary>
public static class GeneratedLoginFactory
{
    /// <summary>Prefixo dos logins gerados.</summary>
    public const string Prefix = "name_";

    /// <summary>Formato de data e hora UTC incluído após o prefixo.</summary>
    public const string TimestampFormat = "yyyyMMddHHmm";

    /// <summary>Quantidade de dígitos aleatórios adicionados após o timestamp.</summary>
    public const int RandomDigitLength = 6;

    /// <summary>Expressão regular que descreve o formato dos logins gerados.</summary>
    public const string Pattern = "^name_[0-9]{18}$";

    /// <summary>Máximo de tentativas em caso de colisão.</summary>
    public const int MaxAttempts = 5;

    private const string Digits = "0123456789";

    /// <summary>Gera um novo login candidato (<c>name_</c> + <c>yyyyMMddHHmm</c> + 6 dígitos aleatórios).</summary>
    public static string Create()
    {
        var timestamp = DateTime.UtcNow.ToString(TimestampFormat, CultureInfo.InvariantCulture);
        var suffix = RandomNumberGenerator.GetString(Digits, RandomDigitLength);
        return $"{Prefix}{timestamp}{suffix}";
    }
}
