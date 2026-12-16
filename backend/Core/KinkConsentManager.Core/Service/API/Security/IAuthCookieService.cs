using KinkConsentManager.Core.Domain.DTOs.Authentication;
using Microsoft.AspNetCore.Http;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.API.Security;

/// <summary>
/// Contrato para emissão, leitura, limpeza do cookie <c>HttpOnly</c> de refresh token
/// e sanitização dos DTOs de autenticação devolvidos no corpo JSON.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (A.1 cookie HttpOnly de refresh token; destino sugerido: SmartCoreHub.Core.SDK.Service.API.Security). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public interface IAuthCookieService
{
    /// <summary>Nome configurado do cookie de refresh token.</summary>
    string CookieName { get; }

    /// <summary>Indica se o refresh token também é exposto no corpo JSON.</summary>
    bool ExposeRefreshTokenInBody { get; }

    /// <summary>Grava o refresh token no cookie <c>HttpOnly</c> da resposta HTTP atual.</summary>
    void SetRefreshTokenCookie(string refreshToken, DateTime expiresAtUtc);

    /// <summary>Grava o refresh token no cookie <c>HttpOnly</c> da resposta HTTP informada.</summary>
    void SetRefreshTokenCookie(HttpResponse response, string refreshToken, DateTime expiresAtUtc);

    /// <summary>Lê o refresh token do cookie da requisição HTTP atual, quando presente e não vazio.</summary>
    string? ReadRefreshToken();

    /// <summary>Lê o refresh token do cookie da requisição HTTP informada, quando presente e não vazio.</summary>
    string? ReadRefreshToken(HttpRequest request);

    /// <summary>Remove o cookie de refresh token da resposta HTTP atual usando os mesmos atributos de emissão.</summary>
    void ClearRefreshTokenCookie();

    /// <summary>Remove o cookie de refresh token da resposta HTTP informada usando os mesmos atributos de emissão.</summary>
    void ClearRefreshTokenCookie(HttpResponse response);

    /// <summary>Omite o refresh token do corpo JSON quando <see cref="ExposeRefreshTokenInBody"/> é <c>false</c>.</summary>
    LoginResponseDto SanitizeLoginResponse(LoginResponseDto dto);

    /// <summary>Omite o refresh token do corpo JSON quando <see cref="ExposeRefreshTokenInBody"/> é <c>false</c>.</summary>
    ExternalLoginResponseDto SanitizeExternalLoginResponse(ExternalLoginResponseDto dto);

    /// <summary>
    /// Emite o cookie <c>HttpOnly</c> de refresh token na resposta HTTP atual e sanitiza o DTO
    /// quando <paramref name="response"/> tiver sucesso e dados válidos.
    /// </summary>
    void ApplySessionCookieAndSanitize(ServiceResponse<LoginResponseDto> response);

    /// <summary>
    /// Emite o cookie <c>HttpOnly</c> de refresh token na resposta HTTP atual e sanitiza o DTO externo
    /// quando <paramref name="response"/> tiver sucesso e dados válidos.
    /// </summary>
    void ApplyExternalSessionCookieAndSanitize(ServiceResponse<ExternalLoginResponseDto> response);

    /// <summary>
    /// Remove o cookie <c>HttpOnly</c> de refresh token na resposta HTTP atual quando <paramref name="response"/> tiver sucesso.
    /// </summary>
    void ClearRefreshTokenCookieOnSuccess<T>(ServiceResponse<T> response);
}
