namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>
/// Requisição de troca do código de uso único emitido após o callback OIDC em modo redirect.
/// </summary>
/// <param name="Code">Código opaco de uso único recebido via fragmento na URL de retorno.</param>
public sealed record ExternalRedirectExchangeRequestDto(string Code);
