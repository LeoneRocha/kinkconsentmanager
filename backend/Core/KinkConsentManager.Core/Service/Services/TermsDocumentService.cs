using System.Text;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Evidência e leitura do conteúdo do aceite (<see cref="ITermsDocumentService"/>). A evidência vem do catálogo em memória
/// (comprimido uma só vez); a leitura descomprime pelo algoritmo gravado na linha e confere o hash.
/// </summary>
public sealed class TermsDocumentService : ITermsDocumentService
{
    private readonly ILegalDocumentCatalog _catalog;
    private readonly IUserKinkAcceptedTermRepository _acceptedTerms;
    private readonly ICompressionService _compression;

    /// <summary>Inicializa uma nova instância de <see cref="TermsDocumentService"/>.</summary>
    /// <param name="catalog">Catálogo dos documentos vigentes.</param>
    /// <param name="acceptedTerms">Repositório dos aceites.</param>
    /// <param name="compression">Serviço de compressão do SDK.</param>
    public TermsDocumentService(
        ILegalDocumentCatalog catalog,
        IUserKinkAcceptedTermRepository acceptedTerms,
        ICompressionService compression)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
        _acceptedTerms = acceptedTerms ?? throw new ArgumentNullException(nameof(acceptedTerms));
        _compression = compression ?? throw new ArgumentNullException(nameof(compression));
    }

    /// <inheritdoc />
    public Task<TermsAcceptanceEvidence?> ResolveEvidenceAsync(
        TermsConsentVersionType version,
        string? language,
        CancellationToken cancellationToken = default)
    {
        // Só existe o texto vigente: aceite de outra versão não recebe conteúdo (nunca se presume).
        var package = version == TermsVersions.Latest ? _catalog.Get(language) : null;
        TermsAcceptanceEvidence? evidence = package is null
            ? null
            : new TermsAcceptanceEvidence(
                package.Language,
                package.ContentSha256,
                TermsVersions.GetPublishedAtUtc(version),
                package.Compressed,
                package.Compression);
        return Task.FromResult(evidence);
    }

    /// <inheritdoc />
    public async Task<string?> ReadAcceptedContentAsync(long acceptedTermId, CancellationToken cancellationToken = default)
    {
        var term = await _acceptedTerms.GetWithContentAsync(acceptedTermId, cancellationToken);
        var content = term?.Content;
        if (term is null || content?.AcceptedContentCompressed is null || content.AcceptedContentCompression is null)
        {
            return null;
        }

        var algorithm = content.AcceptedContentCompression.Value;
        var bytes = algorithm == ECompressionType.None
            ? content.AcceptedContentCompressed
            : _compression.Decompress(content.AcceptedContentCompressed, algorithm);
        var text = Encoding.UTF8.GetString(bytes);

        if (!string.Equals(TermsContentCanonicalizer.ComputeTextSha256Hex(text), term.TermsContentSha256, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidDataException($"Stored accepted content does not match its SHA-256 (accepted term {acceptedTermId}).");
        }

        return text;
    }
}
