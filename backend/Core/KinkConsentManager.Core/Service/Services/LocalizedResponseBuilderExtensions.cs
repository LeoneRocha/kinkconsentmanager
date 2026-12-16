using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Extensões do KCM sobre o <see cref="LocalizedResponseBuilder"/> do SDK para falhas de identidade externa.
/// </summary>
internal static class LocalizedResponseBuilderExtensions
{
    /// <summary>Resposta de falha a partir do mapeamento de identidade externa do KCM.</summary>
    /// <typeparam name="T">Tipo dos dados.</typeparam>
    /// <param name="builder">Montador de respostas.</param>
    /// <param name="mapped">Falha mapeada (chave, texto padrão e status).</param>
    /// <returns>Envelope de falha localizado.</returns>
    internal static ServiceResponse<T> ExternalFailure<T>(
        this LocalizedResponseBuilder builder,
        ExternalIdentityFailureMapping.Mapped mapped) =>
        builder.Fail<T>(mapped.MessageKey, mapped.FallbackMessage, mapped.StatusCode);
}
