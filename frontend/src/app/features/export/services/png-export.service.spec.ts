import { TestBed } from '@angular/core/testing';
import { FileDownloadService } from './file-download.service';
import { PNG_RENDERER, PngExportService, resolvePngPixelRatio } from './png-export.service';

describe('PngExportService', () => {
  let service: PngExportService;
  let rendererMock: jest.Mock<Promise<string>, [HTMLElement]>;
  let fileDownloadMock: { downloadDataUrl: jest.Mock; downloadBlob: jest.Mock };

  beforeEach(() => {
    rendererMock = jest
      .fn<Promise<string>, [HTMLElement]>()
      .mockResolvedValue('data:image/png;base64,MOCKPNG');
    fileDownloadMock = {
      downloadDataUrl: jest.fn(),
      downloadBlob: jest.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: PNG_RENDERER, useValue: rendererMock },
        { provide: FileDownloadService, useValue: fileDownloadMock },
      ],
    });

    service = TestBed.inject(PngExportService);
  });

  it('should render the target element and trigger download with custom filename', async () => {
    const el = document.createElement('div');
    const result = await service.exportElementAsPng(el, 'my-checklist');

    expect(rendererMock).toHaveBeenCalledWith(el);
    expect(fileDownloadMock.downloadDataUrl).toHaveBeenCalledWith(
      'data:image/png;base64,MOCKPNG',
      'my-checklist.png',
    );
    expect(result).toEqual({
      format: 'png',
      filename: 'my-checklist.png',
      success: true,
    });
  });

  it('should use a default dated .png filename when filename is omitted', async () => {
    const el = document.createElement('div');
    const result = await service.exportElementAsPng(el);

    expect(result.success).toBe(true);
    expect(result.filename).toMatch(/^kink-consent-checklist-\d{4}-\d{2}-\d{2}\.png$/);
    expect(fileDownloadMock.downloadDataUrl).toHaveBeenCalledWith(
      'data:image/png;base64,MOCKPNG',
      result.filename,
    );
  });

  it('should return a failure ExportResult when the PNG renderer rejects', async () => {
    rendererMock.mockRejectedValueOnce(new Error('Canvas tainted'));
    const el = document.createElement('div');

    const result = await service.exportElementAsPng(el, 'broken.png');

    expect(fileDownloadMock.downloadDataUrl).not.toHaveBeenCalled();
    expect(result).toEqual({
      format: 'png',
      filename: 'broken.png',
      success: false,
      errorMessage: 'Canvas tainted',
    });
  });

  it('should return a failure ExportResult when renderer resolves an empty string', async () => {
    rendererMock.mockResolvedValueOnce('');
    const el = document.createElement('div');

    const result = await service.exportElementAsPng(el, 'empty.png');

    expect(fileDownloadMock.downloadDataUrl).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    expect(result.errorMessage).toContain('empty');
  });

  it('should return a failure ExportResult when element is missing', async () => {
    const result = await service.exportElementAsPng(null as unknown as HTMLElement, 'missing.png');

    expect(rendererMock).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
    expect(result.filename).toBe('missing.png');
  });

  it('should use pixelRatio 2 on non-iOS and cap canvas dimensions/area on iOS/iPadOS', () => {
    const uaSpy = jest.spyOn(navigator, 'userAgent', 'get');

    uaSpy.mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
    expect(resolvePngPixelRatio(1200, 8000)).toBe(2);

    uaSpy.mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)');
    expect(resolvePngPixelRatio(1200, 1200)).toBe(2);

    // Checklist longo continua legível e dentro dos limites; altura extrema não usa piso.
    for (const height of [8000, 30_000, 200_000]) {
      const ratio = resolvePngPixelRatio(1200, height);
      expect(1200 * ratio * (height * ratio)).toBeLessThanOrEqual(15_000_001);
      expect(height * ratio).toBeLessThanOrEqual(16_384.001);
    }
    expect(1200 * resolvePngPixelRatio(1200, 8000)).toBeGreaterThan(1200);

    uaSpy.mockRestore();
  });

  // Cenário: o canvas estoura o limite do navegador e o renderizador devolve uma imagem vazia.
  // Objetivo: falhar com mensagem traduzível em vez de anunciar sucesso.
  it.each(['data:,', 'data:image/png;base64,'])(
    'should fail when the renderer returns the empty output %s',
    async (dataUrl) => {
      // Arrange
      rendererMock.mockResolvedValue(dataUrl);

      // Act
      const result = await service.exportElementAsPng(document.createElement('div'), 'a.png');

      // Assert
      expect(result.success).toBe(false);
      expect(result.errorKey).toBe('exportEmptyImageError');
      expect(fileDownloadMock.downloadDataUrl).not.toHaveBeenCalled();
    },
  );

  // Cenário: entrega pendente no iOS.
  // Objetivo: repassar a promessa do desfecho no resultado.
  it('should expose the pending delivery in the result', async () => {
    // Arrange
    const delivery = Promise.resolve('cancelled');
    fileDownloadMock.downloadDataUrl.mockReturnValue(delivery);

    // Act
    const result = await service.exportElementAsPng(document.createElement('div'), 'a.png');

    // Assert
    expect(result.delivery).toBe(delivery);
  });
});
