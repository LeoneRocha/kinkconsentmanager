using KinkConsentManager.Core.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;
using SmartCoreHub.Core.SDK.Domain.Interfaces;
using SmartCoreHub.Core.SDK.Service.Validation;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Monta envelopes <see cref="ServiceResponse{T}"/> localizados (sucesso, falha, 401, validação e erro inesperado).
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.4 respostas localizadas; destino sugerido: SmartCoreHub.Core.SDK.Service.Responses). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
internal sealed class LocalizedResponseBuilder
{
    private readonly IValidationMessageService _messages;
    private readonly IErrorGetLocalizationService _errorLocalization;

    internal LocalizedResponseBuilder(IValidationMessageService messages, IErrorGetLocalizationService errorLocalization)
    {
        _messages = messages ?? throw new ArgumentNullException(nameof(messages));
        _errorLocalization = errorLocalization ?? throw new ArgumentNullException(nameof(errorLocalization));
    }

    internal string Message(string key, string fallback, params object[] args) => _messages.GetMessage(key, fallback, args);

    internal ServiceResponse<T> Ok<T>(T data, string key, string fallback, params object[] args) =>
        ServiceResponse<T>.Ok(data, Message(key, fallback, args), key);

    internal ServiceResponse<T> Fail<T>(string key, string fallback, int statusCode, params object[] args)
    {
        var localized = Message(key, fallback, args);

        if (statusCode == 401)
        {
            var unauthorized = ServiceResponse<T>.UnauthorizedResponse(localized);
            unauthorized.MessageKey = key;
            if (unauthorized.Errors.Count > 0)
            {
                unauthorized.Errors[0].MessageKey = key;
            }

            return unauthorized;
        }

        var response = ServiceResponse<T>.Fail(key, statusCode);
        response.Message = localized;
        if (response.Errors.Count > 0)
        {
            response.Errors[0].Description = localized;
            response.Errors[0].DefaultMessage = localized;
        }

        return response;
    }

    internal ServiceResponse<T> ExternalFailure<T>(ExternalIdentityFailureMapping.Mapped mapped) =>
        Fail<T>(mapped.MessageKey, mapped.FallbackMessage, mapped.StatusCode);

    internal async Task<ServiceResponse<T>> ValidationAsync<T>(
        IEnumerable<FluentValidation.Results.ValidationFailure> failures,
        int statusCode,
        CancellationToken cancellationToken)
    {
        var errors = await FluentValidationErrorMappingHelper.MapAsync(
            failures,
            _errorLocalization,
            "Validation",
            cancellationToken);

        var response = ServiceResponse<T>.Error(
            errors,
            Message(ValidationMessageKeys.Failed, "Validation failed."),
            ValidationMessageKeys.Failed);
        response.StatusCode = statusCode;
        return response;
    }

    internal ServiceResponse<T> Unexpected<T>() =>
        Fail<T>(ValidationMessageKeys.Failed, "An unexpected error occurred while processing the request.", 500);
}
