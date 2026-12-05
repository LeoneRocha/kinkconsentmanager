namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>
/// Contrato de entrada para alteração de senha do usuário autenticado.
/// </summary>
/// <param name="CurrentPassword">Senha atual em texto plano para confirmação.</param>
/// <param name="NewPassword">Nova senha forte desejada.</param>
/// <param name="ConfirmPassword">Confirmação da nova senha (deve coincidir com <paramref name="NewPassword"/>).</param>
public sealed record ChangePasswordRequestDto(
    string CurrentPassword,
    string NewPassword,
    string ConfirmPassword);
