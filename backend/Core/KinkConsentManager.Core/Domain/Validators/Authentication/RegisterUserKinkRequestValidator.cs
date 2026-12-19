using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Authentication;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;
using KinkConsentManager.Core.Domain.Interfaces.Repositories;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using Microsoft.Extensions.Options;

namespace KinkConsentManager.Core.Domain.Validators.Authentication;

/// <summary>
/// Validador do contrato de cadastro de usuário (<see cref="RegisterUserKinkRequestDto"/>),
/// incluindo verificação independente de unicidade de <c>Login</c> e <c>Email</c>.
/// </summary>
public sealed class RegisterUserKinkRequestValidator : AbstractValidator<RegisterUserKinkRequestDto>
{
    /// <summary>Código de erro emitido quando o login informado já está em uso.</summary>
    public const string LoginAlreadyExistsErrorCode =
        "KinkConsentManager.Domain.RegisterUserKinkValidator.LoginAlreadyExists";

    /// <summary>Código de erro emitido quando o e-mail informado já está em uso.</summary>
    public const string EmailAlreadyExistsErrorCode =
        "KinkConsentManager.Domain.RegisterUserKinkValidator.EmailAlreadyExists";

    /// <summary>Código de erro emitido quando o aceite dos Termos de Uso não foi confirmado.</summary>
    public const string TermsRequiredErrorCode =
        "KinkConsentManager.Domain.RegisterUserKinkValidator.TermsRequired";

    /// <summary>Código de erro emitido quando a versão dos Termos informada não é a vigente.</summary>
    public const string TermsVersionNotCurrentErrorCode =
        "KinkConsentManager.Domain.RegisterUserKinkValidator.TermsVersionNotCurrent";

    /// <summary>Inicializa as regras de cadastro com suporte dinâmico a idiomas via <see cref="IValidationMessageService"/> e validação de unicidade.</summary>
    /// <param name="passwordValidator">Validador centralizado de senha forte.</param>
    /// <param name="messages">Serviço centralizado de localização.</param>
    /// <param name="userKinkRepository">Repositório utilizado para validar unicidade independente de login e e-mail.</param>
    /// <param name="identityProtection">Serviço de proteção e cálculo de índices/hashes de identidade.</param>
    /// <param name="termsOptions">Opções de habilitação e versão dos Termos de Uso.</param>
    public RegisterUserKinkRequestValidator(
        IValidator<string> passwordValidator,
        IValidationMessageService messages,
        IUserKinkRepository userKinkRepository,
        IUserIdentityProtectionService identityProtection,
        IOptions<TermsOfUseOptions>? termsOptions = null)
    {
        ArgumentNullException.ThrowIfNull(passwordValidator);
        ArgumentNullException.ThrowIfNull(messages);
        ArgumentNullException.ThrowIfNull(userKinkRepository);
        ArgumentNullException.ThrowIfNull(identityProtection);
        var resolvedTermsOptions = termsOptions?.Value ?? new TermsOfUseOptions();

        RuleFor(x => x.Login)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "Login"))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.LoginRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .MinimumLength(3)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MinimumLength, "{PropertyName} must be at least {MinLength} characters.", "Login", 3))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.LoginMin")
                .WithMessageKey(ValidationMessageKeys.MinimumLength)
            .MaximumLength(50)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "Login", 50))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.LoginMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength)
            .Matches(@"^[a-zA-Z0-9._-]+$")
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.LoginInvalidCharacters, "The username can only have letters, numbers, periods (.), hyphens (-), and underscores (_)."))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.LoginChars")
                .WithMessageKey(ValidationMessageKeys.LoginInvalidCharacters)
            .MustAsync(async (login, cancellationToken) =>
            {
                var blindIndexes = identityProtection.ComputeLoginBlindIndexes(login);
                return !await userKinkRepository.ActiveLoginBlindIndexExistsAsync(blindIndexes, cancellationToken);
            })
                .When(x => !string.IsNullOrWhiteSpace(x.Login), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(AuthenticationMessageKeys.LoginAlreadyExists, "Login is already in use."))
                .WithErrorCode(LoginAlreadyExistsErrorCode)
                .WithMessageKey(AuthenticationMessageKeys.LoginAlreadyExists);

        RuleFor(x => x.Email)
            .NotEmpty()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.RequiredField, "{PropertyName} is required.", "Email"))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.EmailRequired")
                .WithMessageKey(ValidationMessageKeys.RequiredField)
            .EmailAddress()
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.InvalidEmail, "{PropertyName} is not a valid email address.", "Email"))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.EmailInvalid")
                .WithMessageKey(ValidationMessageKeys.InvalidEmail)
            .MaximumLength(191)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "Email", 191))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.EmailMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength)
            .MustAsync(async (email, cancellationToken) =>
            {
                if (!identityProtection.TryParseEmail(email, out var emailVo))
                {
                    return true;
                }

                var peppered = identityProtection.ComputePepperedEmailHashes(emailVo!);
                var legacyHash = identityProtection.ComputeLegacyEmailHash(emailVo!);
                return !await userKinkRepository.ActiveEmailHashExistsAsync(peppered, legacyHash, cancellationToken);
            })
                .When(x => !string.IsNullOrWhiteSpace(x.Email), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(AuthenticationMessageKeys.EmailAlreadyExists, "Email is already in use."))
                .WithErrorCode(EmailAlreadyExistsErrorCode)
                .WithMessageKey(AuthenticationMessageKeys.EmailAlreadyExists);

        RuleFor(x => x.Password).SetValidator(passwordValidator);

        RuleFor(x => x.ConfirmPassword)
            .Equal(x => x.Password)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.PasswordsDoNotMatch, "The passwords do not match."))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.PasswordMatch")
                .WithMessageKey(ValidationMessageKeys.PasswordsDoNotMatch);

        RuleFor(x => x.AcceptTerms)
            .Equal(true)
                .When(_ => resolvedTermsOptions.Enabled)
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.TermsAcceptanceRequired, "You must accept the Terms of Use to continue."))
                .WithErrorCode(TermsRequiredErrorCode)
                .WithMessageKey(ValidationMessageKeys.TermsAcceptanceRequired);

        RuleFor(x => x.TermsVersion)
            .MaximumLength(32)
                .When(x => !string.IsNullOrWhiteSpace(x.TermsVersion))
                .WithMessage(_ => messages.GetMessage(ValidationMessageKeys.MaximumLength, "{PropertyName} must not exceed {MaxLength} characters.", "TermsVersion", 32))
                .WithErrorCode("KinkConsentManager.Domain.RegisterUserKinkValidator.TermsVersionMax")
                .WithMessageKey(ValidationMessageKeys.MaximumLength);

        // Nunca grava aceite de um texto que a pessoa pode não ter visto: versão explícita só vale se for a vigente.
        RuleFor(x => x.TermsVersion)
            .Must(version => TermsVersions.TryParse(version, out var parsed) &&
                              parsed == resolvedTermsOptions.ResolveCurrentVersion())
                .When(x => resolvedTermsOptions.Enabled &&
                           !string.IsNullOrWhiteSpace(x.TermsVersion) &&
                           x.TermsVersion.Length <= 32)
                .WithMessage(_ => messages.GetMessage(
                    AccountMessageKeys.TermsAcceptFailed,
                    "Unable to record your acceptance of the Terms of Use."))
                .WithErrorCode(TermsVersionNotCurrentErrorCode)
                .WithMessageKey(AccountMessageKeys.TermsAcceptFailed);
    }
}
