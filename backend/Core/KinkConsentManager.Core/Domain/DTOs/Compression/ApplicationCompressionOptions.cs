using System.IO.Compression;
using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Domain.DTOs.Compression;

/// <summary>
/// Definição única de compressão da aplicação (seção <c>Compression</c> do <c>appsettings.json</c>),
/// aplicada a todos os payloads comprimidos em repouso: <c>AnswersJson</c> do checklist,
/// <c>Metadata</c> do perfil e <c>ProfileSnapshotJson</c> do compartilhamento.
/// </summary>
/// <remarks>
/// Os payloads gravados não carregam o algoritmo utilizado; alterar <see cref="Algorithm"/> com dados
/// existentes exige migração, pois a leitura descomprime sempre com o algoritmo configurado.
/// </remarks>
public sealed class ApplicationCompressionOptions
{
    /// <summary>
    /// Nome da seção de configuração no <c>appsettings.json</c>.
    /// </summary>
    public const string SectionName = "Compression";

    /// <summary>
    /// Algoritmo de compressão do <c>SmartCoreHub.Core.SDK</c> (padrão: <see cref="ECompressionType.Zstd"/>).
    /// <see cref="ECompressionType.None"/> desliga a compressão em toda a aplicação.
    /// </summary>
    public ECompressionType Algorithm { get; set; } = ECompressionType.Zstd;

    /// <summary>
    /// Nível de compressão (padrão: <see cref="CompressionLevel.Optimal"/>).
    /// </summary>
    public CompressionLevel Level { get; set; } = CompressionLevel.Optimal;

    /// <summary>Indica se há algoritmo de compressão efetivo configurado.</summary>
    public bool IsEnabled => Algorithm != ECompressionType.None;
}
