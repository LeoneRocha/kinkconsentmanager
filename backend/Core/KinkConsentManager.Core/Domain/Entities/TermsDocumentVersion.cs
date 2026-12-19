using KinkConsentManager.Core.Domain.Enums;
using SmartCoreHub.Core.SDK.Domain.Entities.Common;
using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Entities;

/// <summary>
/// Texto integral e imutável de uma versão dos Termos de Uso em um idioma, guardado uma única vez para servir de prova
/// do que foi aceito. Sem vínculo com usuário: o aceite aponta para ele por versão, idioma e hash.
/// </summary>
public class TermsDocumentVersion : LongEntityBase
{
    /// <summary>Categoria do documento (ex.: <see cref="TermsConsentType.TermsOfUse"/>).</summary>
    public TermsConsentType ConsentType { get; set; } = TermsConsentType.TermsOfUse;

    /// <summary>Versão do documento.</summary>
    public TermsConsentVersionType ConsentVersion { get; set; } = TermsConsentVersionType.V1_0_0;

    /// <summary>Idioma do texto (<c>pt-BR</c>, <c>en-US</c> ou <c>es-ES</c>).</summary>
    public string Language { get; set; } = string.Empty;

    /// <summary>Data de publicação da versão (UTC). Nula enquanto não houver fonte confiável.</summary>
    public DateTime? PublishedAtUtc { get; set; }

    /// <summary>SHA-256 (hex minúsculo) do texto canônico descomprimido.</summary>
    public string ContentSha256 { get; set; } = string.Empty;

    /// <summary>Texto canônico (UTF-8) comprimido com <see cref="CompressionAlgorithm"/>.</summary>
    public byte[] ContentCompressed { get; set; } = [];

    /// <summary>Algoritmo usado nesta linha; a leitura usa este valor, nunca o algoritmo global atual.</summary>
    public ECompressionType CompressionAlgorithm { get; set; } = ECompressionType.None;

    /// <summary>Tamanho, em bytes, do texto canônico descomprimido.</summary>
    public int ContentLength { get; set; }
}
