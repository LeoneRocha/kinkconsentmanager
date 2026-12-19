using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>Versão conhecida dos Termos: texto da versão (SemVer) e data de publicação.</summary>
/// <param name="Version">Versão no enum.</param>
/// <param name="Text">Versão em texto (ex.: <c>1.1.0</c>).</param>
/// <param name="PublishedAtUtc">Data de publicação (UTC); nula quando desconhecida.</param>
public sealed record TermsVersionInfo(TermsConsentVersionType Version, string Text, DateTime? PublishedAtUtc);

/// <summary>
/// Único ponto do código que conhece as versões dos Termos e suas datas de publicação.
/// Ao publicar uma versão nova: acrescente a linha aqui, o enum, o snapshot embutido e o <c>termsLastUpdated</c> do frontend.
/// </summary>
public static class TermsVersions
{
    /// <summary>Versões conhecidas, da mais antiga para a mais recente.</summary>
    public static IReadOnlyList<TermsVersionInfo> All { get; } =
    [
        // 1.0.0: data de publicação desconhecida (só há datas de commit); nunca presumir.
        new(TermsConsentVersionType.V1_0_0, "1.0.0", null),
        // 1.1.0: deve coincidir com o termsLastUpdated dos Termos (3 idiomas). Atualize ambos juntos antes de publicar.
        new(TermsConsentVersionType.V1_1_0, "1.1.0", new DateTime(2026, 12, 19, 0, 0, 0, DateTimeKind.Utc))
    ];

    /// <summary>Versão mais recente conhecida.</summary>
    public static TermsConsentVersionType Latest => All[^1].Version;

    /// <summary>Converte o texto (<c>1.1.0</c>, <c>v1.1.0</c> ou o nome do enum) em versão conhecida.</summary>
    /// <param name="raw">Texto informado.</param>
    /// <param name="version">Versão resolvida; <see cref="TermsConsentVersionType.None"/> quando desconhecida.</param>
    public static bool TryParse(string? raw, out TermsConsentVersionType version)
    {
        var trimmed = raw?.Trim();
        if (!string.IsNullOrEmpty(trimmed))
        {
            foreach (var info in All)
            {
                if (string.Equals(trimmed, info.Text, StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(trimmed, $"v{info.Text}", StringComparison.OrdinalIgnoreCase) ||
                    string.Equals(trimmed, info.Version.ToString(), StringComparison.OrdinalIgnoreCase))
                {
                    version = info.Version;
                    return true;
                }
            }
        }

        version = TermsConsentVersionType.None;
        return false;
    }

    /// <summary>Versão em texto, ou <see langword="null"/> se desconhecida.</summary>
    /// <param name="version">Versão no enum.</param>
    public static string? ToText(TermsConsentVersionType version) => Find(version)?.Text;

    /// <summary>Data de publicação da versão, ou <see langword="null"/> se desconhecida.</summary>
    /// <param name="version">Versão no enum.</param>
    public static DateTime? GetPublishedAtUtc(TermsConsentVersionType version) => Find(version)?.PublishedAtUtc;

    private static TermsVersionInfo? Find(TermsConsentVersionType version) =>
        All.FirstOrDefault(i => i.Version == version);
}
