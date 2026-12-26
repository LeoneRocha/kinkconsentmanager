using FluentValidation;
using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Validators.Contact;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;

namespace KinkConsentManager.Core.Service.Cqrs.Contact.Commands;

/// <summary>Comando CQRS para envio de mensagem no formulário público de contato.</summary>
/// <param name="Request">Dados JSON validados do formulário.</param>
/// <param name="Images">Imagens brutas anexadas (0 a 3, ordem define <c>kcm-image:&lt;n&gt;</c>).</param>
/// <param name="IpAddress">Endereço IP de origem obtido de proxy confiável.</param>
/// <param name="UserId">Identificador opcional do usuário autenticado (nunca exposto sem escolha explícita).</param>
/// <param name="SenderCultureCode">Cultura solicitada pelo remetente (<c>Accept-Language</c>).</param>
public sealed record SubmitContactCommand(
    ContactSubmissionRequestDto Request,
    IReadOnlyList<ContactRawImage> Images,
    string? IpAddress,
    long? UserId,
    string SenderCultureCode) : ICommand<ContactSubmissionResultDto>, IHasValidationPayload<ContactSubmissionRequestDto>
{
    /// <summary>Dados validados pelo pipeline CQRS antes do handler.</summary>
    public ContactSubmissionRequestDto Payload => Request;
}

/// <summary>Validador do comando CQRS reutilizando <see cref="ContactSubmissionRequestValidator"/>.</summary>
public sealed class SubmitContactCommandValidator : AbstractValidator<SubmitContactCommand>
{
    /// <summary>Inicializa o validador do comando de contato.</summary>
    /// <param name="requestValidator">Validador dos campos do DTO.</param>
    public SubmitContactCommandValidator(ContactSubmissionRequestValidator requestValidator)
    {
        ArgumentNullException.ThrowIfNull(requestValidator);

        RuleFor(x => x.Request)
            .NotNull()
            .SetValidator(requestValidator);
    }
}
