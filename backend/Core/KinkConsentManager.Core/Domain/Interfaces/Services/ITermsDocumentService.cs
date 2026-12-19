using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Evidência do que foi apresentado no aceite dos Termos (documento único Termos + Política vigentes) e leitura interna dele.
/// Sem endpoint: nenhum DTO, resposta ou log expõe o conteúdo.
/// </summary>
public interface ITermsDocumentService
{
    /// <summary>
    /// Resolve idioma, hash, data de publicação e conteúdo comprimido para gravar na linha do aceite.
    /// Nunca presume idioma e nunca falha o aceite.
    /// </summary>
    /// <param name="version">Versão aceita.</param>
    /// <param name="language">Idioma informado pelo cliente (opcional).</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    /// <returns>
    /// <see langword="null"/> quando o idioma é ausente ou inválido, ou quando a versão não é a que os documentos embutidos
    /// representam (<see cref="TermsVersions.Latest"/>): só existe o texto vigente.
    /// </returns>
    Task<TermsAcceptanceEvidence?> ResolveEvidenceAsync(
        TermsConsentVersionType version,
        string? language,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Lê o texto gravado em um aceite: descomprime pelo algoritmo da linha e confere o hash gravado.
    /// </summary>
    /// <param name="acceptedTermId">Identificador do aceite (vigente ou arquivado).</param>
    /// <param name="cancellationToken">Token de cancelamento assíncrono.</param>
    /// <returns>O texto Markdown, ou <see langword="null"/> quando a linha não existe ou não tem conteúdo (linhas antigas).</returns>
    /// <exception cref="InvalidDataException">O texto descomprimido não confere com o hash gravado.</exception>
    Task<string?> ReadAcceptedContentAsync(long acceptedTermId, CancellationToken cancellationToken = default);
}
