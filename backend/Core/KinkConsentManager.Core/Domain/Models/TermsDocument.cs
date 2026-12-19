using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models;

/// <summary>Prova de qual texto foi aceito (idioma, hash e data de publicação), gravada junto do aceite.</summary>
/// <param name="Language">Idioma do texto aceito.</param>
/// <param name="ContentSha256">SHA-256 do documento gravado na linha.</param>
/// <param name="ContentCompressed">Documento (Termos + Política vigentes) comprimido, a gravar na linha; nulo nos testes sem conteúdo.</param>
/// <param name="Compression">Algoritmo de <paramref name="ContentCompressed"/>.</param>
/// <param name="PublishedAtUtc">Data de publicação, quando conhecida.</param>
public sealed record TermsAcceptanceEvidence(
    string Language,
    string ContentSha256,
    DateTime? PublishedAtUtc,
    byte[]? ContentCompressed = null,
    SmartCoreHub.Core.SDK.Domain.Enums.ECompressionType? Compression = null);

/// <summary>Cópia dos Termos embutida no assembly (um arquivo por versão e idioma).</summary>
/// <param name="ConsentVersion">Versão do documento.</param>
/// <param name="Language">Idioma do texto.</param>
/// <param name="Json">Conteúdo bruto do arquivo.</param>
public sealed record TermsSnapshot(TermsConsentVersionType ConsentVersion, string Language, string Json);

/// <summary>Documento único (Termos + Política vigentes) de um idioma, já comprimido para gravar na linha do aceite.</summary>
/// <param name="Language">Idioma do documento.</param>
/// <param name="PlainText">Texto Markdown (LF), usado só em memória e nos testes.</param>
/// <param name="ContentSha256">SHA-256 hexadecimal do texto descomprimido (UTF-8).</param>
/// <param name="Compressed">Texto comprimido (ou o texto puro quando a compressão está desligada).</param>
/// <param name="Compression">Algoritmo usado em <paramref name="Compressed"/>.</param>
public sealed record LegalDocumentPackage(
    string Language,
    string PlainText,
    string ContentSha256,
    byte[] Compressed,
    SmartCoreHub.Core.SDK.Domain.Enums.ECompressionType Compression);
