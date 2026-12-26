using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Localization.MessageKeys;
using KinkConsentManager.Core.Domain.Validators.Extensions;
using SmartCoreHub.Core.SDK.Domain.Interfaces.Localization;

namespace KinkConsentManager.Core.Domain.Validators.Contact;

/// <summary>
/// Validador dos campos do formulário público de contato (<see cref="ContactSubmissionRequestDto"/>),
/// reutilizável pelo validador do comando CQRS.
/// </summary>
public sealed class ContactSubmissionRequestValidator : AbstractValidator<ContactSubmissionRequestDto>
{
    private const int SubjectMinLength = 5;
    private const int SubjectMaxLength = 150;
    private const int IdentityMaxLength = 120;
    private const int ReplyEmailMaxLength = 254;
    private const int DescriptionMinLength = 20;
    private const int DescriptionMaxLength = 10_000;

    /// <summary>Inicializa as regras de validação do formulário de contato.</summary>
    /// <param name="messages">Serviço centralizado de localização.</param>
    public ContactSubmissionRequestValidator(IValidationMessageService messages)
    {
        ArgumentNullException.ThrowIfNull(messages);

        RuleFor(x => x.Category)
            .NotNull()
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.CategoryRequired, "Select a category."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.CategoryRequired")
                .WithMessageKey(ContactMessageKeys.CategoryRequired)
            .IsInEnum()
                .When(x => x.Category.HasValue, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.CategoryInvalid, "Select a valid category."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.CategoryInvalid")
                .WithMessageKey(ContactMessageKeys.CategoryInvalid);

        RuleFor(x => x.Subject)
            .Must(subject => !string.IsNullOrWhiteSpace(subject) && subject.Trim().Length is >= SubjectMinLength and <= SubjectMaxLength)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.SubjectLength, "The subject must be between 5 and 150 characters."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.SubjectLength")
                .WithMessageKey(ContactMessageKeys.SubjectLength)
            .Must(IsSingleLine)
                .When(x => !string.IsNullOrEmpty(x.Subject), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.SubjectSingleLine, "The subject must be a single line."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.SubjectSingleLine")
                .WithMessageKey(ContactMessageKeys.SubjectSingleLine);

        RuleFor(x => x.SenderIdentity)
            .Must(identity => identity!.Trim().Length <= IdentityMaxLength)
                .When(x => !string.IsNullOrWhiteSpace(x.SenderIdentity), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.IdentityLength, "The name, profile, or username must be at most 120 characters."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.IdentityLength")
                .WithMessageKey(ContactMessageKeys.IdentityLength)
            .Must(IsSingleLine)
                .When(x => !string.IsNullOrEmpty(x.SenderIdentity), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.IdentitySingleLine, "The name, profile, or username must be a single line."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.IdentitySingleLine")
                .WithMessageKey(ContactMessageKeys.IdentitySingleLine);

        RuleFor(x => x.ReplyEmail)
            .Must(email => email!.Trim().Length <= ReplyEmailMaxLength)
                .When(x => !string.IsNullOrWhiteSpace(x.ReplyEmail), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.ReplyEmailInvalid, "Enter a valid reply email address (up to 254 characters)."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.ReplyEmailInvalid")
                .WithMessageKey(ContactMessageKeys.ReplyEmailInvalid)
            .EmailAddress()
                .When(x => !string.IsNullOrWhiteSpace(x.ReplyEmail), ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.ReplyEmailInvalid, "Enter a valid reply email address (up to 254 characters)."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.ReplyEmailInvalid")
                .WithMessageKey(ContactMessageKeys.ReplyEmailInvalid);

        RuleFor(x => x.DescriptionMarkdown)
            .Cascade(CascadeMode.Stop)
            .Must(description => ContactPlainText.Normalize(description).Length >= DescriptionMinLength)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.DescriptionLength, "The description must contain between 20 and 10,000 characters of text."))
                .WithErrorCode("KinkConsentManager.Domain.ContactValidator.DescriptionLength")
                .WithMessageKey(ContactMessageKeys.DescriptionLength)
            .Must(description => ContactPlainText.Normalize(description).Length <= DescriptionMaxLength)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.DescriptionTooLong, "The text is too long. Shorten the description to send it."))
                .WithErrorCode(ContactErrorCodes.DescriptionTooLong)
                .WithMessageKey(ContactMessageKeys.DescriptionTooLong);

        RuleFor(x => x.Challenge)
            .NotNull()
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.ChallengeInvalid, "We could not validate the security check. Please try again."))
                .WithErrorCode(ContactErrorCodes.ChallengeInvalid)
                .WithMessageKey(ContactMessageKeys.ChallengeInvalid)
            .Must(HasRequiredChallengeFields)
                .When(x => x.Challenge is not null, ApplyConditionTo.CurrentValidator)
                .WithMessage(_ => messages.GetMessage(ContactMessageKeys.ChallengeInvalid, "We could not validate the security check. Please try again."))
                .WithErrorCode(ContactErrorCodes.ChallengeInvalid)
                .WithMessageKey(ContactMessageKeys.ChallengeInvalid);
    }

    private static bool IsSingleLine(string? value) =>
        value is null || (!value.Contains('\r') && !value.Contains('\n'));

    private static bool HasRequiredChallengeFields(ContactChallengeSolutionDto? challenge) =>
        challenge is not null &&
        !string.IsNullOrWhiteSpace(challenge.Algorithm) &&
        !string.IsNullOrWhiteSpace(challenge.Challenge) &&
        !string.IsNullOrWhiteSpace(challenge.Salt) &&
        !string.IsNullOrWhiteSpace(challenge.Signature) &&
        challenge.MaxNumber > 0 &&
        challenge.Number >= 1 &&
        challenge.PepperVersion >= 1;
}
