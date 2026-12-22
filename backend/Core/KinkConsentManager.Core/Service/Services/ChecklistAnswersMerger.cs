using System.Text.Json;
using System.Text.Json.Nodes;
using KinkConsentManager.Core.Domain.Models.Checklists;

namespace KinkConsentManager.Core.Service.Services;

/// <summary>
/// Mescla respostas salvas com as enviadas por um app antigo (sem <c>versionType</c>) em checklist de edição maior que a Mínima:
/// o app antigo só conhece as perguntas da Mínima, então as demais respostas salvas são preservadas.
/// Opera sobre o JSON v3 (<c>formatVersion</c> + <c>answers</c> chaveado por <c>questionUid</c>).
/// </summary>
public static class ChecklistAnswersMerger
{
    private const string AnswersProperty = "answers";

    /// <summary>
    /// Mantém do JSON salvo as respostas cujo <c>questionUid</c> não está na Mínima e aplica as enviadas (já normalizadas) para as da Mínima.
    /// </summary>
    /// <param name="storedAnswersJson">JSON v3 salvo (pode conter perguntas de edições maiores).</param>
    /// <param name="incomingAnswersJson">JSON v3 normalizado do PUT (só perguntas da Mínima).</param>
    /// <param name="minimalQuestionUids">Perguntas do catálogo Mínimo.</param>
    /// <exception cref="ChecklistAnswersFormatException">JSON salvo corrompido ou fora do formato v3; a mensagem nunca carrega conteúdo.</exception>
    public static string MergePreservingOutsideMinimal(
        string storedAnswersJson,
        string incomingAnswersJson,
        IReadOnlySet<string> minimalQuestionUids)
    {
        var incoming = JsonNode.Parse(incomingAnswersJson)!.AsObject();
        var incomingAnswers = incoming[AnswersProperty]!.AsObject();

        JsonNode? parsedStored;
        try
        {
            parsedStored = JsonNode.Parse(storedAnswersJson);
        }
        catch (JsonException)
        {
            // Não propaga a exceção original: a mensagem poderia carregar trechos das respostas salvas.
            throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.InvalidJson);
        }

        if (parsedStored is not JsonObject stored || stored[AnswersProperty] is not JsonObject storedAnswers)
        {
            throw new ChecklistAnswersFormatException(ChecklistAnswersFormatErrorType.InvalidStructure);
        }

        foreach (var (questionUid, value) in storedAnswers)
        {
            if (!minimalQuestionUids.Contains(questionUid) && !incomingAnswers.ContainsKey(questionUid))
            {
                incomingAnswers[questionUid] = value?.DeepClone();
            }
        }

        return incoming.ToJsonString();
    }
}
