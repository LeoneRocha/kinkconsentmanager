using System.Text;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;

namespace KinkConsentManager.Core.Infrastructure.Terms;

/// <summary>
/// Lê os Termos de Uso e a Política de Privacidade vigentes (<c>LegalDocuments/&lt;doc&gt;.&lt;idioma&gt;.md</c>, embutidos no assembly e
/// gerados do frontend), monta o documento único de cada idioma e o comprime uma só vez, com a definição de compressão do sistema.
/// A Política é tratada como "apresentada/vigente no momento do aceite", nunca como "aceita".
/// </summary>
public sealed class LegalDocumentCatalog : ILegalDocumentCatalog
{
    private const string Prefix = "LegalDocuments/";
    private const string Extension = ".md";
    private const string TermsName = "terms";
    private const string PrivacyName = "privacy";

    /// <summary>Separador entre os Termos e a Política no documento único.</summary>
    public const string DocumentSeparator = "\n\n---\n\n";

    private readonly ICompressionService _compression;
    private readonly ApplicationCompressionOptions _options;
    private readonly Lazy<IReadOnlyDictionary<string, LegalDocumentPackage>> _packages;

    /// <summary>Inicializa uma nova instância de <see cref="LegalDocumentCatalog"/>.</summary>
    /// <param name="compression">Serviço de compressão do SDK.</param>
    /// <param name="options">Definição única de compressão da aplicação.</param>
    public LegalDocumentCatalog(ICompressionService compression, IOptions<ApplicationCompressionOptions> options)
    {
        _compression = compression ?? throw new ArgumentNullException(nameof(compression));
        _options = options?.Value ?? new ApplicationCompressionOptions();
        _packages = new Lazy<IReadOnlyDictionary<string, LegalDocumentPackage>>(Build);
    }

    /// <inheritdoc />
    public LegalDocumentPackage? Get(string? language)
    {
        var normalized = TermsLanguages.Normalize(language);
        return normalized is not null && _packages.Value.TryGetValue(normalized, out var package) ? package : null;
    }

    /// <inheritdoc />
    public void Validate() => _ = _packages.Value;

    /// <summary>Texto do documento único de um idioma (Termos + Política, LF), sem compressão.</summary>
    /// <param name="language">Idioma canônico.</param>
    /// <exception cref="InvalidOperationException">Falta algum arquivo embutido do idioma.</exception>
    public static string LoadPlainText(string language)
    {
        var terms = ReadResource(TermsName, language);
        var privacy = ReadResource(PrivacyName, language);
        return terms.TrimEnd('\n') + DocumentSeparator + privacy;
    }


    private Dictionary<string, LegalDocumentPackage> Build()
    {
        EnsureAllResourcesPresent();
        var result = new Dictionary<string, LegalDocumentPackage>(StringComparer.Ordinal);
        var algorithm = _options.IsEnabled ? _options.Algorithm : ECompressionType.None;
        foreach (var language in TermsLanguages.Supported)
        {
            var text = LoadPlainText(language);
            var plain = Encoding.UTF8.GetBytes(text);
            var stored = algorithm == ECompressionType.None
                ? plain
                : _compression.Compress(plain, algorithm, _options.Level);
            result[language] = new LegalDocumentPackage(language, text, TermsContentCanonicalizer.ComputeTextSha256Hex(text), stored, algorithm);
        }

        return result;
    }

    private static void EnsureAllResourcesPresent()
    {
        var available = typeof(LegalDocumentCatalog).Assembly.GetManifestResourceNames().ToHashSet(StringComparer.Ordinal);
        var missing = TermsLanguages.Supported
            .SelectMany(language => new[] { TermsName, PrivacyName }.Select(doc => ResourceName(doc, language)))
            .Where(name => !available.Contains(name))
            .ToList();
        if (missing.Count > 0)
        {
            throw new InvalidOperationException(
                "Embedded legal documents are missing: " + string.Join(", ", missing) +
                ". Run 'npm run legal:docs' in the frontend folder and rebuild the backend.");
        }
    }

    private static string ResourceName(string document, string language) => $"{Prefix}{document}.{language}{Extension}";

    private static string ReadResource(string document, string language)
    {
        var name = ResourceName(document, language);
        var assembly = typeof(LegalDocumentCatalog).Assembly;
        using var stream = assembly.GetManifestResourceStream(name)
            ?? throw new InvalidOperationException($"Embedded legal document '{name}' is missing.");
        using var reader = new StreamReader(stream, new UTF8Encoding(false));
        // Normaliza o fim de linha: o hash não pode depender de autocrlf nem do sistema que gerou o arquivo.
        return reader.ReadToEnd().Replace("\r\n", "\n", StringComparison.Ordinal);
    }
}
