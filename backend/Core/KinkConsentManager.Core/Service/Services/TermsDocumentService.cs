using System.Text;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>Leitura do texto versionado dos Termos (<see cref="ITermsDocumentService"/>).</summary>
public sealed class TermsDocumentService : ITermsDocumentService
{
    private readonly ITermsDocumentVersionRepository _repository;
    private readonly ICompressionService _compression;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="TermsDocumentService"/>.</summary>
    /// <param name="repository">Repositório do texto versionado.</param>
    /// <param name="compression">Serviço de compressão do SDK.</param>
    /// <param name="logger">Logger transversal (nunca recebe o texto dos Termos).</param>
    public TermsDocumentService(
        ITermsDocumentVersionRepository repository,
        ICompressionService compression,
        IAppLogger logger)
    {
        _repository = repository ?? throw new ArgumentNullException(nameof(repository));
        _compression = compression ?? throw new ArgumentNullException(nameof(compression));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <inheritdoc />
    public async Task<TermsDocument?> GetAsync(
        TermsConsentVersionType version,
        string? language,
        CancellationToken cancellationToken = default)
    {
        var row = await FindAsync(version, language, cancellationToken);
        if (row is null)
        {
            return null;
        }

        var text = Decompress(row);
        if (!string.Equals(TermsContentCanonicalizer.ComputeSha256Hex(text), row.ContentSha256, StringComparison.Ordinal))
        {
            throw new InvalidDataException(
                $"Stored terms content does not match its SHA-256 (version {version}, language {row.Language}).");
        }

        return new TermsDocument(row.ConsentVersion, row.Language, text, row.ContentSha256, row.PublishedAtUtc);
    }

    /// <inheritdoc />
    public async Task<TermsAcceptanceEvidence?> ResolveEvidenceAsync(
        TermsConsentVersionType version,
        string? language,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var row = await FindAsync(version, language, cancellationToken);
            return row is null
                ? null
                : new TermsAcceptanceEvidence(row.Language, row.ContentSha256, row.PublishedAtUtc);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            // O aceite não pode ser recusado por falha na prova do texto: grava idioma e hash nulos.
            _logger.LogWarning(ex, "Terms evidence lookup failed; acceptance will be stored without language and hash.");
            return null;
        }
    }

    private async Task<TermsDocumentVersion?> FindAsync(
        TermsConsentVersionType version,
        string? language,
        CancellationToken cancellationToken)
    {
        var normalized = TermsLanguages.Normalize(language);
        if (normalized is null || version == TermsConsentVersionType.None)
        {
            return null;
        }

        return await _repository.GetAsync(TermsConsentType.TermsOfUse, version, normalized, cancellationToken);
    }

    private string Decompress(TermsDocumentVersion row)
    {
        // O algoritmo vem da linha, não da configuração global atual.
        var bytes = row.CompressionAlgorithm == ECompressionType.None
            ? row.ContentCompressed
            : _compression.Decompress(row.ContentCompressed, row.CompressionAlgorithm);
        return Encoding.UTF8.GetString(bytes);
    }
}
