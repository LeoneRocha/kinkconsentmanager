namespace KinkConsentManager.Core.Domain.Security;

/// <summary>
/// Provedor de chaves versionadas (pepper e KEK). Nenhum consumidor lê bytes de KEK: usa
/// <see cref="WrapDek"/>/<see cref="UnwrapDek"/>, o que permite trocar a implementação (ex.: Azure Key Vault)
/// apenas por DI, sem alterar dados, schema nem formato (decisão D-08).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (B.1 key ring versionado; destino sugerido: SmartCoreHub.Core.SDK.Domain.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IVersionedKeyProvider
{
    /// <summary>Tamanho em bytes da DEK embrulhada: nonce(12) + tag(16) + DEK(32).</summary>
    public const int WrappedDekLength = 60;

    /// <summary>Versão corrente configurada para <paramref name="kind"/>.</summary>
    int GetCurrentVersion(KeyKindType kind);

    /// <summary>Versões disponíveis para <paramref name="kind"/>, da mais nova para a mais antiga.</summary>
    IReadOnlyList<int> GetAvailableVersions(KeyKindType kind);

    /// <summary>
    /// Deriva (HKDF-SHA256) a chave de uso de 32 bytes do <see cref="KeyKindType.Pepper"/> para uma finalidade.
    /// </summary>
    byte[] DerivePepperKey(int version, string purpose);

    /// <summary>Embrulha a DEK com a KEK corrente. Retorna <see cref="WrappedDekLength"/> bytes.</summary>
    byte[] WrapDek(ReadOnlySpan<byte> dek, out int kekVersion);

    /// <summary>Desembrulha a DEK com a KEK da versão informada.</summary>
    byte[] UnwrapDek(ReadOnlySpan<byte> wrappedDek, int kekVersion);

    /// <summary>
    /// Valida a configuração (versão corrente e todas as versões referenciadas, com material de ao menos 32 bytes).
    /// </summary>
    /// <exception cref="InvalidOperationException">Quando algo obrigatório está ausente ou inválido.</exception>
    void ValidateConfiguration();
}
