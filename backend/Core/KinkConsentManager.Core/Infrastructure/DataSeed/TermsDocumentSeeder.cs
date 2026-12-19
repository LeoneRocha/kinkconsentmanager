using System.Text;
using KinkConsentManager.Core.Domain.DTOs.Compression;
using KinkConsentManager.Core.Domain.Entities;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SmartCoreHub.Core.SDK.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Compression;

namespace KinkConsentManager.Core.Infrastructure.DataSeed;

/// <summary>
/// Carga inicial idempotente do texto dos Termos: insere o que falta e nunca sobrescreve.
/// Se já existir texto da mesma versão e idioma com hash diferente, falha com <see cref="TermsDocumentConflictException"/>.
/// </summary>
public sealed class TermsDocumentSeeder
{
    private readonly ITermsSnapshotCatalog _catalog;
    private readonly ITermsDocumentVersionRepository _repository;
    private readonly ICompressionService _compression;
    private readonly ApplicationCompressionOptions _compressionOptions;
    private readonly IAppLogger _logger;

    /// <summary>Inicializa uma nova instância de <see cref="TermsDocumentSeeder"/>.</summary>
    /// <param name="catalog">Cópias embutidas.</param>
    /// <param name="repository">Repositório do texto versionado.</param>
    /// <param name="compression">Serviço de compressão do SDK.</param>
    /// <param name="compressionOptions">Definição de compressão aplicada às novas linhas.</param>
    /// <param name="logger">Logger transversal (nunca recebe o texto dos Termos).</param>
    public TermsDocumentSeeder(
        ITermsSnapshotCatalog catalog,
        ITermsDocumentVersionRepository repository,
        ICompressionService compression,
        IOptions<ApplicationCompressionOptions> compressionOptions,
        IAppLogger logger)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
        _repository = repository ?? throw new ArgumentNullException(nameof(repository));
        _compression = compression ?? throw new ArgumentNullException(nameof(compression));
        _compressionOptions = compressionOptions?.Value ?? new ApplicationCompressionOptions();
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    /// <summary>Insere as cópias que ainda não existem. Devolve quantas linhas novas foram gravadas.</summary>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    /// <exception cref="TermsDocumentConflictException">Existe texto gravado com hash diferente do embutido.</exception>
    public async Task<int> SeedAsync(CancellationToken cancellationToken = default)
    {
        var inserted = 0;
        foreach (var snapshot in _catalog.GetSnapshots())
        {
            var canonical = TermsContentCanonicalizer.Canonicalize(snapshot.Json);
            var hash = TermsContentCanonicalizer.ComputeSha256Hex(canonical);

            var existing = await _repository.GetAsync(
                TermsConsentType.TermsOfUse, snapshot.ConsentVersion, snapshot.Language, cancellationToken);
            if (existing is not null)
            {
                EnsureSameHash(existing, hash);
                continue;
            }

            if (await TryInsertAsync(snapshot, canonical, hash, cancellationToken))
            {
                inserted++;
            }
        }

        _logger.LogInfo("Terms documents seed finished. Inserted {Inserted} new rows.", inserted);
        return inserted;
    }

    private async Task<bool> TryInsertAsync(
        TermsSnapshot snapshot,
        string canonical,
        string hash,
        CancellationToken cancellationToken)
    {
        var plain = Encoding.UTF8.GetBytes(canonical);
        var algorithm = _compressionOptions.IsEnabled ? _compressionOptions.Algorithm : ECompressionType.None;
        var stored = algorithm == ECompressionType.None
            ? plain
            : _compression.Compress(plain, algorithm, _compressionOptions.Level);

        var now = DateTime.UtcNow;
        var row = new TermsDocumentVersion
        {
            ConsentType = TermsConsentType.TermsOfUse,
            ConsentVersion = snapshot.ConsentVersion,
            Language = snapshot.Language,
            PublishedAtUtc = TermsVersions.GetPublishedAtUtc(snapshot.ConsentVersion),
            ContentSha256 = hash,
            ContentCompressed = stored,
            CompressionAlgorithm = algorithm,
            ContentLength = plain.Length,
            CreatedAt = now,
            UpdatedAt = now,
            IsActive = true
        };

        try
        {
            await _repository.AddAsync(row, cancellationToken);
            return true;
        }
        catch (DbUpdateException)
        {
            _repository.Detach(row);
            // Carga simultânea em outra instância: se a linha agora existe com o mesmo hash, está feito.
            var concurrent = await _repository.GetAsync(
                TermsConsentType.TermsOfUse, snapshot.ConsentVersion, snapshot.Language, cancellationToken);
            if (concurrent is null)
            {
                throw;
            }

            EnsureSameHash(concurrent, hash);
            return false;
        }
    }

    private static void EnsureSameHash(TermsDocumentVersion existing, string expectedHash)
    {
        if (!string.Equals(existing.ContentSha256, expectedHash, StringComparison.OrdinalIgnoreCase))
        {
            throw new TermsDocumentConflictException(
                $"Terms document {existing.ConsentType} {existing.ConsentVersion} ({existing.Language}) is already stored " +
                $"with SHA-256 {existing.ContentSha256}, but the embedded copy has {expectedHash}. " +
                "Stored text is never overwritten: publish a new version instead of editing an existing one.");
        }
    }
}
