using KinkConsentManager.Core.Domain.DTOs.Authentication;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Encapsula o despacho de e-mails de conta (ativação, senha temporária e confirmação de alteração de senha) via SmartCoreHub Notification Dispatch.
/// </summary>
public interface IAccountEmailDispatchService
{
    /// <summary>Enfileira o e-mail de ativação de conta com o link montado a partir do token cru.</summary>
    /// <param name="email">E-mail do destinatário (somente em memória).</param>
    /// <param name="login">Login do usuário (exibido como nome no template).</param>
    /// <param name="rawToken">Token de ativação em texto cru.</param>
    /// <param name="cultureCode">Cultura do template (ex.: <c>pt-BR</c>).</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<AccountEmailDispatchResult> SendActivationAsync(
        string email,
        string login,
        string rawToken,
        string? cultureCode,
        CancellationToken cancellationToken = default);

    /// <summary>Enfileira o e-mail com a senha temporária de recuperação.</summary>
    /// <param name="email">E-mail do destinatário (somente em memória).</param>
    /// <param name="login">Login do usuário.</param>
    /// <param name="temporaryPassword">Senha temporária em texto cru.</param>
    /// <param name="cultureCode">Cultura do template (ex.: <c>pt-BR</c>).</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<AccountEmailDispatchResult> SendTemporaryPasswordAsync(
        string email,
        string login,
        string temporaryPassword,
        string? cultureCode,
        CancellationToken cancellationToken = default);

    /// <summary>Enfileira o e-mail de confirmação após troca de senha via recuperação por senha temporária.</summary>
    /// <param name="email">E-mail do destinatário (somente em memória).</param>
    /// <param name="login">Login do usuário (exibido como <c>UserName</c> no template).</param>
    /// <param name="changedAtUtc">Data e hora UTC da alteração de senha.</param>
    /// <param name="ipAddress">Endereço IP de origem da solicitação, quando disponível.</param>
    /// <param name="cultureCode">Cultura do template (ex.: <c>pt-BR</c>).</param>
    /// <param name="cancellationToken">Token de cancelamento.</param>
    Task<AccountEmailDispatchResult> SendPasswordChangedConfirmationAsync(
        string email,
        string login,
        DateTime changedAtUtc,
        string? ipAddress,
        string? cultureCode,
        CancellationToken cancellationToken = default);
}
