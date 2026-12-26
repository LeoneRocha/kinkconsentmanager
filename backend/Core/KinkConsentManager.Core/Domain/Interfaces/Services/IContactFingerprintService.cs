using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Calcula hashes HMAC com pepper versionado para origem (IP normalizado) e conteúdo normalizado
/// do formulário de contato, sem persistir ou registrar dados em claro.
/// </summary>
public interface IContactFingerprintService
{
    /// <summary>Normaliza o endereço IP (IPv4 mapeado e IPv6 /64) e calcula o HMAC de origem.</summary>
    /// <param name="ipAddress">Endereço IP informado pela conexão/proxy confiável.</param>
    /// <returns>Hash hexadecimal da origem.</returns>
    string ComputeOriginHash(string? ipAddress);

    /// <summary>Retorna um prefixo curto do hash de origem para correlação segura em e-mail e logs.</summary>
    /// <param name="originHash">Hash hexadecimal completo da origem.</param>
    /// <returns>Primeiros 12 caracteres do hash.</returns>
    string ComputeOriginShortHash(string originHash);

    /// <summary>
    /// Normaliza categoria, assunto e descrição (NFKC, minúsculas, sem caracteres invisíveis e espaços colapsados)
    /// e calcula o HMAC de conteúdo. Nome e e-mail não entram no cálculo.
    /// </summary>
    /// <param name="category">Categoria selecionada.</param>
    /// <param name="subject">Assunto informado.</param>
    /// <param name="descriptionMarkdown">Descrição em Markdown informada.</param>
    /// <returns>Hash hexadecimal do conteúdo.</returns>
    string ComputeContentHash(ContactSupportCategory category, string subject, string descriptionMarkdown);
}
