using System.Text.RegularExpressions;
using Serilog.Core;
using Serilog.Events;

namespace KinkConsentManager.Core.Infrastructure.Logging;

/// <summary>
/// Enricher do Serilog que mascara tokens de compartilhamento em URLs (<c>/shared-checklists/{token}</c>)
/// e dados sensíveis em propriedades estruturadas antes de gravar qualquer evento de log.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.1 redação de logs; estender o SensitiveDataLogEventEnricher do SDK com opções; destino sugerido: SmartCoreHub.Core.SDK.Infrastructure.Logging.SensitiveDataLogEventEnricher). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public sealed partial class SensitiveDataRedactionEnricher : ILogEventEnricher
{
    /// <summary>Valor substituto gravado no lugar de dados sensíveis ou tokens mascarados.</summary>
    public const string RedactedValue = "[REDACTED]";

    /// <summary>Nomes de propriedades de log (sem diferenciar maiúsculas) cujo valor é sempre mascarado.</summary>
    private static readonly HashSet<string> SensitivePropertyNames = new(StringComparer.OrdinalIgnoreCase)
    {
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
    };

    /// <summary>Expressão que captura o token no segmento <c>/shared-checklists/{token}</c>.</summary>
    [GeneratedRegex(@"(/shared-checklists/)([^/?#\s""']+)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex SharedChecklistTokenRegex();

    /// <summary>Expressão que captura o valor do par <c>kcm_refresh_token=valor</c> de cookies.</summary>
    [GeneratedRegex(@"(kcm_refresh_token\s*=\s*)([^;\s""',]+)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex RefreshCookiePairRegex();

    /// <summary>
    /// Mascara propriedades sensíveis e segmentos de token em URLs no evento de log atual.
    /// </summary>
    /// <param name="logEvent">Evento de log a ser enriquecido/sanitizado.</param>
    /// <param name="propertyFactory">Fábrica de propriedades do Serilog.</param>
    public void Enrich(LogEvent logEvent, ILogEventPropertyFactory propertyFactory)
    {
        ArgumentNullException.ThrowIfNull(logEvent);
        ArgumentNullException.ThrowIfNull(propertyFactory);

        foreach (var key in logEvent.Properties.Keys.ToList())
        {
            var currentValue = logEvent.Properties[key];

            if (SensitivePropertyNames.Contains(key))
            {
                logEvent.AddOrUpdateProperty(propertyFactory.CreateProperty(key, RedactedValue));
                continue;
            }

            if (TrySanitizeValue(currentValue, out var sanitizedValue))
            {
                logEvent.AddOrUpdateProperty(new LogEventProperty(key, sanitizedValue));
            }
        }
    }

    /// <summary>
    /// Mascara o token de rotas <c>/shared-checklists/{token}</c> e o valor do cookie <c>kcm_refresh_token</c> dentro de um texto livre.
    /// </summary>
    /// <param name="input">Texto ou caminho HTTP a sanitizar.</param>
    /// <returns>Texto com os valores sensíveis substituídos por <c>[REDACTED]</c>, ou o valor original se não houver correspondência.</returns>
    public static string SanitizeText(string? input)
    {
        if (string.IsNullOrEmpty(input))
        {
            return input ?? string.Empty;
        }

        var sanitized = SharedChecklistTokenRegex().Replace(input, "$1" + RedactedValue);
        return RefreshCookiePairRegex().Replace(sanitized, "$1" + RedactedValue);
    }

    /// <summary>Sanitiza recursivamente um valor de log; retorna <c>true</c> quando algo foi alterado.</summary>
    private static bool TrySanitizeValue(LogEventPropertyValue value, out LogEventPropertyValue sanitized)
    {
        switch (value)
        {
            case ScalarValue { Value: string text }:
                var replaced = SanitizeText(text);
                if (!string.Equals(replaced, text, StringComparison.Ordinal))
                {
                    sanitized = new ScalarValue(replaced);
                    return true;
                }

                sanitized = value;
                return false;

            case StructureValue structure:
                return TrySanitizeStructure(structure, out sanitized);

            case DictionaryValue dictionary:
                return TrySanitizeDictionary(dictionary, out sanitized);

            case SequenceValue sequence:
                return TrySanitizeSequence(sequence, out sanitized);

            default:
                sanitized = value;
                return false;
        }
    }

    /// <summary>Mascara as propriedades sensíveis de uma estrutura e sanitiza as demais; retorna <c>true</c> se houve alteração.</summary>
    private static bool TrySanitizeStructure(StructureValue structure, out LogEventPropertyValue sanitized)
    {
        var changed = false;
        var updatedProperties = new List<LogEventProperty>(structure.Properties.Count);

        foreach (var property in structure.Properties)
        {
            if (SensitivePropertyNames.Contains(property.Name))
            {
                updatedProperties.Add(new LogEventProperty(property.Name, new ScalarValue(RedactedValue)));
                changed = true;
            }
            else if (TrySanitizeValue(property.Value, out var sanitizedPropertyValue))
            {
                updatedProperties.Add(new LogEventProperty(property.Name, sanitizedPropertyValue));
                changed = true;
            }
            else
            {
                updatedProperties.Add(property);
            }
        }

        sanitized = changed ? new StructureValue(updatedProperties, structure.TypeTag) : structure;
        return changed;
    }

    /// <summary>Mascara as entradas sensíveis de um dicionário e sanitiza as demais; retorna <c>true</c> se houve alteração.</summary>
    private static bool TrySanitizeDictionary(DictionaryValue dictionary, out LogEventPropertyValue sanitized)
    {
        var changed = false;
        var updatedElements = new List<KeyValuePair<ScalarValue, LogEventPropertyValue>>(dictionary.Elements.Count);

        foreach (var (dictKey, dictValue) in dictionary.Elements)
        {
            if (dictKey.Value is string keyName && SensitivePropertyNames.Contains(keyName))
            {
                updatedElements.Add(new KeyValuePair<ScalarValue, LogEventPropertyValue>(
                    dictKey,
                    new ScalarValue(RedactedValue)));
                changed = true;
            }
            else if (TrySanitizeValue(dictValue, out var sanitizedElementValue))
            {
                updatedElements.Add(new KeyValuePair<ScalarValue, LogEventPropertyValue>(
                    dictKey,
                    sanitizedElementValue));
                changed = true;
            }
            else
            {
                updatedElements.Add(new KeyValuePair<ScalarValue, LogEventPropertyValue>(dictKey, dictValue));
            }
        }

        sanitized = changed ? new DictionaryValue(updatedElements) : dictionary;
        return changed;
    }

    /// <summary>Sanitiza cada elemento de uma sequência; retorna <c>true</c> se houve alteração.</summary>
    private static bool TrySanitizeSequence(SequenceValue sequence, out LogEventPropertyValue sanitized)
    {
        var changed = false;
        var updatedElements = new List<LogEventPropertyValue>(sequence.Elements.Count);

        foreach (var element in sequence.Elements)
        {
            if (TrySanitizeValue(element, out var sanitizedElement))
            {
                updatedElements.Add(sanitizedElement);
                changed = true;
            }
            else
            {
                updatedElements.Add(element);
            }
        }

        sanitized = changed ? new SequenceValue(updatedElements) : sequence;
        return changed;
    }
}
