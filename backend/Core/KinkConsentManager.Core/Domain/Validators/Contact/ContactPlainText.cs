using System.Text;
using System.Text.RegularExpressions;

namespace KinkConsentManager.Core.Domain.Validators.Contact;

/// <summary>
/// Normalização do texto simples do formulário de contato. A mesma regra vale na tela
/// (<c>contact-description-text.ts</c>): a contagem é o comprimento do texto normalizado e aparado.
/// Nada é codificado em HTML aqui: quem codifica é o SmartCoreHub.
/// </summary>
public static partial class ContactPlainText
{
    private const char LineFeed = '\n';
    private const char Tab = '\t';
    private const char ByteOrderMark = '\uFEFF';
    private const char LineSeparator = '\u2028';
    private const char ParagraphSeparator = '\u2029';

    /// <summary>Unifica as quebras de linha, remove caracteres de controle (exceto tabulação) e apara o texto.</summary>
    /// <param name="value">Texto digitado.</param>
    /// <returns>Texto pronto para contagem e envio.</returns>
    public static string Normalize(string? value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return string.Empty;
        }

        var unified = value
            .Replace("\r\n", "\n", StringComparison.Ordinal)
            .Replace('\r', LineFeed)
            .Replace(LineSeparator, LineFeed)
            .Replace(ParagraphSeparator, LineFeed);

        var result = new StringBuilder(unified.Length);
        foreach (var character in unified)
        {
            if (character is LineFeed or Tab || (!char.IsControl(character) && character != ByteOrderMark))
            {
                result.Append(character);
            }
        }

        return result.ToString().Trim();
    }

    /// <summary>Normaliza e junta o texto em uma única linha.</summary>
    /// <param name="value">Texto digitado.</param>
    /// <returns>Texto sem quebras de linha nem tabulações.</returns>
    public static string NormalizeSingleLine(string? value) =>
        Normalize(value).Replace(LineFeed, ' ').Replace(Tab, ' ');

    /// <summary>Indica se o texto cita uma imagem anexada (<c>](kcm-image:n)</c>).</summary>
    /// <param name="value">Texto digitado.</param>
    /// <returns><c>true</c> quando há referência.</returns>
    public static bool ContainsImageReference(string? value) =>
        !string.IsNullOrEmpty(value) && ImageReferenceRegex().IsMatch(value);

    [GeneratedRegex(@"\]\(\s{0,10}kcm-image:", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 200)]
    private static partial Regex ImageReferenceRegex();
}
