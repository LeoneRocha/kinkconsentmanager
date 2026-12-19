using System.Reflection;
using System.Text;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Service.Security;

namespace KinkConsentManager.Core.Infrastructure.Terms;

/// <summary>
/// Cópias congeladas das versões 1.0.0 e 1.1.0 dos Termos (só para testes de hash e paridade; o conteúdo do aceite vem do <see cref="LegalDocumentCatalog"/>).
/// Lê os arquivos de <c>Infrastructure/Resources/TermsSnapshots/&lt;versão&gt;/&lt;idioma&gt;.json</c> embutidos no assembly
/// (nome lógico <c>TermsSnapshots/&lt;versão&gt;/&lt;idioma&gt;.json</c>, definido no csproj).
/// </summary>
public sealed class EmbeddedTermsSnapshotCatalog
{
    private const string Prefix = "TermsSnapshots/";
    private const string Extension = ".json";

    private readonly Lazy<IReadOnlyList<TermsSnapshot>> _snapshots = new(Load);

    /// <summary>Lista todas as cópias embutidas.</summary>
    public IReadOnlyList<TermsSnapshot> GetSnapshots() => _snapshots.Value;

    private static List<TermsSnapshot> Load()
    {
        var assembly = typeof(EmbeddedTermsSnapshotCatalog).Assembly;
        var result = new List<TermsSnapshot>();

        foreach (var name in assembly.GetManifestResourceNames()
                     .Where(n => n.StartsWith(Prefix, StringComparison.Ordinal) && n.EndsWith(Extension, StringComparison.Ordinal))
                     .Order(StringComparer.Ordinal))
        {
            var parts = name[Prefix.Length..^Extension.Length].Split('/');
            if (parts.Length != 2
                || !TermsConsentHelper.TryParseVersion(parts[0], out var version)
                || TermsLanguages.Normalize(parts[1]) is not { } language)
            {
                throw new InvalidOperationException($"Unexpected terms snapshot resource name '{name}'.");
            }

            using var stream = assembly.GetManifestResourceStream(name)
                ?? throw new InvalidOperationException($"Terms snapshot resource '{name}' could not be opened.");
            using var reader = new StreamReader(stream, Encoding.UTF8);
            result.Add(new TermsSnapshot(version, language, reader.ReadToEnd()));
        }

        return result;
    }
}
