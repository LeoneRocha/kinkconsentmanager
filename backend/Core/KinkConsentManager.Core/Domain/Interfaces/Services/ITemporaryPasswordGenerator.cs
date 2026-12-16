namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Gera senhas temporárias criptograficamente seguras compatíveis com a política do <c>PasswordValidator</c>.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.4 senha aleatória; nome colide com o ITemporaryPasswordGenerator do SDK; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security.IRandomPasswordGenerator). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface ITemporaryPasswordGenerator
{
    /// <summary>Gera uma senha temporária com o comprimento solicitado (mínimo efetivo de 8 caracteres).</summary>
    /// <param name="length">Comprimento desejado.</param>
    string Generate(int length);
}
