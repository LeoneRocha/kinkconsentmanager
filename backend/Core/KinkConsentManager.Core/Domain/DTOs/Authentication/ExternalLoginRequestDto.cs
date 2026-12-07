namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>Contrato de autenticação por identidade externa (OIDC).</summary>
/// <param name="IdToken">ID token emitido pelo provedor (nunca persistido nem registrado em log).</param>
public sealed record ExternalLoginRequestDto(string IdToken)
{
    /// <inheritdoc />
    public override string ToString() => "ExternalLoginRequestDto { IdToken = *** }";
}
