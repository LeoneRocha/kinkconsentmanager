using System.Globalization;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Gera logins temporários e neutros em gênero para contas criadas por identidade externa
/// usando timestamp Unix em segundos com incremento monotônico em caso de concorrência no mesmo segundo
/// (ex.: <c>name_1796661747</c>).
/// </summary>
[Obsolete(
    "Migrar para SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity.GeneratedLoginFactory ao publicar a próxima versão do SDK.",
    DiagnosticId = "KCMEXT003")]
public static class GeneratedLoginFactory
{
    /// <summary>Prefixo dos logins gerados.</summary>
    public const string Prefix = "name_";

    /// <summary>Expressão regular que descreve o formato dos logins gerados.</summary>
    public const string Pattern = "^name_[0-9]{10,}$";

    /// <summary>Máximo de tentativas em caso de colisão.</summary>
    public const int MaxAttempts = 5;

    private static long _lastValue;

    /// <summary>
    /// Gera um novo login candidato (<c>name_</c> + segundos Unix monotônicos, thread-safe).
    /// </summary>
    public static string Create()
    {
        var nowSeconds = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        long candidate;

        while (true)
        {
            var previous = Volatile.Read(ref _lastValue);
            candidate = nowSeconds > previous ? nowSeconds : previous + 1;
            if (Interlocked.CompareExchange(ref _lastValue, candidate, previous) == previous)
            {
                break;
            }
        }

        return string.Create(CultureInfo.InvariantCulture, $"{Prefix}{candidate}");
    }
}
