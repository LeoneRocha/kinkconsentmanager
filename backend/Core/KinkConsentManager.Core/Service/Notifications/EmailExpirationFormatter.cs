namespace KinkConsentManager.Core.Service.Notifications;

/// <summary>
/// Formata durações de expiração em rótulos legíveis (minutos, horas ou dias) no idioma do destinatário.
/// </summary>
public static class EmailExpirationFormatter
{
    private const int MinutesPerHour = 60;
    private const int MinutesPerDay = 1440;

    /// <summary>
    /// Converte um total de minutos em texto legível (<c>minutos</c>, <c>horas</c> ou <c>dias</c>)
    /// conforme a cultura informada (<c>pt-BR</c>, <c>es-ES</c> ou <c>en-US</c>).
    /// </summary>
    /// <param name="totalMinutes">Duração total em minutos (valores menores que 1 são normalizados para 1).</param>
    /// <param name="cultureCode">Código de cultura BCP-47 opcional (padrão português).</param>
    public static string Format(int totalMinutes, string? cultureCode)
    {
        var normalizedMinutes = Math.Max(1, totalMinutes);
        var labels = ResolveLabels(cultureCode);

        if (normalizedMinutes < MinutesPerHour)
        {
            return FormatUnit(normalizedMinutes, labels.MinuteSingular, labels.MinutePlural);
        }

        if (normalizedMinutes % MinutesPerDay == 0)
        {
            var days = normalizedMinutes / MinutesPerDay;
            return FormatUnit(days, labels.DaySingular, labels.DayPlural);
        }

        if (normalizedMinutes % MinutesPerHour == 0)
        {
            var hours = normalizedMinutes / MinutesPerHour;
            return FormatUnit(hours, labels.HourSingular, labels.HourPlural);
        }

        var wholeHours = normalizedMinutes / MinutesPerHour;
        var remainingMinutes = normalizedMinutes % MinutesPerHour;
        var hoursText = FormatUnit(wholeHours, labels.HourSingular, labels.HourPlural);
        var minutesText = FormatUnit(remainingMinutes, labels.MinuteSingular, labels.MinutePlural);

        return $"{hoursText} {labels.Conjunction} {minutesText}";
    }

    private static string FormatUnit(int value, string singular, string plural) =>
        $"{value} {(value == 1 ? singular : plural)}";

    private static ExpirationUnitLabels ResolveLabels(string? cultureCode)
    {
        if (!string.IsNullOrWhiteSpace(cultureCode))
        {
            if (cultureCode.StartsWith("en", StringComparison.OrdinalIgnoreCase))
            {
                return new ExpirationUnitLabels("minute", "minutes", "hour", "hours", "day", "days", "and");
            }

            if (cultureCode.StartsWith("es", StringComparison.OrdinalIgnoreCase))
            {
                return new ExpirationUnitLabels("minuto", "minutos", "hora", "horas", "día", "días", "y");
            }
        }

        return new ExpirationUnitLabels("minuto", "minutos", "hora", "horas", "dia", "dias", "e");
    }

    private readonly record struct ExpirationUnitLabels(
        string MinuteSingular,
        string MinutePlural,
        string HourSingular,
        string HourPlural,
        string DaySingular,
        string DayPlural,
        string Conjunction);
}
