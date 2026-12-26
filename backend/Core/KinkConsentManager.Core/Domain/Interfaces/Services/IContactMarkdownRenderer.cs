namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>Imagem já validada e recriada em memória para inclusão inline em base64 no e-mail.</summary>
/// <param name="ContentType">Tipo MIME estrito (<c>image/png</c>, <c>image/jpeg</c> ou <c>image/webp</c>).</param>
/// <param name="Data">Bytes da imagem recriada sem metadados originais.</param>
public sealed record ContactInlineImage(string ContentType, byte[] Data);

/// <summary>
/// Converte Markdown enviado pelo usuário em HTML seguro para corpo de e-mail,
/// sem permitir HTML bruto, scripts, estilos inline, atributos arbitrários, <c>data:</c> ou imagens remotas.
/// </summary>
public interface IContactMarkdownRenderer
{
    /// <summary>Renderiza o Markdown em HTML sanitizado para o e-mail de suporte.</summary>
    /// <param name="markdown">Texto em Markdown enviado pelo usuário.</param>
    /// <param name="inlineImagesByIndex">
    /// Mapa opcional de índice (1-based) para imagem validada/recriada em memória (<c>kcm-image:&lt;n&gt;</c>).
    /// As imagens são embutidas inline como <c>data:{contentType};base64,...</c> apenas <b>após</b> a sanitização.
    /// </param>
    /// <returns>HTML sanitizado pronto para inclusão no template de e-mail.</returns>
    string Render(string markdown, IReadOnlyDictionary<int, ContactInlineImage>? inlineImagesByIndex = null);
}
