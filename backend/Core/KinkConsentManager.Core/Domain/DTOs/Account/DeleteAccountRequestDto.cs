namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>
/// Contrato de entrada para exclusão definitiva da conta do usuário autenticado (LGPD).
/// </summary>
/// <param name="CurrentPassword">Senha atual do usuário para confirmar a exclusão irreversível.</param>
/// <param name="Confirmation">Confirmação textual explícita (esperado: <c>DELETE</c>).</param>
public sealed record DeleteAccountRequestDto(
    string CurrentPassword,
    string Confirmation);
