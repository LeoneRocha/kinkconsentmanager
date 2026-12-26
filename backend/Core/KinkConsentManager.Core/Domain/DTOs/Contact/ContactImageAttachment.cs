namespace KinkConsentManager.Core.Domain.DTOs.Contact;

/// <summary>Imagem já validada e recriada (sem metadados) para armazenamento e geração de link assinado.</summary>
public sealed record ContactImageAttachment
{
    /// <summary>Índice 1-based correspondente à referência <c>kcm-image:&lt;index&gt;</c>.</summary>
    public required int Index { get; init; }

    /// <summary>Texto alternativo informado no Markdown.</summary>
    public required string AltText { get; init; }

    /// <summary>Tipo MIME canônico definido a partir do conteúdo recriado.</summary>
    public required string ContentType { get; init; }

    /// <summary>Conteúdo binário recriado sem metadados originais.</summary>
    public required byte[] Data { get; init; }
}
