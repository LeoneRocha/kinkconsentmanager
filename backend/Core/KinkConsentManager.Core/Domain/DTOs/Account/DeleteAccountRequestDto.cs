using KinkConsentManager.Core.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>
/// Contrato de exclusão definitiva da conta. Exige exatamente um modo de reautenticação:
/// senha atual (contas com senha) <b>ou</b> provedor externo + ID token recente (contas sem senha).
/// </summary>
/// <param name="CurrentPassword">Senha atual (contas com senha).</param>
/// <param name="Confirmation">Confirmação literal <c>DELETE</c>.</param>
/// <param name="ExternalProvider">Provedor usado na reautenticação (contas sem senha).</param>
/// <param name="ExternalIdToken">ID token recente do provedor (nunca persistido nem registrado em log).</param>
public sealed record DeleteAccountRequestDto(
    string? CurrentPassword,
    string Confirmation,
    ExternalIdentityProvider? ExternalProvider = null,
    string? ExternalIdToken = null)
{
    /// <inheritdoc />
    public override string ToString() =>
        $"DeleteAccountRequestDto {{ ExternalProvider = {ExternalProvider}, Confirmation = {Confirmation} }}";
}
