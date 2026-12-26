using KinkConsentManager.Core.Domain.Interfaces.Services;
using KinkConsentManager.Core.Domain.Options;
using Microsoft.Extensions.Options;
using SkiaSharp;

namespace KinkConsentManager.Core.Service.Security;

/// <summary>
/// Valida e recria imagens PNG, JPEG e WebP exclusivamente em memória usando SkiaSharp,
/// removendo EXIF/metadados/bytes residuais e aplicando limites de dimensão, quadro único, concorrência e tempo.
/// </summary>
public sealed class ContactImageProcessor : IContactImageProcessor, IDisposable
{
    private const int MaxDimensionPx = 4096;
    private const long MaxPixels = 16_000_000;
    private const int JpegQuality = 88;
    private const int WebpQuality = 88;

    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    private readonly ContactSupportOptions _options;
    private readonly SemaphoreSlim _semaphore;

    /// <summary>Inicializa uma nova instância de <see cref="ContactImageProcessor"/>.</summary>
    /// <param name="options">Opções do formulário de contato.</param>
    public ContactImageProcessor(IOptions<ContactSupportOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? throw new ArgumentNullException(nameof(options));
        var maxConcurrency = Math.Max(1, _options.Images.MaxConcurrentProcessing);
        _semaphore = new SemaphoreSlim(maxConcurrency, maxConcurrency);
    }

    /// <inheritdoc />
    public async Task<ContactImageProcessingResult> ValidateAndReencodeAsync(
        IReadOnlyList<ContactRawImage> images,
        CancellationToken cancellationToken = default)
    {
        if (images is null || images.Count == 0)
        {
            return new ContactImageProcessingResult { Success = true };
        }

        if (!_options.Images.Enabled)
        {
            return Failure(ContactImageProcessingError.Disabled);
        }

        if (images.Count > _options.Images.MaxCount)
        {
            return Failure(ContactImageProcessingError.LimitExceeded);
        }

        long totalBytes = 0;
        foreach (var data in images.Select(image => image.Data))
        {
            if (data is null || data.Length == 0)
            {
                return Failure(ContactImageProcessingError.Invalid);
            }

            totalBytes += data.Length;
            if (totalBytes > _options.Images.MaxTotalBytes)
            {
                return Failure(ContactImageProcessingError.LimitExceeded);
            }
        }

        var timeoutSeconds = Math.Max(1, _options.Images.ProcessingTimeoutSeconds);
        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(timeoutSeconds));

        var acquired = false;
        try
        {
            await _semaphore.WaitAsync(timeoutCts.Token);
            acquired = true;

            var processed = await Task.Run(() => ProcessAllImages(images, timeoutCts.Token), timeoutCts.Token);
            return processed;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            return Failure(ContactImageProcessingError.Invalid);
        }
        finally
        {
            if (acquired)
            {
                _semaphore.Release();
            }
        }
    }

    /// <inheritdoc />
    public void Dispose()
    {
        _semaphore.Dispose();
    }

    private static ContactImageProcessingResult ProcessAllImages(
        IReadOnlyList<ContactRawImage> images,
        CancellationToken cancellationToken)
    {
        var results = new List<ContactProcessedImage>(images.Count);
        foreach (var raw in images)
        {
            cancellationToken.ThrowIfCancellationRequested();

            var format = DetectFormat(raw.Data);
            if (format is null)
            {
                return Failure(ContactImageProcessingError.Invalid);
            }

            var reencoded = ReencodeImage(raw.Data, format.Value);
            if (reencoded is null)
            {
                return Failure(ContactImageProcessingError.Invalid);
            }

            results.Add(new ContactProcessedImage(
                raw.Index,
                raw.AltText,
                format.Value.ContentType,
                reencoded));
        }

        return new ContactImageProcessingResult
        {
            Success = true,
            Images = results
        };
    }

    private static ImageFormatInfo? DetectFormat(ReadOnlySpan<byte> data)
    {
        if (data.Length >= 8 && data[..8].SequenceEqual(PngSignature))
        {
            return new ImageFormatInfo(SKEncodedImageFormat.Png, "image/png", ".png", 100);
        }

        if (data.Length >= 3 && data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF)
        {
            return new ImageFormatInfo(SKEncodedImageFormat.Jpeg, "image/jpeg", ".jpg", JpegQuality);
        }

        if (data.Length >= 12 &&
            data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F' &&
            data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P')
        {
            return new ImageFormatInfo(SKEncodedImageFormat.Webp, "image/webp", ".webp", WebpQuality);
        }

        return null;
    }

    private static byte[]? ReencodeImage(byte[] rawBytes, ImageFormatInfo format)
    {
        using var data = SKData.CreateCopy(rawBytes);
        using var codec = SKCodec.Create(data);
        if (codec is null)
        {
            return null;
        }

        var info = codec.Info;
        if (info.Width <= 0 || info.Height <= 0 ||
            info.Width > MaxDimensionPx || info.Height > MaxDimensionPx ||
            (long)info.Width * info.Height > MaxPixels)
        {
            return null;
        }

        // Rejeita imagens animadas ou multi-página.
        if (codec.FrameCount > 1)
        {
            return null;
        }

        var decodeInfo = new SKImageInfo(info.Width, info.Height, SKColorType.Rgba8888, SKAlphaType.Premul);
        using var decoded = SKBitmap.Decode(codec, decodeInfo);
        if (decoded is null)
        {
            return null;
        }

        using var oriented = ApplyOrientation(decoded, codec.EncodedOrigin);
        using var image = SKImage.FromBitmap(oriented);
        using var encoded = image.Encode(format.SkFormat, format.Quality);
        return encoded?.ToArray();
    }

    private static SKBitmap ApplyOrientation(SKBitmap source, SKEncodedOrigin origin)
    {
        if (origin is SKEncodedOrigin.Default or SKEncodedOrigin.TopLeft)
        {
            var copy = new SKBitmap(source.Info);
            source.CopyTo(copy);
            return copy;
        }

        var swapDimensions = origin is SKEncodedOrigin.LeftTop or SKEncodedOrigin.RightTop
            or SKEncodedOrigin.RightBottom or SKEncodedOrigin.LeftBottom;

        var width = swapDimensions ? source.Height : source.Width;
        var height = swapDimensions ? source.Width : source.Height;

        var target = new SKBitmap(new SKImageInfo(width, height, source.ColorType, source.AlphaType));
        using var canvas = new SKCanvas(target);

        switch (origin)
        {
            case SKEncodedOrigin.TopRight:
                canvas.Translate(width, 0);
                canvas.Scale(-1, 1);
                break;
            case SKEncodedOrigin.BottomRight:
                canvas.Translate(width, height);
                canvas.RotateDegrees(180);
                break;
            case SKEncodedOrigin.BottomLeft:
                canvas.Translate(0, height);
                canvas.Scale(1, -1);
                break;
            case SKEncodedOrigin.LeftTop:
                canvas.Translate(width, 0);
                canvas.RotateDegrees(90);
                canvas.Scale(1, -1);
                break;
            case SKEncodedOrigin.RightTop:
                canvas.Translate(width, 0);
                canvas.RotateDegrees(90);
                break;
            case SKEncodedOrigin.RightBottom:
                canvas.Translate(0, height);
                canvas.RotateDegrees(270);
                canvas.Scale(1, -1);
                break;
            case SKEncodedOrigin.LeftBottom:
                canvas.Translate(0, height);
                canvas.RotateDegrees(270);
                break;
        }

        using var sourceImage = SKImage.FromBitmap(source);
        canvas.DrawImage(sourceImage, 0, 0, new SKSamplingOptions(SKFilterMode.Nearest));
        canvas.Flush();
        return target;
    }

    private static ContactImageProcessingResult Failure(ContactImageProcessingError error) =>
        new() { Success = false, Error = error };

    private readonly record struct ImageFormatInfo(
        SKEncodedImageFormat SkFormat,
        string ContentType,
        string Extension,
        int Quality);
}
