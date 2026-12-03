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
    /// conforme a cultura informada (<c>pt-BR</c>, <c>pt-PT</c>, <c>en-US</c>, <c>es-ES</c>, <c>zh-CN</c>, <c>ja-JP</c>, <c>de-DE</c>, <c>fr-FR</c>, <c>ru-RU</c> ou <c>it-IT</c>).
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

    private static ExpirationUnitLabels ResolveLabels(string? cultureCode)
    {
        if (!string.IsNullOrWhiteSpace(cultureCode))
        {
            if (cultureCode.StartsWith("en", StringComparison.OrdinalIgnoreCase))
            {
                return Binary("minute", "minutes", "hour", "hours", "day", "days", "and");
            }

            if (cultureCode.StartsWith("es", StringComparison.OrdinalIgnoreCase))
            {
                return Binary("minuto", "minutos", "hora", "horas", "día", "días", "y");
            }

            if (cultureCode.StartsWith("zh", StringComparison.OrdinalIgnoreCase))
            {
                return Binary("分钟", "分钟", "小时", "小时", "天", "天", "零");
            }

            if (cultureCode.StartsWith("ja", StringComparison.OrdinalIgnoreCase))
            {
                return Binary("分", "分", "時間", "時間", "日", "日", "");
            }

            if (cultureCode.StartsWith("de", StringComparison.OrdinalIgnoreCase))
            {
                return Binary("Minute", "Minuten", "Stunde", "Stunden", "Tag", "Tage", "und");
            }

            if (cultureCode.StartsWith("fr", StringComparison.OrdinalIgnoreCase))
            {
                return Binary("minute", "minutes", "heure", "heures", "jour", "jours", "et");
            }

            if (cultureCode.StartsWith("it", StringComparison.OrdinalIgnoreCase))
            {
                return Binary("minuto", "minuti", "ora", "ore", "giorno", "giorni", "e");
            }

            if (cultureCode.StartsWith("ru", StringComparison.OrdinalIgnoreCase))
            {
                return new ExpirationUnitLabels(
                    new UnitForms("минута", "минуты", "минут"),
                    new UnitForms("час", "часа", "часов"),
                    new UnitForms("день", "дня", "дней"),
                    "и");
            }
        }

        return Binary("minuto", "minutos", "hora", "horas", "dia", "dias", "e");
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

    /// <summary>
    /// Formas de unidade. Quando <paramref name="Many"/> é informado, aplica a regra eslava
    /// (1 / 2–4 / 5+, com exceção 11–14). Caso contrário, usa singular apenas para o valor 1.
    /// </summary>
    private readonly record struct UnitForms(string One, string Other, string? Many = null)
    {
        public string Select(int value)
        {
            if (Many is null)
            {
                return value == 1 ? One : Other;
            }

            var mod100 = value % 100;
            if (mod100 is >= 11 and <= 14)
            {
                return Many;
            }

            return (value % 10) switch
            {
                1 => One,
                2 or 3 or 4 => Other,
                _ => Many,
            };
        }
    }
}
