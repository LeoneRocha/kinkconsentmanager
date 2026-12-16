namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Seção <c>KcmCrypto</c>: pepper e KEK versionados (base64, mínimo 32 bytes). Não confundir com
/// <c>DataProtection:KeysPath</c> do ASP.NET. Valores reais nunca vão para o Git: usar user-secrets/App Settings
/// (ex.: <c>KcmCrypto__Pepper__Keys__1</c>).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.1 key ring versionado; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security.CryptoKeyRingOptions). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class KcmCryptoOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "KcmCrypto";

    /// <summary>Implementação do provedor: <c>Configuration</c> (padrão) ou, no futuro, <c>AzureKeyVault</c>.</summary>
    public string Provider { get; set; } = "Configuration";

    /// <summary>Chaves do pepper (HMAC de identificadores).</summary>
    public KcmKeyRingOptions Pepper { get; set; } = new();

    /// <summary>Chaves da KEK (embrulho das DEKs).</summary>
    public KcmKeyRingOptions Kek { get; set; } = new();
}

/// <summary>Anel de chaves versionado.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.1 key ring versionado; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security.CryptoKeyRingOptions). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed class KcmKeyRingOptions
{
    /// <summary>Versão usada em novas gravações.</summary>
    public int CurrentVersion { get; set; }

    /// <summary>Material por versão (chave = número da versão; valor = base64 de ao menos 32 bytes).</summary>
    public Dictionary<string, string> Keys { get; set; } = new(StringComparer.Ordinal);
}
