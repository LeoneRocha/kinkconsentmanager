using System.Text.Json.Nodes;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models.Checklists;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Models;

/// <summary>
/// Carrega o corpus legado v1 de respostas usado pelos testes de documento, validação e serviço.
/// </summary>
internal static class ChecklistTestCorpus
{
    /// <summary>Lê o arquivo JSON de fixture <c>legacy-answers-v1.json</c> do diretório de testes.</summary>
    public static string LoadLegacyAnswersV1()
    {
        var path = Path.Combine(TestContext.CurrentContext.TestDirectory, "Fixtures", "legacy-answers-v1.json");
        return File.ReadAllText(path);
    }
}

/// <summary>
/// Auxiliar de teste: gera o formato v2 (enumeradores em string) a partir do v3, pois a API não o produz mais.
/// Serve para montar entradas legadas nos testes de leitura, conversão e backfill.
/// </summary>
internal static class ChecklistTestDocumentExtensions
{
    /// <summary>Serializa o documento em v2: <c>formatVersion</c> 2 e enumeradores numéricos trocados pelas strings legadas.</summary>
    public static string ToStringsView(this ChecklistAnswersDocument document)
    {
        var root = JsonNode.Parse(document.ToJson())!.AsObject();
        root["formatVersion"] = ChecklistAnswersDocument.StringsFormatVersion;
        foreach (var (_, node) in root["answers"]!.AsObject())
        {
            var entry = node!.AsObject();
            ConvertScale(entry, "primaryScale");
            ConvertScale(entry, "secondaryScale");
            if (entry["origin"] is JsonValue origin && origin.TryGetValue<int>(out var originNumber)
                && ChecklistEnumWire.TryFromNumber(originNumber, out ChecklistItemOriginType originValue))
            {
                entry["origin"] = ChecklistEnumWire.ToLegacy(originValue);
            }

            if (entry["reviewStatus"] is JsonValue review && review.TryGetValue<int>(out var reviewNumber)
                && ChecklistEnumWire.TryFromNumber(reviewNumber, out ChecklistReviewStatusType reviewValue))
            {
                entry["reviewStatus"] = ChecklistEnumWire.ToLegacy(reviewValue);
            }
        }

        return root.ToJsonString();
    }

    private static void ConvertScale(JsonObject entry, string name)
    {
        if (entry[name] is JsonValue value && value.TryGetValue<int>(out var number)
            && ChecklistEnumWire.TryFromNumber(number, out ChecklistScaleLevelType scale))
        {
            entry[name] = ChecklistEnumWire.ToLegacy(scale);
        }
    }
}
