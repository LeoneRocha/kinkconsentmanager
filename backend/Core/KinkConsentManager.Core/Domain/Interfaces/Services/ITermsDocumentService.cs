using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>Consulta o texto versionado dos Termos de Uso guardado na base (somente leitura).</summary>
public interface ITermsDocumentService
{
    /// <summary>
    /// Obtém o texto canônico e o hash de uma versão e idioma. Descomprime com o algoritmo gravado na linha e
    /// confere o resultado contra o hash gravado.
    /// </summary>
    /// <param name="version">Versão dos Termos.</param>
    /// <param name="language">Idioma (<c>pt-BR</c>, <c>en-US</c> ou <c>es-ES</c>).</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    /// <returns>O documento, ou <see langword="null"/> quando o idioma não é suportado ou o texto não está gravado.</returns>
    /// <exception cref="InvalidDataException">O texto descomprimido não confere com o hash gravado.</exception>
    Task<TermsDocument?> GetAsync(
        TermsConsentVersionType version,
        string? language,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Resolve idioma, hash e data de publicação para gravar junto do aceite, sem descomprimir o texto.
    /// Nunca presume idioma e nunca falha o aceite.
    /// </summary>
    /// <param name="version">Versão aceita.</param>
    /// <param name="language">Idioma informado pelo cliente (opcional).</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    /// <returns><see langword="null"/> quando o idioma é ausente, não suportado ou o texto não está gravado.</returns>
    Task<TermsAcceptanceEvidence?> ResolveEvidenceAsync(
        TermsConsentVersionType version,
        string? language,
        CancellationToken cancellationToken = default);
}
