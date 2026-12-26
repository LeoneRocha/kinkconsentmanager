using System.Diagnostics;
using System.Text.RegularExpressions;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Options;
using NUnit.Framework;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed partial class ContactMarkdownRendererTests
{
    private ContactMarkdownRenderer _sut = null!;

    [SetUp]
    public void SetUp()
    {
        _sut = new ContactMarkdownRenderer(Options.Create(new ContactSupportOptions()));
    }

    [Test]
    public void Render_WhenNestingIsExcessive_ShouldThrowValidationException()
    {
        // Cenário: Markdown com centenas de citações aninhadas.
        // Objetivo: Erro de validação próprio, sem ArgumentException do Markdig.
        var input = string.Concat(Enumerable.Repeat("> ", 1_000)) + "texto";

        var act = () => _sut.Render(input);

        act.Should().Throw<ContactMarkdownTooComplexException>();
    }

    [Test]
    public void Render_WhenInputContainsXssAndRemoteImages_ShouldStripDangerousMarkup()
    {
        // Cenário: Markdown contendo script, iframe, onerror, style, javascript:, data:, imagem externa e atributo genérico.
        // Objetivo: Nenhum vetor executável ou <img> permanece no HTML de saída.
        const string input = """
            <script>alert(1)</script>
            <iframe src="https://evil.example"></iframe>
            <img src="x" onerror="alert(2)">
            [click](javascript:alert(3))
            [data](data:text/html,<script>alert(4)</script>)
            ![tracker](https://evil.example/pixel.png)
            **texto**{style=color:red}
            """;

        var html = _sut.Render(input);

        html.Should().NotContain("<script");
        html.Should().NotContain("<iframe");
        html.Should().NotContain("<img");
        html.Should().Contain("&lt;script&gt;alert(1)&lt;/script&gt;");
        html.Should().NotContain("javascript:");
        html.Should().NotContain("data:text/html");
        html.Should().NotContain("evil.example/pixel.png");
        html.Should().NotContain("style=\"");
        html.Should().NotContain("<strong style=");
    }

    [Test]
    public void Render_WhenUsingEditorPluginSyntax_ShouldNormalizeForEmail()
    {
        // Cenário: Cor inline, marcadores de células mescladas, blocos chart/uml, link válido e task list.
        // Objetivo: Manter texto legível sem estilos/tags perigosas, adicionar rel/target nos links e converter checkboxes.
        const string input = """
            <span style="color: #e11d48">Texto colorido</span>

            | @cols=2:Cabeçalho |
            | --- |
            | @rows=2:Célula |

            $$chart
            series: 1, 2, 3
            $$

            $$uml
            A -> B
            $$

            - [x] Feito
            - [ ] Pendente

            [Site](https://example.com) e [Mail](mailto:suporte@example.com)
            """;

        var html = _sut.Render(input);

        html.Should().Contain("Texto colorido");
        html.Should().NotContain("style=");
        html.Should().NotContain("@cols=");
        html.Should().NotContain("@rows=");
        html.Should().Contain("series: 1, 2, 3");
        html.Should().Contain("A -&gt; B");
        html.Should().Contain("[x]");
        html.Should().Contain("[ ]");
        html.Should().NotContain("<input");
        html.Should().Contain("target=\"_blank\"");
        html.Should().Contain("rel=\"noopener noreferrer\"");
        html.Should().Contain("href=\"https://example.com\"");
        html.Should().Contain("href=\"mailto:suporte@example.com\"");
    }

    [Test]
    public void Render_WhenValidInlineImageProvided_ShouldRenderBase64ImgAfterSanitization()
    {
        // Cenário: Referência kcm-image:1 com mapa de imagem recriada em memória e alt contendo caracteres HTML.
        // Objetivo: Embutir <img src="data:image/png;base64,..."> apenas pós-sanitização, com alt codificado e sem aceitar <img>/<data:> do usuário.
        const string input = "Veja: ![Erro <b>grave</b>](kcm-image:1) e ![fake](data:image/png;base64,AAAA) <img src=\"https://evil.example/x.png\">";
        var sampleBytes = new byte[] { 137, 80, 78, 71 };
        var images = new Dictionary<int, KinkConsentManager.Core.Domain.Interfaces.Services.ContactInlineImage>
        {
            [1] = new("image/png", sampleBytes)
        };

        var html = _sut.Render(input, images);

        var expectedBase64 = Convert.ToBase64String(sampleBytes);
        html.Should().Contain($"<img src=\"data:image/png;base64,{expectedBase64}\" alt=\"Erro &lt;b&gt;grave&lt;/b&gt;\" style=\"max-width:100%;height:auto;\" />");
        html.Should().NotContain("AAAA");
        html.Should().NotContain("<img src=\"https://evil.example/x.png\">");
    }

    [Test]
    public void Render_WhenHostileTenThousandCharInput_ShouldCompleteQuickly()
    {
        // Cenário: Entrada de 10.000 caracteres repetindo símbolos hostis.
        // Objetivo: Processar sem retrocesso catastrófico em menos de 2 segundos.
        var hostile = new string('[', 5000) + new string('*', 5000);
        var sw = Stopwatch.StartNew();

        var html = _sut.Render(hostile);
        sw.Stop();

        html.Should().NotBeNull();
        sw.Elapsed.Should().BeLessThan(TimeSpan.FromSeconds(2));
    }

    [TestCase("![a](kcm-image:1)")]
    [TestCase("![a]( kcm-image:1 )")]
    public void Render_WhenSameImageIsCitedManyTimes_ShouldEmbedItOnlyOnce(string repeatedReference)
    {
        // Cenário: A mesma imagem é citada 300 vezes.
        // Objetivo: O base64 é copiado uma única vez, sem amplificar o HTML.
        var markdown = string.Join("\n", Enumerable.Repeat(repeatedReference, 300));
        var images = CreateImages(1, 1_000);

        var html = _sut.Render(markdown, images);

        ImageTagRegex().Count(html).Should().Be(1);
        html.Length.Should().BeLessThan(10_000);
    }

    [Test]
    public void FindImageReferences_WhenReferencesAreDisguised_ShouldListEveryOccurrence()
    {
        // Cenário: Referências com espaços e com marcação removida no pré-processamento.
        // Objetivo: A pré-checagem enxerga o mesmo que o renderizador.
        const string markdown = "![a](kcm-image:1) ![b]( kcm-image:1 ) ![c](kcm-image:</span>1)";

        var references = ContactMarkdownRenderer.FindImageReferences(markdown);

        references.Should().Equal(1, 1, 1);
    }

    [Test]
    public void Render_WhenUserTypesPlaceholderMarker_ShouldKeepItAsText()
    {
        // Cenário: Usuário digita o marcador interno (formato antigo e formato atual com outro nonce).
        // Objetivo: Texto digitado nunca vira imagem.
        var typed = "KCMIMGTOKEN1X0ENDKCMIMG e KCMIMG" + new string('A', 32) + "X0END";
        var images = CreateImages(1, 100);

        var html = _sut.Render($"![a](kcm-image:1) {typed}", images);

        ImageTagRegex().Count(html).Should().Be(1);
        html.Should().Contain(typed);
    }

    [TestCase("[link](https://example.com/![a](kcm-image:1))")]
    [TestCase("<https://example.com/![a](kcm-image:1)>")]
    public void Render_WhenImageReferenceIsInsideHref_ShouldNotBreakHtml(string markdown)
    {
        // Cenário: Referência de imagem dentro do endereço de um link.
        // Objetivo: A imagem nunca entra em atributo e nenhum marcador sobra no href.
        var images = CreateImages(1, 100);

        var html = _sut.Render(markdown, images);

        LeakedHrefRegex().IsMatch(html).Should().BeFalse();
        html.Should().Contain("href=\"https://example.com/");
    }

    [Test]
    public void Render_WhenImageIsTheLinkText_ShouldEmbedImageInsideAnchor()
    {
        // Cenário: Imagem usada como texto de um link.
        // Objetivo: A imagem entra como conteúdo do link, mantendo o HTML válido.
        var images = CreateImages(1, 100);

        var html = _sut.Render("[![a](kcm-image:1)](https://example.com)", images);

        html.Should().Contain("href=\"https://example.com\"");
        html.Should().Contain("<img src=\"data:image/png;base64,");
        html.Should().Contain("</a>");
    }

    [Test]
    public void Render_WhenMaximumLegitimateImagesAreCited_ShouldEmbedAll()
    {
        // Cenário: Máximo de imagens distintas, já recriadas com quatro vezes o limite de bytes recebidos.
        // Objetivo: Mensagem válida no limite passa pelo teto do HTML.
        var images = CreateImages(3, 1_200_000);
        const string markdown = "![a](kcm-image:1) ![b](kcm-image:2) ![c](kcm-image:3)";

        var html = _sut.Render(markdown, images);

        ImageTagRegex().Count(html).Should().Be(3);
    }

    [Test]
    public void Render_WhenImagesExceedHtmlCeiling_ShouldThrow()
    {
        // Cenário: Imagens recriadas muito acima do crescimento tolerado.
        // Objetivo: Recusar antes de montar o base64.
        var images = CreateImages(3, 3_000_000);
        const string markdown = "![a](kcm-image:1) ![b](kcm-image:2) ![c](kcm-image:3)";

        var act = () => _sut.Render(markdown, images);

        act.Should().Throw<ContactHtmlTooLargeException>();
    }

    [GeneratedRegex("<img ")]
    private static partial Regex ImageTagRegex();

    [GeneratedRegex("href=\"[^\"]*(<img|data:|KCMIMG)")]
    private static partial Regex LeakedHrefRegex();

    private static Dictionary<int, ContactInlineImage> CreateImages(int count, int size) =>
        Enumerable.Range(1, count).ToDictionary(i => i, _ => new ContactInlineImage("image/png", new byte[size]));
}
