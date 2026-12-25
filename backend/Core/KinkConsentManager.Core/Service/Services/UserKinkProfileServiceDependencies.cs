using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Profiles;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using SmartCoreHub.Core.SDK.Domain.Interfaces;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Dependências de validação do <see cref="UserKinkProfileService"/>, agrupadas para manter o construtor curto.
/// </summary>
public sealed class UserKinkProfileValidationDependencies
{
    /// <summary>Validador do PUT do perfil.</summary>
    public IValidator<UpsertUserKinkProfileRequestDto> UpsertValidator { get; }

    /// <summary>Mensagens de validação localizadas.</summary>
    public IValidationMessageService ValidationMessages { get; }

    /// <summary>Localização de erros do SDK.</summary>
    public IErrorGetLocalizationService ErrorLocalizationService { get; }

    /// <summary>Resolvedor do catálogo, usado para descartar padrões de perguntas e opções que não existem mais.</summary>
    public IChecklistAnswerKeyResolver AnswerKeyResolver { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="UserKinkProfileValidationDependencies"/>.
    /// </summary>
    public UserKinkProfileValidationDependencies(
        IValidator<UpsertUserKinkProfileRequestDto> upsertValidator,
        IValidationMessageService validationMessages,
        IErrorGetLocalizationService errorLocalizationService,
        IChecklistAnswerKeyResolver answerKeyResolver)
    {
        UpsertValidator = upsertValidator ?? throw new ArgumentNullException(nameof(upsertValidator));
        ValidationMessages = validationMessages ?? throw new ArgumentNullException(nameof(validationMessages));
        ErrorLocalizationService = errorLocalizationService
            ?? throw new ArgumentNullException(nameof(errorLocalizationService));
        AnswerKeyResolver = answerKeyResolver ?? throw new ArgumentNullException(nameof(answerKeyResolver));
    }
}
