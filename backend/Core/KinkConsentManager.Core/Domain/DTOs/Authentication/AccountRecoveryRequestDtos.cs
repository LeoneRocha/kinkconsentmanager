namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>Requisição de ativação de conta por token recebido via e-mail.</summary>
/// <param name="Token">Token de ativação em texto cru (apenas o hash SHA-256 é persistido).</param>
public sealed record ActivateAccountRequestDto(string Token);

/// <summary>Requisição de reenvio do link de ativação.</summary>
/// <param name="Email">E-mail de acesso informado no cadastro (processado apenas em memória).</param>
public sealed record ResendActivationRequestDto(string Email);

/// <summary>Requisição de recuperação de senha por senha temporária.</summary>
/// <param name="Email">E-mail de acesso da conta (processado apenas em memória).</param>
public sealed record ForgotPasswordRequestDto(string Email);

/// <summary>Requisição de troca definitiva de senha usando a senha temporária recebida por e-mail.</summary>
/// <param name="Email">E-mail de acesso da conta.</param>
/// <param name="TemporaryPassword">Senha temporária enviada por e-mail.</param>
/// <param name="NewPassword">Nova senha definitiva.</param>
/// <param name="ConfirmPassword">Confirmação da nova senha.</param>
public sealed record ResetPasswordWithTemporaryRequestDto(
    string Email,
    string TemporaryPassword,
    string NewPassword,
    string ConfirmPassword);

/// <summary>Resultado tipado do despacho de e-mail de conta (sem dados sensíveis).</summary>
/// <param name="Success">Indica se o e-mail foi aceito pela fila do SmartCoreHub.</param>
/// <param name="StatusCode">Status HTTP retornado pelo despacho, quando disponível.</param>
/// <param name="MessageKey">Chave funcional do resultado, quando disponível.</param>
public sealed record AccountEmailDispatchResult(bool Success, int? StatusCode = null, string? MessageKey = null);
