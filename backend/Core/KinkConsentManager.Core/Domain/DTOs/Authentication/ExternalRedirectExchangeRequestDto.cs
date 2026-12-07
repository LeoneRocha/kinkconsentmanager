namespace KinkConsentManager.Core.Domain.DTOs.Authentication;

/// <summary>
/// Requisição de troca do código de uso único emitido após o callback OIDC em modo redirect.
/// </summary>
/// <param name="Code">Código opaco de uso único recebido via fragmento na URL de retorno.</param>
[Obsolete(
    "Migrar para SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity.ExternalRedirectExchangeRequestDto ao publicar a próxima versão do SDK.",
    DiagnosticId = "KCMEXT003")]
public sealed record ExternalRedirectExchangeRequestDto(string Code);
