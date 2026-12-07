namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Identidade externa validada (Zero-PII): somente o provedor, o identificador imutável e o instante de emissão.
/// </summary>
/// <param name="Provider">Provedor que emitiu o token.</param>
/// <param name="Subject">Identificador imutável do usuário no provedor (claim <c>sub</c> no Google).</param>
/// <param name="IssuedAtUtc">Instante de emissão do token (claim <c>iat</c>), usado apenas para verificar recência.</param>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed record ExternalIdentityPrincipal(
    ExternalIdentityProvider Provider,
    string Subject,
    DateTimeOffset IssuedAtUtc)
{
    /// <inheritdoc />
    /// <remarks>Não expõe o <see cref="Subject"/> para evitar vazamento acidental em logs.</remarks>
    public override string ToString() => $"ExternalIdentityPrincipal {{ Provider = {Provider} }}";
}
