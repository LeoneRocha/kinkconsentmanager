using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using AngleSharp.Dom;
using Ganss.Xss;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Markdig;
using Markdig.Extensions.EmphasisExtras;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Renderizador seguro de Markdown para corpo de e-mail de suporte.
/// Desativa HTML bruto e extensões avançadas no Markdig, aplica lista de permissão estrita
/// no <see cref="HtmlSanitizer"/> e embute referências <c>kcm-image:&lt;n&gt;</c> em base64
/// apenas <b>após</b> a sanitização (mantendo <c>&lt;img&gt;</c> e <c>data:</c> do usuário bloqueados).
/// </summary>
public sealed partial class ContactMarkdownRenderer : IContactMarkdownRenderer
{
    private const string ImagePlaceholderPrefix = "KCMIMG";
    private const string ImagePlaceholderSuffix = "END";
    private const int PlaceholderNonceLength = 32;

    /// <summary>Folga (em caracteres) para o HTML do texto, inclusive os atributos <c>alt</c> das imagens.</summary>
    private const int MaxTextHtmlLength = 2_000_000;

    /// <summary>
    /// Fator de crescimento tolerado na recriação das imagens (ex.: JPEG/WebP de baixa qualidade ou PNG com paleta
    /// recodificados) em relação ao limite de bytes recebidos.
    /// </summary>
    private const int ReencodeExpansionFactor = 8;

    private static readonly MarkdownPipeline Pipeline = new MarkdownPipelineBuilder()
        .DisableHtml()
        .UsePipeTables()
        .UseTaskLists()
        .UseEmphasisExtras(EmphasisExtraOptions.Strikethrough)
        .Build();

    private static readonly string[] AllowedTagsList =
    [
        "p", "br", "strong", "em", "del",
        "h1", "h2", "h3", "h4",
        "ul", "ol", "li", "blockquote",
        "pre", "code",
        "table", "thead", "tbody", "tr", "th", "td",
        "hr", "a"
    ];

    private readonly long _maxHtmlLength;

    /// <summary>Inicializa uma nova instância de <see cref="ContactMarkdownRenderer"/>.</summary>
    /// <param name="options">Opções do formulário de contato (limites de imagem usados no teto do HTML).</param>
    public ContactMarkdownRenderer(IOptions<ContactSupportOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        var images = options.Value.Images;
        _maxHtmlLength = MaxTextHtmlLength +
            GetBase64Length((long)images.MaxTotalBytes * ReencodeExpansionFactor) +
            (images.MaxCount * 4L);
    }

    /// <summary>
    /// Lista, na ordem e com repetições, os índices <c>kcm-image:&lt;n&gt;</c> exatamente como o renderizador os enxerga.
    /// </summary>
    /// <param name="markdown">Texto em Markdown enviado pelo usuário.</param>
    /// <returns>Índices citados.</returns>
    public static IReadOnlyList<int> FindImageReferences(string? markdown)
    {
        if (string.IsNullOrWhiteSpace(markdown))
        {
            return [];
        }

        var indices = new List<int>();
        foreach (Match match in MarkdownImageRegex().Matches(Preprocess(markdown)))
        {
            if (TryGetImageIndex(match, out var index))
            {
                indices.Add(index);
            }
        }

        return indices;
    }

    /// <inheritdoc />
    public string Render(string markdown, IReadOnlyDictionary<int, ContactInlineImage>? inlineImagesByIndex = null)
    {
        if (string.IsNullOrWhiteSpace(markdown))
        {
            return string.Empty;
        }

        var preprocessed = Preprocess(markdown);
        var placeholders = new Dictionary<string, (int Index, string AltText)>(StringComparer.Ordinal);
        preprocessed = ReplaceImagesWithPlaceholders(preprocessed, inlineImagesByIndex, placeholders);
        preprocessed = GuardExcessiveDelimiterRuns(preprocessed);

        var rawHtml = ConvertToHtml(preprocessed);
        rawHtml = ReplaceTaskListCheckboxes(rawHtml);

        var sanitizer = CreateSanitizer();
        var sanitized = sanitizer.Sanitize(rawHtml);

        EnsureWithinLimit(sanitized.Length);

        if (placeholders.Count > 0 && inlineImagesByIndex is not null)
        {
            sanitized = RestoreInlineImages(sanitized, inlineImagesByIndex, placeholders);
        }

        return sanitized.Trim();
    }

    private static string ConvertToHtml(string markdown)
    {
        try
        {
            return Markdown.ToHtml(markdown, Pipeline);
        }
        catch (ArgumentException exception)
        {
            // O Markdig recusa aninhamento acima do seu limite de profundidade.
            throw new ContactMarkdownTooComplexException(exception);
        }
    }

    private void EnsureWithinLimit(long htmlLength)
    {
        if (htmlLength > _maxHtmlLength)
        {
            throw new ContactHtmlTooLargeException();
        }
    }

    private static long GetBase64Length(long byteCount) => (byteCount + 2) / 3 * 4;

    private static string Preprocess(string markdown)
    {
        var normalized = markdown
            .Replace("\r\n", "\n", StringComparison.Ordinal)
            .Replace('\r', '\n');

        return PreprocessSpecialSyntax(normalized);
    }

    private static bool TryGetImageIndex(Match imageMatch, out int index)
    {
        index = 0;
        var refMatch = InternalImageRefRegex().Match(imageMatch.Groups["url"].Value.Trim());
        return refMatch.Success && int.TryParse(refMatch.Groups["index"].Value, out index);
    }

    private static HtmlSanitizer CreateSanitizer()
    {
        var sanitizer = new HtmlSanitizer();

        sanitizer.AllowedTags.Clear();
        foreach (var tag in AllowedTagsList)
        {
            sanitizer.AllowedTags.Add(tag);
        }

        sanitizer.AllowedAttributes.Clear();
        sanitizer.AllowedAttributes.Add("href");

        sanitizer.AllowedSchemes.Clear();
        sanitizer.AllowedSchemes.Add("https");
        sanitizer.AllowedSchemes.Add("mailto");

        sanitizer.AllowedCssProperties.Clear();
        sanitizer.AllowedAtRules.Clear();

        sanitizer.PostProcessNode += (_, args) =>
        {
            if (args.Node is IElement element &&
                string.Equals(element.TagName, "A", StringComparison.OrdinalIgnoreCase) &&
                element.HasAttribute("href"))
            {
                element.SetAttribute("target", "_blank");
                element.SetAttribute("rel", "noopener noreferrer");
            }
        };

        return sanitizer;
    }

    private static string PreprocessSpecialSyntax(string input)
    {
        // Remove <span style="color:..."> e </span> mantendo apenas o texto interno.
        var result = ColorSpanOpenRegex().Replace(input, string.Empty);
        result = ColorSpanCloseRegex().Replace(result, string.Empty);

        // Remove marcadores de células mescladas do plugin table-merged-cell.
        result = MergedCellMarkerRegex().Replace(result, string.Empty);

        // Converte blocos $$chart e $$uml em blocos de código simples (texto).
        result = DollarBlockRegex().Replace(result, match =>
        {
            var body = match.Groups["body"].Value.Trim('\n');
            return $"\n```text\n{body}\n```\n";
        });

        // Rebaixa cercas ```chart e ```uml para ```text.
        result = FencedSpecialBlockRegex().Replace(result, "```text");

        return result;
    }

    private static string ReplaceImagesWithPlaceholders(
        string input,
        IReadOnlyDictionary<int, ContactInlineImage>? inlineImagesByIndex,
        Dictionary<string, (int Index, string AltText)> placeholders)
    {
        // Marcador aleatório por renderização: texto digitado pelo usuário nunca é confundido com imagem.
        var nonce = RandomNumberGenerator.GetHexString(PlaceholderNonceLength);
        var usedIndices = new HashSet<int>();

        return MarkdownImageRegex().Replace(input, match =>
        {
            var alt = match.Groups["alt"].Value.Trim();

            if (inlineImagesByIndex is not null &&
                TryGetImageIndex(match, out var index) &&
                inlineImagesByIndex.TryGetValue(index, out var inlineImage) &&
                IsAllowedInlineImage(inlineImage) &&
                usedIndices.Add(index))
            {
                var token = $"{ImagePlaceholderPrefix}{nonce}X{placeholders.Count}{ImagePlaceholderSuffix}";
                placeholders[token] = (index, alt);
                return token;
            }

            // Imagens externas, data:, repetidas ou referências sem arquivo válido nunca geram <img>.
            return alt;
        });
    }

    private static string GuardExcessiveDelimiterRuns(string input)
    {
        // Evita estouro de pilha (DoS) no Markdig quando um atacante envia milhares de delimitadores repetidos (ex.: "[" ou "*").
        return ExcessiveDelimiterRegex().Replace(input, match => match.Value.Length > 4 ? match.Value[..4] : match.Value);
    }

    private static string ReplaceTaskListCheckboxes(string html)
    {
        var result = CheckedCheckboxRegex().Replace(html, "[x] ");
        return UncheckedCheckboxRegex().Replace(result, "[ ] ");
    }

    private string RestoreInlineImages(
        string sanitizedHtml,
        IReadOnlyDictionary<int, ContactInlineImage> inlineImagesByIndex,
        Dictionary<string, (int Index, string AltText)> placeholders)
    {
        var matches = TagOrPlaceholderRegex().Matches(sanitizedHtml)
            .Where(match => match.Groups["token"].Success
                ? placeholders.ContainsKey(match.Value)
                : placeholders.Keys.Any(token => match.Value.Contains(token, StringComparison.Ordinal)))
            .ToList();

        // O tamanho final é calculado antes de montar qualquer base64.
        long finalLength = sanitizedHtml.Length;
        foreach (var match in matches.Where(m => m.Groups["token"].Success))
        {
            var image = inlineImagesByIndex[placeholders[match.Value].Index];
            finalLength += GetBase64Length(image.Data.Length);
        }

        EnsureWithinLimit(finalLength);

        var result = new StringBuilder();
        var position = 0;
        foreach (var match in matches)
        {
            result.Append(sanitizedHtml, position, match.Index - position);
            position = match.Index + match.Length;

            if (match.Groups["token"].Success)
            {
                var (index, altText) = placeholders[match.Value];
                AppendImageTag(result, inlineImagesByIndex[index], index, altText);
                continue;
            }

            // Marcador dentro de atributo (ex.: href) é descartado: imagem só entra em nó de texto.
            var tag = placeholders.Keys.Aggregate(
                match.Value,
                (current, token) => current.Replace(token, string.Empty, StringComparison.Ordinal));
            result.Append(tag);
        }

        result.Append(sanitizedHtml, position, sanitizedHtml.Length - position);
        return result.ToString();
    }

    private static void AppendImageTag(StringBuilder builder, ContactInlineImage image, int index, string altText)
    {
        var alt = string.IsNullOrWhiteSpace(altText) ? $"Imagem {index}" : altText;
        builder
            .Append("<img src=\"data:")
            .Append(image.ContentType)
            .Append(";base64,")
            .Append(Convert.ToBase64String(image.Data))
            .Append("\" alt=\"")
            .Append(WebUtility.HtmlEncode(alt))
            .Append("\" style=\"max-width:100%;height:auto;\" />");
    }

    private static bool IsAllowedInlineImage(ContactInlineImage? image) =>
        image is not null &&
        image.Data is { Length: > 0 } &&
        image.ContentType is "image/png" or "image/jpeg" or "image/webp";

    [GeneratedRegex(@"(?<tag><[^<>""]*(?:""[^""]*""[^<>""]*)*>)|(?<token>KCMIMG[0-9A-F]{32}X\d+END)", RegexOptions.None, matchTimeoutMilliseconds: 1000)]
    private static partial Regex TagOrPlaceholderRegex();

    [GeneratedRegex(@"<span\s+style\s*=\s*[""'][^""']*color\s*:[^""']*[""']\s*>", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 200)]
    private static partial Regex ColorSpanOpenRegex();

    [GeneratedRegex(@"</span>", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 200)]
    private static partial Regex ColorSpanCloseRegex();

    [GeneratedRegex(@"@(?:cols|rows)=\d+:", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 200)]
    private static partial Regex MergedCellMarkerRegex();

    [GeneratedRegex(@"\$\$(?:chart|uml)\s*\n(?<body>[\s\S]*?)\n\$\$", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 200)]
    private static partial Regex DollarBlockRegex();

    [GeneratedRegex(@"^```(?:chart|uml)\b", RegexOptions.IgnoreCase | RegexOptions.Multiline, matchTimeoutMilliseconds: 200)]
    private static partial Regex FencedSpecialBlockRegex();

    [GeneratedRegex(@"!\[(?<alt>[^\]]*)\]\((?<url>[^)]+)\)", RegexOptions.None, matchTimeoutMilliseconds: 200)]
    private static partial Regex MarkdownImageRegex();

    [GeneratedRegex(@"^kcm-image:(?<index>[1-9]\d*)$", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 100)]
    private static partial Regex InternalImageRefRegex();

    [GeneratedRegex(@"<input[^>]*type=[""']checkbox[""'][^>]*checked[^>]*>", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 200)]
    private static partial Regex CheckedCheckboxRegex();

    [GeneratedRegex(@"<input[^>]*type=[""']checkbox[""'][^>]*>", RegexOptions.IgnoreCase, matchTimeoutMilliseconds: 200)]
    private static partial Regex UncheckedCheckboxRegex();

    [GeneratedRegex(@"([\[\]*_~])\1{4,}", RegexOptions.None, matchTimeoutMilliseconds: 200)]
    private static partial Regex ExcessiveDelimiterRegex();
}
