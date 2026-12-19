namespace KinkConsentManager.Core.Domain.Models;

/// <summary>Idiomas suportados dos Termos de Uso.</summary>
public static class TermsLanguages
{
    /// <summary>Português (Brasil).</summary>
    public const string PtBr = "pt-BR";

    /// <summary>Inglês (Estados Unidos).</summary>
    public const string EnUs = "en-US";

    /// <summary>Espanhol (Espanha).</summary>
    public const string EsEs = "es-ES";

    /// <summary>Todos os idiomas suportados.</summary>
    public static IReadOnlyList<string> Supported { get; } = [PtBr, EnUs, EsEs];

    /// <summary>
    /// Devolve o idioma na grafia canônica quando suportado. Ausente ou desconhecido devolve <see langword="null"/>:
    /// nunca se presume idioma.
    /// </summary>
    /// <param name="raw">Valor recebido do cliente.</param>
    public static string? Normalize(string? raw)
    {
        var trimmed = raw?.Trim();
        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return Supported.FirstOrDefault(l => string.Equals(l, trimmed, StringComparison.OrdinalIgnoreCase));
    }
}
