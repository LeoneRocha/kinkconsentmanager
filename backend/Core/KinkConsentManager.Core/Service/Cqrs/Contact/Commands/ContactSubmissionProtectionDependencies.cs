using KinkConsentManager.Core.Domain.Interfaces.Services;

namespace KinkConsentManager.Core.Service.Cqrs.Contact.Commands;

/// <summary>
/// Dependências de proteção contra abuso do <see cref="SubmitContactCommandHandler"/>.
/// </summary>
public sealed class ContactSubmissionProtectionDependencies
{
    /// <summary>Desafio de prova de trabalho.</summary>
    public IContactChallengeService ChallengeService { get; }

    /// <summary>Consumo único de desafio e reserva de vaga de envio.</summary>
    public IContactSubmissionGuard SubmissionGuard { get; }

    /// <summary>Impressões digitais HMAC de origem e conteúdo.</summary>
    public IContactFingerprintService FingerprintService { get; }

    /// <summary>
    /// Inicializa uma nova instância de <see cref="ContactSubmissionProtectionDependencies"/>.
    /// </summary>
    public ContactSubmissionProtectionDependencies(
        IContactChallengeService challengeService,
        IContactSubmissionGuard submissionGuard,
        IContactFingerprintService fingerprintService)
    {
        ChallengeService = challengeService ?? throw new ArgumentNullException(nameof(challengeService));
        SubmissionGuard = submissionGuard ?? throw new ArgumentNullException(nameof(submissionGuard));
        FingerprintService = fingerprintService ?? throw new ArgumentNullException(nameof(fingerprintService));
    }
}
