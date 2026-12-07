namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Mensagens do <see cref="ObsoleteAttribute"/> aplicado à cópia local do módulo de identidade externa,
/// já replicado no <c>SmartCoreHub.Core.SDK</c>. Remover junto com a cópia local.
/// </summary>
/// <remarks>
/// <see cref="DiagnosticId"/> está em <c>WarningsNotAsErrors</c> (<c>Directory.Build.props</c>): os usos aparecem como
/// aviso sem quebrar o build. Passo a passo: <c>docs/Features/AutenticacaoGoogle/GUIA_CONFIGURACAO_AZURE_E_MIGRACAO_SDK.md</c>.
/// </remarks>
public static class ExternalIdentitySdkMigration
{
    /// <summary>Id do diagnóstico emitido nos usos dos tipos obsoletos.</summary>
    public const string DiagnosticId = "KCMEXT001";

    /// <summary>Mensagem para os tipos de <c>Domain/Security/ExternalIdentity</c>.</summary>
    public const string DomainMessage =
        "Migrado para SmartCoreHub.Core.SDK: use o tipo de mesmo nome em SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity "
        + "e remova esta cópia local após atualizar o pacote SmartCoreHub.Core.SDK.";

    /// <summary>Mensagem para os tipos de <c>Infrastructure/Security/ExternalIdentity</c>.</summary>
    public const string InfrastructureMessage =
        "Migrado para SmartCoreHub.Core.SDK: use o tipo de mesmo nome em SmartCoreHub.Core.SDK.Infrastructure.Security.ExternalIdentity "
        + "(registro: AddSmartCoreHubExternalIdentity(...).AddGoogle()) e remova esta cópia local após atualizar o pacote SmartCoreHub.Core.SDK.";
}
