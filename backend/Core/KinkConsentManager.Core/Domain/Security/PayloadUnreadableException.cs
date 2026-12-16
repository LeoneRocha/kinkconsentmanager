namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Exceção controlada lançada quando um payload protegido não pode ser decifrado ou descomprimido.
/// Nunca inclui conteúdo sensível na mensagem.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.2 envelope encryption; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class PayloadUnreadableException : Exception
{
    /// <summary>Inicializa uma nova instância de <see cref="PayloadUnreadableException"/>.</summary>
    public PayloadUnreadableException(string message, Exception? innerException = null)
        : base(message, innerException)
    {
    }
}
