namespace KinkConsentManager.Core.Domain.Enums;

/// <summary>Tipo de conta do usuário (reservado para melhorias futuras).</summary>
public enum AccountKind : short
{
    /// <summary>Conta padrão.</summary>
    General = 0,

    /// <summary>Conta administrativa (reservado).</summary>
    Admin = 1
}
