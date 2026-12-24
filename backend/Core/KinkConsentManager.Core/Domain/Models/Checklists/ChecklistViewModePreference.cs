using KinkConsentManager.Core.Domain.Enums;

namespace KinkConsentManager.Core.Domain.Models.Checklists;

/// <summary>Modo de preenchimento escolhido pela pessoa e o instante da escolha; os dois andam sempre juntos.</summary>
/// <param name="Mode">Modo escolhido.</param>
/// <param name="UpdatedAtUtc">Instante da escolha, em UTC.</param>
public sealed record ChecklistViewModePreference(ChecklistViewModeType Mode, DateTime UpdatedAtUtc);
