using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Domain.Models;
using KinkConsentManager.Core.Infrastructure.Terms;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Infrastructure;

[TestFixture]
public sealed class TermsDocumentTests
{
    [Test]
    public void EmbeddedCatalog_ShouldExposeVersions100And110InThreeLanguages()
    {
        // Cenário: Recursos embutidos do assembly.
        // Objetivo: Há exatamente as cópias 1.0.0 e 1.1.0 de pt-BR, en-US e es-ES, com JSON não vazio (cópias congeladas para os testes de hash).
        var snapshots = new EmbeddedTermsSnapshotCatalog().GetSnapshots();

        using (Assert.EnterMultipleScope())
        {
            snapshots.Should().HaveCount(6);
            foreach (var version in new[] { TermsConsentVersionType.V1_0_0, TermsConsentVersionType.V1_1_0 })
            {
                snapshots.Where(s => s.ConsentVersion == version).Select(s => s.Language)
                    .Should().BeEquivalentTo(TermsLanguages.Supported);
            }

            snapshots.Should().OnlyContain(s => s.Json.Length > 100);
        }
    }
}
