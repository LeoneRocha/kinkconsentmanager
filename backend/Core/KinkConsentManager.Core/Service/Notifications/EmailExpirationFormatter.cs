namespace KinkConsentManager.Core.Service.Notifications;

/// <summary>
/// Formata durações de expiração em rótulos legíveis (minutos, horas ou dias) no idioma do destinatário.
/// </summary>
[Obsolete("Candidato a migração para o SmartCoreHub.Core.SDK (D.3 formatador de duração localizado; destino sugerido: SmartCoreHub.Core.SDK.Service.Localization). Ver docs/MigrateSmartCoreHubCoreSDK/CATALOGO_MIGRACAO_SMARTCOREHUB_SDK.md.", DiagnosticId = "KCMSDK002")]
public static class EmailExpirationFormatter
{
    private const int MinutesPerHour = 60;
    private const int MinutesPerDay = 1440;

    /// <summary>
    /// Converte um total de minutos em texto legível (<c>minutos</c>, <c>horas</c> ou <c>dias</c>)
    /// conforme a cultura informada (<c>pt-BR</c>, <c>en-US</c> ou <c>es-ES</c>).
    /// </summary>
    /// <param name="totalMinutes">Duração total em minutos (valores menores que 1 são normalizados para 1).</param>
    /// <param name="cultureCode">Código de cultura BCP-47 opcional (padrão português).</param>
    public static string Format(int totalMinutes, string? cultureCode)
    {
        var normalizedMinutes = Math.Max(1, totalMinutes);
        var labels = ResolveLabels(cultureCode);

        if (normalizedMinutes < MinutesPerHour)
        {
            return FormatUnit(normalizedMinutes, labels.Minute);
        }

        if (normalizedMinutes % MinutesPerDay == 0)
        {
            var days = normalizedMinutes / MinutesPerDay;
            return FormatUnit(days, labels.Day);
        }

        if (normalizedMinutes % MinutesPerHour == 0)
        {
            var hours = normalizedMinutes / MinutesPerHour;
            return FormatUnit(hours, labels.Hour);
        }

        var wholeHours = normalizedMinutes / MinutesPerHour;
        var remainingMinutes = normalizedMinutes % MinutesPerHour;
        var hoursText = FormatUnit(wholeHours, labels.Hour);
        var minutesText = FormatUnit(remainingMinutes, labels.Minute);

        var joiner = string.IsNullOrEmpty(labels.Conjunction)
            ? " "
            : $" {labels.Conjunction} ";
        return $"{hoursText}{joiner}{minutesText}";
    }

    private static string FormatUnit(int value, UnitForms forms) =>
        $"{value} {forms.Select(value)}";

    private static readonly ExpirationUnitLabels DefaultPortugueseLabels =
        Binary("minuto", "minutos", "hora", "horas", "dia", "dias", "e");

    private static readonly Dictionary<string, ExpirationUnitLabels> LabelsByLanguagePrefix =
        new(StringComparer.OrdinalIgnoreCase)
        {
            ["en"] = Binary("minute", "minutes", "hour", "hours", "day", "days", "and"),
            ["es"] = Binary("minuto", "minutos", "hora", "horas", "día", "días", "y")
        };

    private static ExpirationUnitLabels ResolveLabels(string? cultureCode)
    {
        if (string.IsNullOrWhiteSpace(cultureCode) || cultureCode.Length < 2)
        {
            return DefaultPortugueseLabels;
        }

        return LabelsByLanguagePrefix.GetValueOrDefault(cultureCode[..2], DefaultPortugueseLabels);
    }

    private static ExpirationUnitLabels Binary(
        string minuteOne,
        string minuteOther,
        string hourOne,
        string hourOther,
        string dayOne,
        string dayOther,
        string conjunction) =>
        new(
            new UnitForms(minuteOne, minuteOther),
            new UnitForms(hourOne, hourOther),
            new UnitForms(dayOne, dayOther),
            conjunction);

    private readonly record struct ExpirationUnitLabels(
        UnitForms Minute,
        UnitForms Hour,
        UnitForms Day,
        string Conjunction);

    /// <summary>Formas de unidade (singular para 1; plural nos demais valores).</summary>
    private readonly record struct UnitForms(string One, string Other)
    {
        public string Select(int value) => value == 1 ? One : Other;
    }
}
