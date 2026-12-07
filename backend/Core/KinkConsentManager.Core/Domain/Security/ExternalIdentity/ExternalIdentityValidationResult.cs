namespace KinkConsentManager.Core.Domain.Security.ExternalIdentity;

/// <summary>
/// Resultado da validação de um token de identidade externa.
/// </summary>
/// <param name="Succeeded">Indica se o token foi validado.</param>
/// <param name="Principal">Identidade validada quando <paramref name="Succeeded"/> é <see langword="true"/>.</param>
/// <param name="FailureReason">Motivo da falha quando <paramref name="Succeeded"/> é <see langword="false"/>.</param>
[Obsolete(ExternalIdentitySdkMigration.DomainMessage, DiagnosticId = ExternalIdentitySdkMigration.DiagnosticId)]
public sealed record ExternalIdentityValidationResult(
    bool Succeeded,
    ExternalIdentityPrincipal? Principal,
    ExternalIdentityFailureReason FailureReason)
{
    /// <summary>Cria um resultado de sucesso.</summary>
    /// <param name="principal">Identidade validada.</param>
    public static ExternalIdentityValidationResult Success(ExternalIdentityPrincipal principal)
    {
        ArgumentNullException.ThrowIfNull(principal);
        return new ExternalIdentityValidationResult(true, principal, ExternalIdentityFailureReason.None);
    }

    /// <summary>Cria um resultado de falha.</summary>
    /// <param name="reason">Motivo da falha (diferente de <see cref="ExternalIdentityFailureReason.None"/>).</param>
    public static ExternalIdentityValidationResult Failure(ExternalIdentityFailureReason reason) =>
        new(false, null, reason == ExternalIdentityFailureReason.None ? ExternalIdentityFailureReason.InvalidToken : reason);
}
