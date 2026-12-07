namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>Contrato de vínculo de identidade externa à conta autenticada.</summary>
/// <param name="IdToken">ID token emitido pelo provedor (nunca persistido nem registrado em log).</param>
public sealed record LinkExternalLoginRequestDto(string IdToken)
{
    /// <inheritdoc />
    public override string ToString() => "LinkExternalLoginRequestDto { IdToken = *** }";
}
