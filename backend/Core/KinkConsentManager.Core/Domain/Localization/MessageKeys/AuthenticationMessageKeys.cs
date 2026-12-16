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

    /// <summary>ID token externo inválido, expirado ou emitido para outra audiência (mensagem genérica).</summary>
    public const string ExternalTokenInvalid = "Auth.ExternalTokenInvalid";

    /// <summary>Metadados/JWKS do provedor externo indisponíveis.</summary>
    public const string ExternalProviderUnavailable = "Auth.ExternalProviderUnavailable";

    /// <summary>Provedor externo desconhecido ou desabilitado.</summary>
    public const string ExternalProviderNotSupported = "Auth.ExternalProviderNotSupported";

    /// <summary>Login por identidade externa concluído (conta existente).</summary>
    public const string ExternalLoginSucceeded = "Auth.ExternalLoginSucceeded";

    /// <summary>Conta criada no primeiro login por identidade externa.</summary>
    public const string ExternalAccountCreated = "Auth.ExternalAccountCreated";

    /// <summary>Não foi possível gerar um login único para a conta externa.</summary>
    public const string ExternalLoginGenerationFailed = "Auth.ExternalLoginGenerationFailed";

    /// <summary>Falha inesperada em operação de identidade externa.</summary>
    public const string ExternalOperationFailed = "Auth.ExternalOperationFailed";

    /// <summary>A conta já possui outra identidade vinculada a este provedor (<c>{0}</c> = provedor).</summary>
    public const string ExternalProviderAlreadyLinked = "Auth.ExternalProviderAlreadyLinked";

    /// <summary>A identidade externa já está vinculada a outra conta (<c>{0}</c> = provedor).</summary>
    public const string ExternalAlreadyLinkedToAnotherAccount = "Auth.ExternalAlreadyLinkedToAnotherAccount";

    /// <summary>Identidade externa vinculada (<c>{0}</c> = provedor).</summary>
    public const string ExternalLinked = "Auth.ExternalLinked";

    /// <summary>Identidade externa desvinculada (<c>{0}</c> = provedor).</summary>
    public const string ExternalUnlinked = "Auth.ExternalUnlinked";

    /// <summary>Não há identidade vinculada a este provedor (<c>{0}</c> = provedor).</summary>
    public const string ExternalNotLinked = "Auth.ExternalNotLinked";

    /// <summary>Desvínculo bloqueado: a conta ficaria sem meio de acesso.</summary>
    public const string ExternalUnlinkWouldLockAccount = "Auth.ExternalUnlinkWouldLockAccount";

    /// <summary>Vincular mais de um provedor está desativado no ambiente (<c>Authentication:ExternalLinking</c>).</summary>
    public const string ExternalMultipleLinksDisabled = "Auth.ExternalMultipleLinksDisabled";

    /// <summary>Todas as identidades externas foram desvinculadas.</summary>
    public const string ExternalAllUnlinked = "Auth.ExternalAllUnlinked";

    /// <summary>Reautenticação externa com identidade diferente da vinculada.</summary>
    public const string ExternalReauthMismatch = "Auth.ExternalReauthMismatch";

    /// <summary>Reautenticação externa com token emitido há mais tempo que o permitido.</summary>
    public const string ExternalReauthExpired = "Auth.ExternalReauthExpired";
}
