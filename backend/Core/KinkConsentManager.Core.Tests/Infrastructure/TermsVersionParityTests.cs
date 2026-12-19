using System.Globalization;
using System.Text.Json;
using System.Text.RegularExpressions;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Infrastructure.Terms;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

/// <summary>
/// Paridade entre os Termos exibidos pelo frontend e as cópias embutidas no backend (as provas do que foi aceito).
/// Se a pasta do frontend não existir (ex.: build isolado do backend), os testes ficam Inconclusive: nunca "verdes" por omissão.
/// </summary>
[TestFixture]
public sealed partial class TermsVersionParityTests
{
    private static readonly string[] Languages = ["pt-BR", "en-US", "es-ES"];

    // Hash canônico (TermsContentCanonicalizer) dos arquivos 1.0.0, congelados: são a prova do texto antigo.
    private static readonly Dictionary<string, string> Version100Hashes = new()
    {
        ["pt-BR"] = "2b5b613e514ba7f27338817f6759422ba90906756a31d9b393ef61b152b9a1ad",
        ["en-US"] = "18d9c86da3df49fab0aaacd9bbe6212728ff307065e9e599ef314905ba0cd720",
        ["es-ES"] = "a49d814b51a886817627d9178ef82d3a6b43ca5438ae24bc991804bcd2584a4f"
    };

    // Hash canônico dos snapshots 1.1.0. Mudam enquanto a 1.1.0 não for publicada (atualize junto do texto, da data e de
    // TermsVersions); depois da publicação, nunca mais.
    private static readonly Dictionary<string, string> Version110Hashes = new()
    {
        ["pt-BR"] = "3404dd3f23f93b35c08cd89fe7decbbea0223e98464bc4e5541972c4b5c082e0",
        ["en-US"] = "378adb2f5b2ec6363d92abecbee46223bf857b64a5b151ba80874aa2d1101946",
        ["es-ES"] = "b20f72d3a23d993698d6f562eb12e52feee1a3bc1189a5b4f6bb891615a742e0"
    };

    private static readonly Dictionary<string, int> Months = new(StringComparer.OrdinalIgnoreCase)
    {
        ["janeiro"] = 1, ["fevereiro"] = 2, ["março"] = 3, ["abril"] = 4, ["maio"] = 5, ["junho"] = 6,
        ["julho"] = 7, ["agosto"] = 8, ["setembro"] = 9, ["outubro"] = 10, ["novembro"] = 11, ["dezembro"] = 12,
        ["january"] = 1, ["february"] = 2, ["march"] = 3, ["april"] = 4, ["may"] = 5, ["june"] = 6,
        ["july"] = 7, ["august"] = 8, ["september"] = 9, ["october"] = 10, ["november"] = 11, ["december"] = 12,
        ["enero"] = 1, ["febrero"] = 2, ["marzo"] = 3, ["mayo"] = 5, ["junio"] = 6,
        ["julio"] = 7, ["septiembre"] = 9, ["octubre"] = 10, ["noviembre"] = 11, ["diciembre"] = 12
    };

    [TestCaseSource(nameof(Languages))]
    public void FrontendTerms_ShouldHaveSameHashAsSnapshotOfCurrentVersion(string language)
    {
        // Cenário: O texto dos Termos exibido pelo frontend comparado à cópia embutida da versão vigente (TermsOfUse:CurrentVersion).
        // Objetivo: Falhar se alguém mudar o texto sem criar uma versão nova (a prova guardada deixaria de ser a que a pessoa viu).
        var frontendJson = ReadFrontendTermsOrIgnore(language);
        var current = ReadCurrentVersionFromApiSettings();
        var snapshot = new EmbeddedTermsSnapshotCatalog().GetSnapshots()
            .Single(s => s.ConsentVersion == current && s.Language == language);

        TermsContentCanonicalizer.ComputeSha256Hex(frontendJson)
            .Should().Be(
                TermsContentCanonicalizer.ComputeSha256Hex(snapshot.Json),
                "o texto do frontend mudou sem uma versão nova dos Termos (crie a próxima versão, snapshot e enum)");
    }

    [TestCaseSource(nameof(Languages))]
    public void CurrentVersionPublishedDate_ShouldMatchTermsLastUpdatedOfFrontend(string language)
    {
        // Cenário: Data de publicação da versão vigente no código comparada ao termsLastUpdated dos Termos (3 idiomas).
        // Objetivo: A data gravada na prova é a mesma que a pessoa viu na tela.
        var frontendJson = ReadFrontendTermsOrIgnore(language);
        var current = ReadCurrentVersionFromApiSettings();
        var published = TermsVersions.GetPublishedAtUtc(current);

        using var document = JsonDocument.Parse(frontendJson);
        var lastUpdated = document.RootElement.GetProperty("ui").GetProperty("termsLastUpdated").GetString()!;

        published.Should().NotBeNull("a versão vigente precisa de data de publicação");
        ParseLastUpdated(lastUpdated).Should().Be(published!.Value.Date);
    }

    [TestCaseSource(nameof(Languages))]
    public void Version100Snapshots_ShouldKeepTheFrozenHash(string language)
    {
        // Cenário: Os arquivos 1.0.0 embutidos (prova do texto antigo).
        // Objetivo: Detectar qualquer edição dos arquivos 1.0.0: o hash canônico é fixo.
        var snapshot = new EmbeddedTermsSnapshotCatalog().GetSnapshots()
            .Single(s => s.ConsentVersion == TermsConsentVersionType.V1_0_0 && s.Language == language);

        TermsContentCanonicalizer.ComputeSha256Hex(snapshot.Json).Should().Be(Version100Hashes[language]);
    }

    [Test]
    public void FrontendEnvironments_ShouldUseTheSameTermsVersionAsTheBackendCurrentVersion()
    {
        // Cenário: currentVersion dos environments do frontend comparado à TermsOfUse:CurrentVersion da API.
        // Objetivo: O frontend envia a versão vigente; senão o aceite seria recusado (versão explícita diferente) ou repetido sem fim.
        var environmentsDir = Path.Combine(FrontendRoot(), "src", "environments");
        if (!Directory.Exists(environmentsDir))
        {
            Assert.Inconclusive($"Frontend environments folder not found at {environmentsDir}.");
        }

        var expected = TermsVersions.ToText(ReadCurrentVersionFromApiSettings());
        var files = new[] { "environment.ts", "environment.prod.ts" };
        using (Assert.EnterMultipleScope())
        {
            foreach (var file in files)
            {
                var content = File.ReadAllText(Path.Combine(environmentsDir, file));
                var match = CurrentVersionRegex().Match(content);
                match.Success.Should().BeTrue($"{file} must declare terms currentVersion");
                match.Groups[1].Value.Should().Be(expected, $"{file} must match TermsOfUse:CurrentVersion");
            }
        }
    }

    [TestCaseSource(nameof(Languages))]
    public void Version110Snapshots_ShouldMatchTheFixedHashUntilPublication(string language)
    {
        // Cenário: Os snapshots 1.1.0 embutidos antes da publicação.
        // Objetivo: Qualquer edição acidental do snapshot falha; edição intencional antes da publicação exige atualizar este hash.
        var snapshot = new EmbeddedTermsSnapshotCatalog().GetSnapshots()
            .Single(s => s.ConsentVersion == TermsConsentVersionType.V1_1_0 && s.Language == language);

        TermsContentCanonicalizer.ComputeSha256Hex(snapshot.Json).Should().Be(Version110Hashes[language]);
    }

    [Test]
    public void ApiSettings_ShouldDeclareKnownVersionsWithMinimumNotGreaterThanCurrent()
    {
        // Cenário: appsettings.json versionado da API.
        // Objetivo: Passa pela mesma validação executada na subida (versões conhecidas; mínima <= vigente).
        var options = ReadOptionsFromApiSettings();

        var result = new TermsOfUseOptionsValidator().Validate(null, options);

        result.Succeeded.Should().BeTrue(string.Join("; ", result.Failures ?? []));
    }

    private static string FrontendRoot() => Path.GetFullPath(Path.Combine(
        TestContext.CurrentContext.TestDirectory, "..", "..", "..", "..", "..", "..", "frontend"));

    private static string ReadFrontendTermsOrIgnore(string language)
    {
        var path = Path.Combine(FrontendRoot(), "src", "assets", "i18n", "pages", "info", "terms", $"{language}.json");
        if (!File.Exists(path))
        {
            Assert.Inconclusive($"Frontend terms file not found at {path}; parity not verified.");
        }

        return File.ReadAllText(path);
    }

    private static TermsOfUseOptions ReadOptionsFromApiSettings()
    {
        var path = Path.GetFullPath(Path.Combine(
            TestContext.CurrentContext.TestDirectory,
            "..", "..", "..", "..", "..", "APIs", "KinkConsentManager.API", "appsettings.json"));
        File.Exists(path).Should().BeTrue($"appsettings.json must exist at {path}");

        using var document = JsonDocument.Parse(File.ReadAllText(path));
        var section = document.RootElement.GetProperty(TermsOfUseOptions.SectionName);
        return new TermsOfUseOptions
        {
            CurrentVersion = section.GetProperty("CurrentVersion").GetString()!,
            MinimumRequiredVersion = section.GetProperty("MinimumRequiredVersion").GetString()
        };
    }

    private static TermsConsentVersionType ReadCurrentVersionFromApiSettings() =>
        ReadOptionsFromApiSettings().ResolveCurrentVersion();

    [GeneratedRegex(@"currentVersion:\s*'([^']+)'")]
    private static partial Regex CurrentVersionRegex();

    [GeneratedRegex(@"^(\d{1,2}) de (\p{L}+) de (\d{4})$")]
    private static partial Regex LatinDateRegex();

    [GeneratedRegex(@"^(\p{L}+) (\d{1,2}), (\d{4})$")]
    private static partial Regex EnglishDateRegex();

    private static DateTime ParseLastUpdated(string text)
    {
        var value = text[(text.IndexOf(':', StringComparison.Ordinal) + 1)..].Trim();

        var latin = LatinDateRegex().Match(value);
        if (latin.Success)
        {
            return new DateTime(
                int.Parse(latin.Groups[3].Value, CultureInfo.InvariantCulture),
                Months[latin.Groups[2].Value],
                int.Parse(latin.Groups[1].Value, CultureInfo.InvariantCulture));
        }

        var english = EnglishDateRegex().Match(value);
        english.Success.Should().BeTrue($"unexpected termsLastUpdated format: '{text}'");
        return new DateTime(
            int.Parse(english.Groups[3].Value, CultureInfo.InvariantCulture),
            Months[english.Groups[1].Value],
            int.Parse(english.Groups[2].Value, CultureInfo.InvariantCulture));
    }
}
