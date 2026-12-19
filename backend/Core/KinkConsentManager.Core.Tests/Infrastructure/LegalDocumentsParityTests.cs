using System.Text.Json;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Infrastructure.Terms;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Paridade entre os textos legais exibidos pelo frontend (JSON de i18n) e os .md embutidos no backend, que são o conteúdo
/// gravado em cada aceite. Se a pasta do frontend não existir (build isolado do backend), os testes ficam Inconclusive.
/// Se o JSON mudar e os .md não forem regerados (<c>npm run legal:docs</c>), o teste falha.
/// </summary>
[TestFixture]
public sealed class LegalDocumentsParityTests
{
    // Chaves que não são texto legal (botões e rótulos): mesma lista do script generate-legal-documents.mjs.
    private static readonly Dictionary<string, string[]> ExcludedKeys = new()
    {
        ["terms"] = ["seeTermsCta", "termsSecContactEmailCta"],
        ["privacy"] = ["privacySeeHelpCta", "privacySecContactEmailCta"]
    };

    private static readonly string[] Documents = ["terms", "privacy"];

    public static IEnumerable<TestCaseData> Cases() =>
        from document in Documents
        from language in TermsLanguages.Supported
        select new TestCaseData(document, language).SetArgDisplayNames(document, language);

    [TestCaseSource(nameof(Cases))]
    public void EmbeddedMarkdown_ShouldContainEveryLegalTextOfTheFrontendInScreenOrder(string document, string language)
    {
        // Cenário: JSON de i18n da tela comparado ao .md embutido do mesmo documento e idioma.
        // Objetivo: Todo texto legal aparece literalmente no .md, na ordem da tela; qualquer mudança no JSON sem regerar falha.
        var texts = ReadLegalTextsOrIgnore(document, language);
        var markdown = ReadEmbeddedMarkdown(document, language);

        var position = 0;
        foreach (var text in texts)
        {
            var found = markdown.IndexOf(text, position, StringComparison.Ordinal);
            found.Should().BeGreaterThanOrEqualTo(0, $"o texto \"{Shorten(text)}\" ({document}/{language}) não está no .md na ordem da tela; rode npm run legal:docs");
            position = found + text.Length;
        }
    }

    [TestCaseSource(nameof(Cases))]
    public void EmbeddedMarkdown_ShouldUseLfAndNoBomAndEndWithSingleNewline(string document, string language)
    {
        // Cenário: Arquivo .md embutido, lido byte a byte.
        // Objetivo: UTF-8 sem BOM, LF e uma única quebra de linha final, para o hash não depender do sistema de quem gerou.
        var path = Path.Combine(
            TestContext.CurrentContext.TestDirectory, "..", "..", "..", "..", "KinkConsentManager.Core",
            "Infrastructure", "Resources", "LegalDocuments", $"{document}.{language}.md");
        File.Exists(path).Should().BeTrue();
        var bytes = File.ReadAllBytes(Path.GetFullPath(path));

        using (Assert.EnterMultipleScope())
        {
            bytes.Take(3).Should().NotEqual(new byte[] { 0xEF, 0xBB, 0xBF });
            bytes.Should().NotContain((byte)'\r');
            bytes[^1].Should().Be((byte)'\n');
            bytes[^2].Should().NotBe((byte)'\n');
        }
    }

    private static string ReadEmbeddedMarkdown(string document, string language)
    {
        var assembly = typeof(LegalDocumentCatalog).Assembly;
        using var stream = assembly.GetManifestResourceStream($"LegalDocuments/{document}.{language}.md")!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd().Replace("\r\n", "\n", StringComparison.Ordinal);
    }

    private static List<string> ReadLegalTextsOrIgnore(string document, string language)
    {
        var path = Path.GetFullPath(Path.Combine(
            TestContext.CurrentContext.TestDirectory, "..", "..", "..", "..", "..", "..", "frontend",
            "src", "assets", "i18n", "pages", "info", document, $"{language}.json"));
        if (!File.Exists(path))
        {
            Assert.Inconclusive($"Frontend file not found at {path}; parity not verified.");
        }

        using var json = JsonDocument.Parse(File.ReadAllText(path));
        var entries = json.RootElement.GetProperty("ui").EnumerateObject()
            .Where(p => !ExcludedKeys[document].Contains(p.Name))
            .Select(p => (p.Name, Text: p.Value.GetString()!))
            .ToList();

        if (document == "privacy")
        {
            // Na tela da Política o contato aparece logo depois do resumo.
            var contact = entries.Where(e => e.Name.StartsWith("privacySecContact", StringComparison.Ordinal)).ToList();
            entries.RemoveAll(e => contact.Contains(e));
            var summary = entries.FindIndex(e => e.Name == "privacySummaryBody");
            entries.InsertRange(summary + 1, contact);
        }

        return entries.Select(e => e.Text).ToList();
    }

    private static string Shorten(string text) => text.Length <= 60 ? text : text[..60] + "...";
}
