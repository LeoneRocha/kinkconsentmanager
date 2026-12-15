namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Status de completude do preenchimento do checklist persistido.</summary>
public enum ChecklistCompletionStatusType
{
    /// <summary>Checklist salvo parcialmente (ainda existem questões sem resposta).</summary>
    InProgress = 0,

    /// <summary>Todas as questões do schema foram preenchidas e validadas no servidor.</summary>
    Completed = 1
}
