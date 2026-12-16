namespace KinkConsentManager.Core.Domain.Security;

/// <summary>Tipo de material de chave gerenciado por <see cref="IVersionedKeyProvider"/>.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.1 key ring versionado; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public enum KeyKindType
{
    /// <summary>Segredo (pepper) usado em HMAC de identificadores (e-mail, <c>sub</c>, apelido).</summary>
    Pepper = 1,

    /// <summary>Chave de embrulho (KEK) das chaves de dados (DEK) por registro.</summary>
    Kek = 2,
}

/// <summary>Finalidades (domínio de separação HKDF) das chaves derivadas do pepper e da KEK.</summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.1 key ring versionado (manter as finalidades do KCM no consumidor); destino sugerido: SmartCoreHub.Core.SDK.Domain.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public static class KeyPurposes
{
    /// <summary>Hash do identificador imutável de provedores externos (<c>{provider}|{sub}</c>).</summary>
    public const string ExternalLogin = "external-login";

    /// <summary>Hash do e-mail normalizado.</summary>
    public const string Email = "email";

    /// <summary>Índice cego do apelido de login normalizado.</summary>
    public const string Login = "login";

    /// <summary>Embrulho/desembrulho de DEK pela KEK.</summary>
    public const string KekWrap = "kek-wrap";
}
