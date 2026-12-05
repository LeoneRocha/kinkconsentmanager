using FluentValidation.Results;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>
/// Entrada tipada para o validador FluentValidation de limite de links de compartilhamento.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="ActiveCount">Quantidade atual de links ativos da conta.</param>
/// <param name="MaxShares">Teto de links ativos permitido pelo plano.</param>
public sealed record ChecklistSharePlanLimitValidationInput(
    long UserKinkId,
    int ActiveCount,
    int MaxShares);

/// <summary>
/// Resultado da avaliação interna de limite de plano para create/regenerate de share.
/// </summary>
/// <param name="IsAllowed">Indica se a operação é permitida.</param>
/// <param name="RequiresReplace">
/// True quando não há vaga e links ativos devem ser revogados antes de criar.
/// False quando há vaga (pago) ou ainda não há links.
/// Decidido apenas pelo service — nunca pelo request do cliente.
/// </param>
/// <param name="MaxShares">Teto resolvido do plano.</param>
/// <param name="ActiveCount">Quantidade ativa informada na avaliação.</param>
/// <param name="ValidationFailures">Falhas FluentValidation associadas ao limite.</param>
public sealed record ChecklistSharePlanLimitResult(
    bool IsAllowed,
    bool RequiresReplace,
    int MaxShares,
    int ActiveCount,
    IReadOnlyList<ValidationFailure> ValidationFailures);
