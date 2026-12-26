using System.Text;
using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using KinkConsentManager.Core.Service.Security;
using Microsoft.Extensions.Options;
using NUnit.Framework;
using SkiaSharp;

namespace KinkConsentManager.Core.Tests.Service.Security;

[TestFixture]
public sealed class ContactImageProcessorTests
{
    [Test]
    public async Task ValidateAndReencodeAsync_WhenValidPngJpegWebp_ShouldReencodeAndStripTrailingPayload()
    {
        // Cenário: PNG com bytes extras (payload malicioso no fim), JPEG e WebP válidos gerados via SkiaSharp.
        // Objetivo: Aceitar os 3 formatos, re-encodar em imagens limpas e remover o payload residual.
        var png = CreateSampleImage(SKEncodedImageFormat.Png);
        var trailing = Encoding.UTF8.GetBytes("TRAILING_SCRIPT_PAYLOAD");
        var pngWithTrailing = png.Concat(trailing).ToArray();
        var jpeg = CreateSampleImage(SKEncodedImageFormat.Jpeg);
        var webp = CreateSampleImage(SKEncodedImageFormat.Webp);

        using var sut = CreateProcessor();

        var result = await sut.ValidateAndReencodeAsync(
        [
            new ContactRawImage(1, "png", pngWithTrailing),
            new ContactRawImage(2, "jpg", jpeg),
            new ContactRawImage(3, "webp", webp)
        ]);

        result.Success.Should().BeTrue();
        result.Images.Should().HaveCount(3);
        result.Images[0].ContentType.Should().Be("image/png");
        result.Images[1].ContentType.Should().Be("image/jpeg");
        result.Images[2].ContentType.Should().Be("image/webp");
        Encoding.UTF8.GetString(result.Images[0].Data).Should().NotContain("TRAILING_SCRIPT_PAYLOAD");
    }

    [Test]
    public async Task ValidateAndReencodeAsync_WhenDisguisedHtmlSvgOrGif_ShouldRejectAsInvalid()
    {
        // Cenário: Conteúdo HTML, SVG ou GIF enviado como imagem.
        // Objetivo: Rejeitar sempre por magic bytes como Invalid.
        using var sut = CreateProcessor();

        var htmlResult = await sut.ValidateAndReencodeAsync([new ContactRawImage(1, "a", Encoding.UTF8.GetBytes("<html></html>"))]);
        var svgResult = await sut.ValidateAndReencodeAsync([new ContactRawImage(1, "b", Encoding.UTF8.GetBytes("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))]);
        var gifResult = await sut.ValidateAndReencodeAsync([new ContactRawImage(1, "c", Encoding.ASCII.GetBytes("GIF89a\x01\x00\x01\x00"))]);

        htmlResult.Success.Should().BeFalse();
        htmlResult.Error.Should().Be(ContactImageProcessingError.Invalid);
        svgResult.Success.Should().BeFalse();
        svgResult.Error.Should().Be(ContactImageProcessingError.Invalid);
        gifResult.Success.Should().BeFalse();
        gifResult.Error.Should().Be(ContactImageProcessingError.Invalid);
    }

    [Test]
    public async Task ValidateAndReencodeAsync_WhenDisabledOrOverLimits_ShouldReturnExpectedError()
    {
        // Cenário: Recurso desligado, mais de 3 imagens ou soma de bytes acima do limite.
        // Objetivo: Retornar Disabled e LimitExceeded sem abrir o decodificador.
        var sample = CreateSampleImage(SKEncodedImageFormat.Png);

        using var disabledSut = CreateProcessor(enabled: false);
        var disabledResult = await disabledSut.ValidateAndReencodeAsync([new ContactRawImage(1, "a", sample)]);
        disabledResult.Error.Should().Be(ContactImageProcessingError.Disabled);

        using var countSut = CreateProcessor(maxCount: 3);
        var tooMany = await countSut.ValidateAndReencodeAsync(
        [
            new ContactRawImage(1, "1", sample),
            new ContactRawImage(2, "2", sample),
            new ContactRawImage(3, "3", sample),
            new ContactRawImage(4, "4", sample)
        ]);
        tooMany.Error.Should().Be(ContactImageProcessingError.LimitExceeded);

        using var sizeSut = CreateProcessor(maxTotalBytes: 10);
        var tooLarge = await sizeSut.ValidateAndReencodeAsync([new ContactRawImage(1, "1", sample)]);
        tooLarge.Error.Should().Be(ContactImageProcessingError.LimitExceeded);
    }

    private static ContactImageProcessor CreateProcessor(
        bool enabled = true,
        int maxCount = 3,
        int maxTotalBytes = 900_000) =>
        new(Options.Create(new ContactSupportOptions
        {
            Images = new ContactImageOptions
            {
                Enabled = enabled,
                MaxCount = maxCount,
                MaxTotalBytes = maxTotalBytes,
                MaxConcurrentProcessing = 2,
                ProcessingTimeoutSeconds = 10
            }
        }));

    private static byte[] CreateSampleImage(SKEncodedImageFormat format)
    {
        using var bitmap = new SKBitmap(16, 16);
        using var canvas = new SKCanvas(bitmap);
        canvas.Clear(SKColors.Crimson);
        canvas.Flush();
        using var image = SKImage.FromBitmap(bitmap);
        using var data = image.Encode(format, 90);
        return data.ToArray();
    }
}
