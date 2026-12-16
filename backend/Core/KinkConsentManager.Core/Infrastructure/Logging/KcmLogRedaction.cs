using System.Text.RegularExpressions;
using SmartCoreHub.Core.SDK.Infrastructure.Logging;

namespace KinkConsentManager.Core.Infrastructure.Logging;

/// <summary>
/// Regras de redação de logs do KinkConsentManager aplicadas sobre o <see cref="SensitiveDataLogEventEnricher"/> do
/// SDK: propriedades do produto (respostas, metadados, tokens de compartilhamento) e os padrões de texto do token em
/// <c>/shared-checklists/{token}</c> e do cookie <c>kcm_refresh_token</c>.
/// </summary>
public static partial class KcmLogRedaction
{
    private static readonly string[] SensitivePropertyNames =
    [
        "ShareToken",
        "Subject",
        "AnswersJson",
        "Answers",
        "Metadata",
        "ChecklistDefaults",
        "OtherText",
        "CustomText",
        "QuestionUid",
        "Email",
        "Login",
        "RefreshToken",
        "Cookie",
        "SetCookie",
        "Set-Cookie",
        "kcm_refresh_token"
    ];

    [GeneratedRegex(@"(/shared-checklists/)([^/?#\s""']+)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex SharedChecklistTokenRegex();

    [GeneratedRegex(@"(kcm_refresh_token\s*=\s*)([^;\s""',]+)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex RefreshCookiePairRegex();

    /// <summary>Acrescenta as regras do KCM às opções de redação do SDK.</summary>
    /// <param name="options">Opções de redação.</param>
    public static void Configure(SensitiveLogRedactionOptions options)
    {
        ArgumentNullException.ThrowIfNull(options);
        foreach (var name in SensitivePropertyNames)
        {
            options.AdditionalSensitivePropertyNames.Add(name);
        }

        options.AdditionalTextRedactionPatterns.Add(SharedChecklistTokenRegex());
        options.AdditionalTextRedactionPatterns.Add(RefreshCookiePairRegex());
    }

    /// <summary>Cria o enricher do SDK com as regras do KCM.</summary>
    /// <returns>Enricher pronto para <c>Enrich.With(...)</c>.</returns>
    public static SensitiveDataLogEventEnricher CreateEnricher()
    {
        var options = new SensitiveLogRedactionOptions();
        Configure(options);
        return new SensitiveDataLogEventEnricher(options);
    }
}
