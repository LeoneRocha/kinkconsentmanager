namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>Contrato de troca do login da conta autenticada.</summary>
/// <param name="Login">Novo login (3–50, <c>[a-zA-Z0-9._-]</c>).</param>
public sealed record ChangeLoginRequestDto(string Login);
