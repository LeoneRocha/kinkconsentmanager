namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Hash determinístico de identificadores com pepper versionado:
/// <c>HMAC-SHA256(HKDF(pepper[v], purpose), canonicalInput)</c> em hexadecimal maiúsculo (64 caracteres).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.3 blind index; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IIdentifierHasher
{
    /// <summary>Versão corrente do pepper.</summary>
    int CurrentVersion { get; }

    /// <summary>Versões do pepper disponíveis, da mais nova para a mais antiga.</summary>
    IReadOnlyList<int> AvailableVersions { get; }

    /// <summary>Calcula o hash para a finalidade e a entrada canônica informadas.</summary>
    /// <param name="purpose">Uma das constantes de <see cref="KeyPurposes"/>.</param>
    /// <param name="canonicalInput">Entrada já canonizada (ex.: <c>google|sub</c>, e-mail minúsculo).</param>
    /// <param name="pepperVersion">Versão do pepper; <c>null</c> usa a corrente.</param>
    string Compute(string purpose, string canonicalInput, int? pepperVersion = null);

    /// <summary>Verifica em tempo constante se <paramref name="expectedHex"/> confere com a entrada.</summary>
    bool Verify(string purpose, string canonicalInput, string expectedHex, int pepperVersion);
}
