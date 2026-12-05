using FluentValidation.Results;

namespace KinkConsentManager.Core.Domain.DTOs.Checklists;

/// <summary>
/// Entrada tipada para o validador FluentValidation de limite de checklists por plano.
/// </summary>
/// <param name="UserKinkId">Identificador do usuário autenticado.</param>
/// <param name="ActiveCount">Quantidade atual de checklists ativos da conta.</param>
/// <param name="MaxChecklists">Teto de checklists ativos permitido pelo plano.</param>
public sealed record ChecklistPlanLimitValidationInput(
    long UserKinkId,
    int ActiveCount,
    int MaxChecklists);

/// <summary>
/// Resultado da avaliação interna de limite de plano para start-new.
/// </summary>
/// <param name="IsAllowed">Indica se a operação de start-new é permitida.</param>
/// <param name="RequiresReplace">
/// True quando não há vaga no plano e o current deve ser substituído.
/// False quando há vaga e se cria um novo mantendo histórico.
/// Decidido apenas pelo service/plano — nunca pelo request do cliente.
/// </param>
/// <param name="MaxChecklists">Teto resolvido do plano.</param>
/// <param name="ActiveCount">Quantidade ativa informada na avaliação.</param>
/// <param name="ValidationFailures">Falhas FluentValidation associadas ao limite.</param>
public sealed record ChecklistPlanLimitResult(
    bool IsAllowed,
    bool RequiresReplace,
    int MaxChecklists,
    int ActiveCount,
    IReadOnlyList<ValidationFailure> ValidationFailures);
