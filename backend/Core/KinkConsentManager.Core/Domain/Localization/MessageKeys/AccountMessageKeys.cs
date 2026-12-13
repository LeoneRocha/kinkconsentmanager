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

    /// <summary>A conta não possui senha local (criada por identidade externa).</summary>
    public const string PasswordNotSet = "Account.PasswordNotSet";

    /// <summary>Login alterado com sucesso.</summary>
    public const string LoginChanged = "Account.LoginChanged";

    /// <summary>Falha ao alterar o login.</summary>
    public const string LoginChangeFailed = "Account.LoginChangeFailed";

    /// <summary>Exclusão exige exatamente um modo de reautenticação válido (senha ou provedor externo).</summary>
    public const string DeleteRequiresCredential = "Account.DeleteRequiresCredential";

    /// <summary>Aceite dos Termos de Uso registrado com sucesso.</summary>
    public const string TermsAccepted = "Account.TermsAccepted";

    /// <summary>Falha ao registrar o aceite dos Termos de Uso.</summary>
    public const string TermsAcceptFailed = "Account.TermsAcceptFailed";
}
