using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>Texto de uma versão dos Termos, já descomprimido e conferido contra o hash gravado.</summary>
/// <param name="ConsentVersion">Versão do documento.</param>
/// <param name="Language">Idioma do texto.</param>
/// <param name="CanonicalText">Texto canônico (JSON compacto).</param>
/// <param name="ContentSha256">SHA-256 hexadecimal do texto canônico.</param>
/// <param name="PublishedAtUtc">Data de publicação, quando conhecida.</param>
public sealed record TermsDocument(
    TermsConsentVersionType ConsentVersion,
    string Language,
    string CanonicalText,
    string ContentSha256,
    DateTime? PublishedAtUtc);

/// <summary>Prova de qual texto foi aceito (idioma, hash e data de publicação), gravada junto do aceite.</summary>
/// <param name="Language">Idioma do texto aceito.</param>
/// <param name="ContentSha256">SHA-256 do texto aceito.</param>
/// <param name="PublishedAtUtc">Data de publicação, quando conhecida.</param>
public sealed record TermsAcceptanceEvidence(string Language, string ContentSha256, DateTime? PublishedAtUtc);

/// <summary>Cópia dos Termos embutida no assembly (um arquivo por versão e idioma).</summary>
/// <param name="ConsentVersion">Versão do documento.</param>
/// <param name="Language">Idioma do texto.</param>
/// <param name="Json">Conteúdo bruto do arquivo.</param>
public sealed record TermsSnapshot(TermsConsentVersionType ConsentVersion, string Language, string Json);

/// <summary>
/// Falha de carga: já existe texto gravado para a versão e o idioma com hash diferente do embutido.
/// O texto gravado nunca é sobrescrito. A mensagem não traz o texto dos Termos.
/// </summary>
public sealed class TermsDocumentConflictException : InvalidOperationException
{
    /// <summary>Cria a exceção com a descrição do conflito.</summary>
    /// <param name="message">Mensagem sem texto dos Termos.</param>
    public TermsDocumentConflictException(string message) : base(message)
    {
    }
}
