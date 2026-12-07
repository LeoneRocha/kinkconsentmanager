namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>Contrato de autenticação por identidade externa (OIDC).</summary>
/// <param name="IdToken">ID token emitido pelo provedor (nunca persistido nem registrado em log).</param>
[Obsolete(
    "Migrar para SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity.ExternalLoginRequestDto ao publicar a próxima versão do SDK.",
    DiagnosticId = "KCMEXT003")]
public sealed record ExternalLoginRequestDto(string IdToken)
{
    /// <inheritdoc />
    public override string ToString() => "ExternalLoginRequestDto { IdToken = *** }";
}
