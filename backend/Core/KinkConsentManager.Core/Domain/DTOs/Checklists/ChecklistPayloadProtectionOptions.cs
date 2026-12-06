using SmartCoreHub.Core.SDK.Domain.Enums;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>
/// Opções modulares de configuração para compressão e criptografia em repouso do JSON de respostas do checklist
/// na coluna <c>AnswersJson</c> de <c>kink_consent.UserKinkCheclists</c>.
/// </summary>
public sealed class ChecklistPayloadProtectionOptions
{
    /// <summary>
    /// Nome da seção de configuração no <c>appsettings.json</c>.
    /// </summary>
    public const string SectionName = "ChecklistProtection";

    /// <summary>
    /// Habilita ou desabilita a compressão do JSON antes do armazenamento (padrão: <c>true</c>).
    /// Algoritmo e nível vêm da definição única <c>Compression</c> (<see cref="KinkConsentManager.Core.Domain.DTOs.Compression.ApplicationCompressionOptions"/>).
    /// </summary>
    public bool EnableCompress { get; set; } = true;

    /// <summary>
    /// Habilita ou desabilita a criptografia do payload antes do armazenamento (padrão: <c>true</c>).
    /// </summary>
    public bool EnableCryptography { get; set; } = true;

    /// <summary>
    /// Algoritmo de criptografia do <c>SmartCoreHub.Core.SDK</c> utilizado para cifrar o payload (padrão: <see cref="ECryptoServiceType.AesGcm"/>).
    /// </summary>
    public ECryptoServiceType CryptoAlgorithm { get; set; } = ECryptoServiceType.AesGcm;
}
