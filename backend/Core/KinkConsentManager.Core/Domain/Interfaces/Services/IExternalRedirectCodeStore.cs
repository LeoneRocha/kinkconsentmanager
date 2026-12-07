using KinkConsentManager.Core.Domain.DTOs.Authentication;

namespace KinkConsentManager.Core.Domain.Interfaces.Services;

/// <summary>
/// Armazena temporariamente sessões emitidas pelo callback OIDC em modo redirect,
/// associando-as a um código de uso único com TTL curto para troca segura via JSON.
/// </summary>
[Obsolete(
    "Migrar para SmartCoreHub.Core.SDK.Domain.Security.ExternalIdentity.IExternalRedirectCodeStore<TSession> ao publicar a próxima versão do SDK.",
    DiagnosticId = "KCMEXT003")]
public interface IExternalRedirectCodeStore
{
    /// <summary>
    /// Armazena a sessão e retorna um código opaco de uso único.
    /// </summary>
    /// <param name="response">Sessão autenticada emitida para o usuário.</param>
    /// <returns>Código aleatório de uso único.</returns>
    string Store(ExternalLoginResponseDto response);

    /// <summary>
    /// Consome atomicamente o código informado e devolve a sessão associada, caso válida e não expirada.
    /// </summary>
    /// <param name="code">Código de troca recebido após o redirecionamento.</param>
    /// <param name="response">Sessão recuperada quando o retorno for <c>true</c>.</param>
    /// <returns><c>true</c> se o código existia e não estava expirado; caso contrário, <c>false</c>.</returns>
    bool TryConsume(string code, out ExternalLoginResponseDto? response);
}
