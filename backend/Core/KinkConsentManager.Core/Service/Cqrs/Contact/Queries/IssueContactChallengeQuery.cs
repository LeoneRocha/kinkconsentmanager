using KinkConsentManager.Core.Domain.DTOs.Contact;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using SmartCoreHub.Core.SDK.Application.Cqrs.Abstractions;
using SmartCoreHub.Core.SDK.Domain.DTOs.Common;

namespace KinkConsentManager.Core.Service.Cqrs.Contact.Queries;

/// <summary>Query CQRS para emissão de um desafio anti-bot de prova de trabalho do formulário de contato.</summary>
public sealed record IssueContactChallengeQuery : IQuery<ContactChallengeResponseDto>;

/// <summary>Handler responsável por emitir o desafio via <see cref="IContactChallengeService"/>.</summary>
public sealed class IssueContactChallengeQueryHandler
    : IQueryHandler<IssueContactChallengeQuery, ContactChallengeResponseDto>
{
    private readonly IContactChallengeService _challengeService;

    /// <summary>Inicializa uma nova instância de <see cref="IssueContactChallengeQueryHandler"/>.</summary>
    /// <param name="challengeService">Serviço de emissão e validação de desafios.</param>
    public IssueContactChallengeQueryHandler(IContactChallengeService challengeService)
    {
        _challengeService = challengeService ?? throw new ArgumentNullException(nameof(challengeService));
    }

    /// <inheritdoc />
    public Task<ServiceResponse<ContactChallengeResponseDto>> HandleAsync(
        IssueContactChallengeQuery query,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(query);
        var challenge = _challengeService.Issue();
        return Task.FromResult(ServiceResponse<ContactChallengeResponseDto>.Ok(challenge));
    }
}
