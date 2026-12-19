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
    private readonly ITermsSnapshotCatalog? _catalog;

    /// <summary>Inicializa uma nova instância de <see cref="TermsDocumentService"/>.</summary>
    /// <param name="repository">Repositório do texto versionado.</param>
    /// <param name="compression">Serviço de compressão do SDK.</param>
    /// <param name="logger">Logger transversal (nunca recebe o texto dos Termos).</param>
    /// <param name="catalog">Cópias embutidas, usadas como evidência quando o banco não tem a linha ou falha (opcional).</param>
    public TermsDocumentService(
        ITermsDocumentVersionRepository repository,
        ICompressionService compression,
        IAppLogger logger,
        ITermsSnapshotCatalog? catalog = null)
    {
        _repository = repository ?? throw new ArgumentNullException(nameof(repository));
        _compression = compression ?? throw new ArgumentNullException(nameof(compression));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
        _catalog = catalog;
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
        var normalized = TermsLanguages.Normalize(language);
        if (normalized is null || version == TermsConsentVersionType.None)
        {
            return null;
        }

        // O texto embutido é o que a tela exibe; o banco é só a cópia guardada.
        var embedded = FindEmbedded(version, normalized);
        TermsDocumentVersion? row = null;
        try
        {
            row = await _repository.GetAsync(TermsConsentType.TermsOfUse, version, normalized, cancellationToken);
        }
        catch (OperationCanceledException)
        {
            throw;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "Terms evidence lookup failed for version {Version} and language {Language}; using the embedded snapshot when available.",
                version,
                normalized);
        }

        if (embedded is null)
        {
            return row is null ? null : new TermsAcceptanceEvidence(row.Language, row.ContentSha256, row.PublishedAtUtc);
        }

        var embeddedHash = TermsContentCanonicalizer.ComputeSha256Hex(embedded.Json);
        var published = TermsVersions.GetPublishedAtUtc(version);
        if (row is null)
        {
            _logger.LogWarning(
                "Terms text for version {Version} and language {Language} is not stored; evidence uses the embedded snapshot.",
                version,
                normalized);
        }
        else if (!string.Equals(row.ContentSha256, embeddedHash, StringComparison.OrdinalIgnoreCase))
        {
            // Nunca sobrescreve o banco; a evidência usa o hash do texto exibido (embutido).
            _logger.LogError(
                "Stored terms hash differs from the embedded snapshot for version {Version} and language {Language}; evidence uses the embedded hash.",
                version,
                normalized);
        }

        return new TermsAcceptanceEvidence(normalized, embeddedHash, published);
    }

    private TermsSnapshot? FindEmbedded(TermsConsentVersionType version, string language) =>
        _catalog?.GetSnapshots().FirstOrDefault(s => s.ConsentVersion == version && s.Language == language);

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
