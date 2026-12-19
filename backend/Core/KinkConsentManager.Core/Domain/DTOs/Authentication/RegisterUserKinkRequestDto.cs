namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>Dados de entrada para cadastro de novo usuário.</summary>
/// <param name="Login">Identificador único de login.</param>
/// <param name="Email">Endereço de e-mail (processado apenas via hash criptográfico LGPD).</param>
/// <param name="Password">Senha em texto plano para hashing seguro.</param>
/// <param name="ConfirmPassword">Confirmação da senha.</param>
/// <param name="AcceptTerms">Indica que o usuário marcou o aceite explícito dos Termos de Uso.</param>
/// <param name="TermsVersion">Versão dos Termos de Uso apresentada ao usuário (opcional; padrão versão vigente).</param>
/// <param name="TermsLanguage">
/// Idioma do texto exibido (<c>pt-BR</c>, <c>en-US</c> ou <c>es-ES</c>; opcional). Ausente ou não suportado grava idioma e hash nulos.
/// </param>
public sealed record RegisterUserKinkRequestDto(
    string Login,
    string Email,
    string Password,
    string ConfirmPassword,
    bool AcceptTerms = false,
    string? TermsVersion = null,
    string? TermsLanguage = null
);
