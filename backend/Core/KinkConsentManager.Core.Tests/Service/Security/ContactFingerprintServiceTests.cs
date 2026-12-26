using System.Security.Cryptography;
using System.Text;
using KinkConsentManager.Core.Domain.Enums;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using NUnit.Framework;
using SmartCoreHub.Core.SDK.Domain.Security.Protection;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed class ContactFingerprintServiceTests
{
    private ContactFingerprintService _sut = null!;

    [SetUp]
    public void SetUp()
    {
        var hasherMock = new Mock<IIdentifierHasher>();
        hasherMock.SetupGet(h => h.CurrentVersion).Returns(1);
        hasherMock
            .Setup(h => h.Compute(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<int>()))
            .Returns((string purpose, string value, int version) =>
                Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes($"{purpose}:{version}:{value}"))));

        _sut = new ContactFingerprintService(hasherMock.Object, NullLogger<ContactFingerprintService>.Instance);
    }

    [Test]
    public void ComputeOriginHash_ShouldNormalizeMappedIpv4AndIpv6Prefix64()
    {
        // Cenário: IPv4 puro vs mapeado em IPv6, dois IPv6 no mesmo /64, um em /64 diferente e IP ausente.
        // Objetivo: Mesmo hash para equivalentes, hash distinto para /64 diferente e fallback fixo para IP vazio.
        var ipv4 = _sut.ComputeOriginHash("203.0.113.10");
        var mapped = _sut.ComputeOriginHash("::ffff:203.0.113.10");
        var v6A = _sut.ComputeOriginHash("2001:db8:abcd:0012::1");
        var v6B = _sut.ComputeOriginHash("2001:db8:abcd:0012:ffff:ffff:ffff:ffff");
        var v6Other = _sut.ComputeOriginHash("2001:db8:abcd:0013::1");
        var missingA = _sut.ComputeOriginHash(null);
        var missingB = _sut.ComputeOriginHash("   ");

        mapped.Should().Be(ipv4);
        v6B.Should().Be(v6A);
        v6Other.Should().NotBe(v6A);
        missingB.Should().Be(missingA);
        _sut.ComputeOriginShortHash(ipv4).Should().HaveLength(12);
    }

    [Test]
    public void ComputeContentHash_ShouldIgnoreCaseSpacesUnicodeFormAndInvisibleChars()
    {
        // Cenário: Mesmo conteúdo com variações de caixa, espaços extras, caractere invisível (\u200B) e forma Unicode.
        // Objetivo: Gerar exatamente o mesmo hash; categoria diferente gera hash diferente.
        var h1 = _sut.ComputeContentHash(ContactSupportCategory.Help, "Erro no login", "Não consigo entrar hoje na conta.");
        var h2 = _sut.ComputeContentHash(ContactSupportCategory.Help, "  ERRO   no\tlogin ", "não\u200B   consigo\n\nentrar hoje na conta.");
        var otherCategory = _sut.ComputeContentHash(ContactSupportCategory.Complaint, "Erro no login", "Não consigo entrar hoje na conta.");

        h2.Should().Be(h1);
        otherCategory.Should().NotBe(h1);
    }
}
