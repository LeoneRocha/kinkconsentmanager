using SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity;

namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>
/// Confirmação explícita (<c>confirmAccountDeletion=true</c>) de que a remoção da última forma de login pode excluir a conta,
/// com a reautenticação exigida pela exclusão de conta de contas sem senha.
/// </summary>
/// <param name="ExternalProvider">Provedor usado na reautenticação.</param>
/// <param name="ExternalIdToken">ID token recente do provedor (nunca persistido nem registrado em log).</param>
public sealed record AccountDeletionConfirmationDto(ExternalIdentityProvider? ExternalProvider, string? ExternalIdToken)
{
    /// <summary>
    /// Monta a confirmação a partir da query <c>confirmAccountDeletion</c> e do corpo opcional do desvínculo.
    /// Sem a confirmação explícita, retorna <see langword="null"/> e a exclusão da conta nunca acontece.
    /// </summary>
    public static AccountDeletionConfirmationDto? FromUnlinkRequest(
        bool confirmAccountDeletion,
        UnlinkExternalLoginRequestDto? request) =>
        confirmAccountDeletion
            ? new AccountDeletionConfirmationDto(request?.ExternalProvider, request?.ExternalIdToken)
            : null;

    /// <inheritdoc />
    public override string ToString() => $"AccountDeletionConfirmationDto {{ ExternalProvider = {ExternalProvider} }}";
}
