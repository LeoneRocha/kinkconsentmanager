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
