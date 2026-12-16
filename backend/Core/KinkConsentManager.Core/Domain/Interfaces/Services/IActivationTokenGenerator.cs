namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Gera tokens opacos de ativação de conta e calcula o hash SHA-256 persistido.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.4 token opaco; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security.IOpaqueTokenGenerator). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IActivationTokenGenerator
{
    /// <summary>Gera um token criptográfico (Base64URL sem padding) e o respectivo hash SHA-256 hexadecimal.</summary>
    (string RawToken, string TokenHash) Generate();

    /// <summary>Calcula o hash SHA-256 hexadecimal do token cru informado.</summary>
    /// <param name="rawToken">Token em texto cru.</param>
    string ComputeHash(string rawToken);
}
