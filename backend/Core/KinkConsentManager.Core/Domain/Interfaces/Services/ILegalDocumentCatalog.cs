using KinkConsentManager.Core.Domain.Models;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Documento único (Termos de Uso + Política de Privacidade vigentes) por idioma, montado e comprimido uma só vez em memória.
/// A Política é tratada como "apresentada/vigente no momento do aceite", nunca como "aceita".
/// </summary>
public interface ILegalDocumentCatalog
{
    /// <summary>Obtém o documento do idioma (canônico: <c>pt-BR</c>, <c>en-US</c> ou <c>es-ES</c>).</summary>
    /// <param name="language">Idioma informado (a grafia é normalizada).</param>
    /// <returns>O documento, ou <see langword="null"/> quando o idioma é ausente ou inválido (nunca se presume o idioma).</returns>
    LegalDocumentPackage? Get(string? language);

    /// <summary>Carrega todos os documentos; falha com mensagem clara se faltar algum dos 6 arquivos embutidos.</summary>
    /// <exception cref="InvalidOperationException">Falta algum arquivo <c>.md</c> embutido.</exception>
    void Validate();
}
