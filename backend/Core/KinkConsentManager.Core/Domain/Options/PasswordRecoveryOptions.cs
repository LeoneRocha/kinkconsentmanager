namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções de recuperação de senha por senha temporária (seção <c>PasswordRecovery</c> do appsettings).
/// </summary>
public sealed class PasswordRecoveryOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "PasswordRecovery";

    /// <summary>TemplateKey padrão do e-mail de recuperação cadastrado no SmartCoreHub.</summary>
    public const string DefaultTemplateKey = "kcm_UserPasswordRecovery";

    /// <summary>Validade da senha temporária, em minutos.</summary>
    public int TemporaryPasswordExpirationMinutes { get; set; } = 30;

    /// <summary>Comprimento da senha temporária gerada.</summary>
    public int TemporaryPasswordLength { get; set; } = 16;

    /// <summary>TemplateKey do e-mail de recuperação no SmartCoreHub.</summary>
    public string TemplateKey { get; set; } = DefaultTemplateKey;
}
