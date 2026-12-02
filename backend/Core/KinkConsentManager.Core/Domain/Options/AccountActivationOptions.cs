namespace KinkConsentManager.Core.Domain.Options;

/// <summary>
/// Opções de ativação de conta por e-mail (seção <c>AccountActivation</c> do appsettings).
/// </summary>
public sealed class AccountActivationOptions
{
    /// <summary>Nome da seção de configuração.</summary>
    public const string SectionName = "AccountActivation";

    /// <summary>TemplateKey padrão do e-mail de ativação cadastrado no SmartCoreHub.</summary>
    public const string DefaultTemplateKey = "kcm_UserRegisteredWelcome";

    /// <summary>Validade do link de ativação, em horas.</summary>
    public int LinkExpirationHours { get; set; } = 24;

    /// <summary>Caminho da rota de ativação no frontend (ex.: <c>/auth/activate</c>).</summary>
    public string FrontendActivationPath { get; set; } = "/auth/activate";

    /// <summary>TemplateKey do e-mail de ativação no SmartCoreHub.</summary>
    public string TemplateKey { get; set; } = DefaultTemplateKey;
}
