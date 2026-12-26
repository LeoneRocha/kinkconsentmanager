namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>Arquivo bruto de imagem recebido via multipart antes de validação e recriação.</summary>
/// <param name="Index">Índice 1-based correspondente à referência <c>kcm-image:&lt;index&gt;</c>.</param>
/// <param name="AltText">Texto alternativo associado no Markdown.</param>
/// <param name="Data">Bytes brutos lidos da requisição (limitados em memória).</param>
public sealed record ContactRawImage(int Index, string AltText, byte[] Data);

/// <summary>Imagem validada e recriada a partir dos pixels em memória, sem metadados originais.</summary>
/// <param name="Index">Índice 1-based correspondente à referência <c>kcm-image:&lt;index&gt;</c>.</param>
/// <param name="AltText">Texto alternativo associado no Markdown.</param>
/// <param name="ContentType">MIME canônico (<c>image/png</c>, <c>image/jpeg</c> ou <c>image/webp</c>).</param>
/// <param name="Data">Bytes recriados sem EXIF/metadados/trailing bytes.</param>
public sealed record ContactProcessedImage(
    int Index,
    string AltText,
    string ContentType,
    byte[] Data);

/// <summary>Motivo categórico de erro no processamento de imagens.</summary>
public enum ContactImageProcessingError
{
    /// <summary>Nenhuma falha.</summary>
    None = 0,

    /// <summary>Recurso de imagens desabilitado na API.</summary>
    Disabled = 1,

    /// <summary>Quantidade ou soma total acima do limite permitido.</summary>
    LimitExceeded = 2,

    /// <summary>Tipo, conteúdo, dimensão, animação ou timeout inválido.</summary>
    Invalid = 3
}

/// <summary>Resultado da validação e recriação das imagens de um envio.</summary>
public sealed record ContactImageProcessingResult
{
    /// <summary>Indica sucesso total (nenhuma imagem inválida).</summary>
    public required bool Success { get; init; }

    /// <summary>Tipo de erro quando <see cref="Success"/> é falso.</summary>
    public ContactImageProcessingError Error { get; init; }

    /// <summary>Imagens recriadas e prontas para armazenamento.</summary>
    public IReadOnlyList<ContactProcessedImage> Images { get; init; } = [];
}

/// <summary>
/// Valida magic bytes, dimensões, quadro único e recria imagens PNG/JPEG/WebP sem metadados
/// com limite de concorrência e timeout.
/// </summary>
public interface IContactImageProcessor
{
    /// <summary>Valida e recria todas as imagens recebidas em um envio de contato.</summary>
    /// <param name="images">Lista de imagens brutas.</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    /// <returns>Resultado com imagens recriadas ou erro categórico.</returns>
    Task<ContactImageProcessingResult> ValidateAndReencodeAsync(
        IReadOnlyList<ContactRawImage> images,
        CancellationToken cancellationToken = default);
}
