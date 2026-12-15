using KinkConsentManager.Core.Domain.Models.Checklists;

namespace KinkConsentManager.API.Controllers.Support;

/// <summary>
/// Leitura do cabeçalho <c>X-KCM-Answers-Format</c>, que escolhe o formato de <c>answersJson</c> nas respostas do checklist.
/// </summary>
public static class ChecklistAnswersFormatHeader
{
    /// <summary>Nome do cabeçalho de negociação do formato de respostas.</summary>
    public const string HeaderName = "X-KCM-Answers-Format";

    /// <summary>Valor do cabeçalho que solicita o formato v2 (strings).</summary>
    private const string CurrentFormatValue = "2";

    /// <summary>Valor do cabeçalho que solicita o formato v3 (numérico).</summary>
    private const string NumericFormatValue = "3";

    /// <summary>
    /// Interpreta o cabeçalho: <c>2</c> resulta em <see cref="ChecklistAnswersFormat.Current"/> e <c>3</c> em
    /// <see cref="ChecklistAnswersFormat.Numeric"/>; ausente, vazio ou inválido resulta em
    /// <see cref="ChecklistAnswersFormat.Legacy"/> (cliente antigo).
    /// </summary>
    /// <param name="request">Requisição HTTP corrente.</param>
    /// <param name="allowNumeric">Quando <c>false</c> (link público), <c>3</c> é rebaixado para <see cref="ChecklistAnswersFormat.Current"/>.</param>
    public static ChecklistAnswersFormat Parse(HttpRequest request, bool allowNumeric = true)
    {
        ArgumentNullException.ThrowIfNull(request);

        if (!request.Headers.TryGetValue(HeaderName, out var values))
        {
            return ChecklistAnswersFormat.Legacy;
        }

        var value = values.ToString().Trim();
        if (string.Equals(value, CurrentFormatValue, StringComparison.Ordinal))
        {
            return ChecklistAnswersFormat.Current;
        }

        if (string.Equals(value, NumericFormatValue, StringComparison.Ordinal))
        {
            return allowNumeric ? ChecklistAnswersFormat.Numeric : ChecklistAnswersFormat.Current;
        }

        return ChecklistAnswersFormat.Legacy;
    }
}
