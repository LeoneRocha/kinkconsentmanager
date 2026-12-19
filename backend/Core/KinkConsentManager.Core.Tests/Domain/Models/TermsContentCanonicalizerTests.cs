using System.Text.Json;
using KinkConsentManager.Core.Domain.Models;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Domain.Models;

[TestFixture]
public sealed class TermsContentCanonicalizerTests
{
    [Test]
    public void ComputeSha256Hex_WhenKeyOrderDiffers_ShouldReturnSameHash()
    {
        // Cenário: Dois JSON com as mesmas chaves (inclusive aninhadas) em ordens diferentes.
        // Objetivo: O hash não depende da ordem das chaves.
        const string first = """{"b":"dois","a":{"y":1,"x":"um"}}""";
        const string second = """{"a":{"x":"um","y":1},"b":"dois"}""";

        var hashFirst = TermsContentCanonicalizer.ComputeSha256Hex(first);
        var hashSecond = TermsContentCanonicalizer.ComputeSha256Hex(second);

        hashFirst.Should().Be(hashSecond);
        hashFirst.Should().MatchRegex("^[0-9a-f]{64}$");
    }

    [Test]
    public void ComputeSha256Hex_WhenTextChangesByOneCharacter_ShouldReturnDifferentHash()
    {
        // Cenário: Texto igual, exceto por um caractere.
        // Objetivo: O hash é sensível ao conteúdo.
        var original = TermsContentCanonicalizer.ComputeSha256Hex("""{"a":"Termos de Uso"}""");
        var changed = TermsContentCanonicalizer.ComputeSha256Hex("""{"a":"Termos de uso"}""");

        changed.Should().NotBe(original);
    }

    [Test]
    public void ComputeSha256Hex_WhenLineEndingsAreCrlfOrLf_ShouldReturnSameHash()
    {
        // Cenário: O mesmo arquivo gravado com CRLF (core.autocrlf=true no Windows) e com LF, inclusive com BOM.
        // Objetivo: O hash é idêntico, pois quebras de linha entre tokens não entram no texto canônico.
        const string lf = "{\n  \"a\": \"texto\",\n  \"b\": [\n    \"x\",\n    \"y\"\n  ]\n}\n";
        var crlf = lf.Replace("\n", "\r\n", StringComparison.Ordinal);
        var withBom = "\uFEFF" + crlf;

        var hashLf = TermsContentCanonicalizer.ComputeSha256Hex(lf);

        using (Assert.EnterMultipleScope())
        {
            TermsContentCanonicalizer.ComputeSha256Hex(crlf).Should().Be(hashLf);
            TermsContentCanonicalizer.ComputeSha256Hex(withBom).Should().Be(hashLf);
        }
    }

    [Test]
    public void Canonicalize_WhenTextIsDecomposedUnicode_ShouldNormalizeToNfc()
    {
        // Cenário: "é" escrito como e + acento combinante (NFD) e como caractere único (NFC).
        // Objetivo: Ambos geram o mesmo texto canônico.
        var nfd = "{\"a\":\"cafe\u0301\"}";
        var nfc = "{\"a\":\"caf\u00e9\"}";

        TermsContentCanonicalizer.Canonicalize(nfd).Should().Be(TermsContentCanonicalizer.Canonicalize(nfc));
    }

    [Test]
    public void Canonicalize_WhenJsonIsPrettyPrinted_ShouldProduceCompactSortedJsonWithoutEscapingAccents()
    {
        // Cenário: JSON indentado com chaves fora de ordem e acentos.
        // Objetivo: Saída compacta, ordenada e com acentos preservados.
        var result = TermsContentCanonicalizer.Canonicalize("{\n \"z\": \"ação\",\n \"a\": [1, true, null]\n}");

        result.Should().Be("{\"a\":[1,true,null],\"z\":\"ação\"}");
    }

    [Test]
    public void Canonicalize_WhenObjectHasDuplicateKeys_ShouldThrowJsonException()
    {
        // Cenário: Objeto com chave duplicada (ambíguo).
        // Objetivo: Falha em vez de escolher um valor.
        var act = () => TermsContentCanonicalizer.Canonicalize("""{"a":"1","a":"2"}""");

        act.Should().Throw<JsonException>();
    }

    [TestCase("pt-BR", "pt-BR")]
    [TestCase("en-us", "en-US")]
    [TestCase(" es-ES ", "es-ES")]
    [TestCase("fr-FR", null)]
    [TestCase("pt", null)]
    [TestCase("", null)]
    [TestCase(null, null)]
    public void TermsLanguages_Normalize_ShouldAcceptOnlySupportedLanguages(string? raw, string? expected)
    {
        // Cenário: Idiomas suportados, variações de caixa e valores inválidos ou ausentes.
        // Objetivo: Só pt-BR, en-US e es-ES são aceitos; o resto vira nulo, sem presumir idioma.
        TermsLanguages.Normalize(raw).Should().Be(expected);
    }
}
