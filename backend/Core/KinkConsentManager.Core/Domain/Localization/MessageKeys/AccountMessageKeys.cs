namespace KinkConsentManager.Core.Domain.Localization.MessageKeys;

/// <summary>
/// Chaves canônicas de mensagens dos fluxos de gestão da conta autenticada (alterar senha e exclusão LGPD).
/// </summary>
public static class AccountMessageKeys
{
    /// <summary>Senha alterada com sucesso.</summary>
    public const string PasswordChanged = "Account.PasswordChanged";

    /// <summary>Falha ao alterar a senha.</summary>
    public const string PasswordChangeFailed = "Account.PasswordChangeFailed";

    /// <summary>Senha atual incorreta.</summary>
    public const string CurrentPasswordInvalid = "Account.CurrentPasswordInvalid";

    /// <summary>A nova senha deve ser diferente da senha atual.</summary>
    public const string NewPasswordMustDiffer = "Account.NewPasswordMustDiffer";

    /// <summary>Conta apagada definitivamente.</summary>
    public const string Deleted = "Account.Deleted";

    /// <summary>Falha ao apagar a conta.</summary>
    public const string DeleteFailed = "Account.DeleteFailed";

    /// <summary>Texto de confirmação de exclusão inválido (esperado DELETE).</summary>
    public const string DeleteConfirmationInvalid = "Account.DeleteConfirmationInvalid";

    /// <summary>Usuário autenticado não encontrado ou inativo.</summary>
    public const string UserNotFound = "Account.UserNotFound";
}
