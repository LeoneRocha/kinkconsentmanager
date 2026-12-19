namespace KinkConsentManager.Core.Domain.DTOs.Account;

/// <summary>
/// Dados de entrada para registrar o aceite explícito dos Termos de Uso pela conta autenticada.
/// </summary>
/// <param name="Accepted">Confirmação obrigatória (<see langword="true"/>) de aceite dos termos.</param>
/// <param name="ConsentVersion">Versão dos termos aceita (opcional; padrão versão vigente configurada).</param>
/// <param name="TermsLanguage">
/// Idioma do texto exibido (<c>pt-BR</c>, <c>en-US</c> ou <c>es-ES</c>; opcional). Ausente ou não suportado grava idioma e hash nulos.
/// </param>
public sealed record AcceptTermsRequestDto(
    bool Accepted,
    string? ConsentVersion = null,
    string? TermsLanguage = null
);
