namespace KinkConsentManager.Core.Domain.Localization.MessageKeys;

/// <summary>
/// Chaves canônicas de mensagens funcionais do fluxo de autenticação e conta.
/// </summary>
public static class AuthenticationMessageKeys
{
    /// <summary>Usuário cadastrado com sucesso.</summary>
    public const string UserRegistered = "Auth.UserRegistered";

    /// <summary>Autenticação concluída com sucesso.</summary>
    public const string LoginSuccessful = "Auth.LoginSuccessful";

    /// <summary>Sessão renovada com sucesso.</summary>
    public const string TokenRefreshed = "Auth.TokenRefreshed";

    /// <summary>Logout concluído com sucesso.</summary>
    public const string LogoutSuccessful = "Auth.LogoutSuccessful";

    /// <summary>Perfil do usuário autenticado obtido com sucesso.</summary>
    public const string CurrentUserRetrieved = "Auth.CurrentUserRetrieved";

    /// <summary>Credenciais inválidas (anti-enumeração).</summary>
    public const string InvalidCredentials = "Auth.InvalidCredentials";

    /// <summary>Conta inativa.</summary>
    public const string UserInactive = "Auth.UserInactive";

    /// <summary>Refresh token inválido ou expirado.</summary>
    public const string InvalidRefreshToken = "Auth.InvalidRefreshToken";

    /// <summary>Reúso de refresh token detectado; todas as sessões foram revogadas.</summary>
    public const string RefreshTokenReused = "Auth.RefreshTokenReused";

    /// <summary>Login já cadastrado.</summary>
    public const string LoginAlreadyExists = "Auth.LoginAlreadyExists";

    /// <summary>E-mail já cadastrado.</summary>
    public const string EmailAlreadyExists = "Auth.EmailAlreadyExists";

    /// <summary>Cadastro criado; a conta aguarda ativação por e-mail.</summary>
    public const string UserRegisteredPendingActivation = "Auth.UserRegisteredPendingActivation";

    /// <summary>Conta existente ainda não ativada (cadastro duplicado ou login com senha correta).</summary>
    public const string AccountPendingActivation = "Auth.AccountPendingActivation";

    /// <summary>Conta ativada com sucesso.</summary>
    public const string AccountActivated = "Auth.AccountActivated";

    /// <summary>Token de ativação inexistente ou malformado.</summary>
    public const string ActivationTokenInvalid = "Auth.ActivationTokenInvalid";

    /// <summary>Token de ativação fora da validade.</summary>
    public const string ActivationTokenExpired = "Auth.ActivationTokenExpired";

    /// <summary>Reenvio de ativação aceito (resposta genérica anti-enumeração).</summary>
    public const string ActivationResendAccepted = "Auth.ActivationResendAccepted";

    /// <summary>Recuperação de senha aceita (resposta genérica anti-enumeração).</summary>
    public const string PasswordRecoveryAccepted = "Auth.PasswordRecoveryAccepted";

    /// <summary>Senha temporária expirada.</summary>
    public const string TemporaryPasswordExpired = "Auth.TemporaryPasswordExpired";

    /// <summary>Senha temporária incorreta ou inexistente.</summary>
    public const string TemporaryPasswordInvalid = "Auth.TemporaryPasswordInvalid";

    /// <summary>Senha redefinida com sucesso.</summary>
    public const string PasswordResetSuccessful = "Auth.PasswordResetSuccessful";

    /// <summary>Falha interna ao enfileirar o e-mail de ativação (uso operacional/log).</summary>
    public const string ActivationEmailDispatchFailed = "Auth.ActivationEmailDispatchFailed";
}
