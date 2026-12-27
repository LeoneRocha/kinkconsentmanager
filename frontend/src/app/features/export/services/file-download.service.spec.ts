import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject } from 'rxjs';
import { ExportDeliveryStatus } from '../../../core/models';
import { UiFeedbackHostService } from '../../../core/services';
import { FileDownloadService } from './file-download.service';

describe('FileDownloadService', () => {
  let service: FileDownloadService;
  let doc: Document;

  let openModalMock: jest.Mock<{ afterClosed: () => Observable<unknown> }, [unknown]>;
  let dialogClosed: Subject<ExportDeliveryStatus | undefined>;

  const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15';

  const useIosWindow = (navigatorOverrides: Record<string, unknown> = {}) => {
    const shareMock = jest.fn().mockResolvedValue(undefined);
    const openMock = jest.fn();
    const fakeWindow = {
      navigator: {
        userAgent: IPHONE_UA,
        maxTouchPoints: 5,
        share: shareMock,
        canShare: jest.fn().mockReturnValue(true),
        ...navigatorOverrides,
      },
      open: openMock,
    } as unknown as Window & typeof globalThis;
    jest.spyOn(doc, 'defaultView', 'get').mockReturnValue(fakeWindow);
    return { shareMock, openMock };
  };

  const notAllowed = () => Object.assign(new Error('Not allowed'), { name: 'NotAllowedError' });

  beforeEach(() => {
    dialogClosed = new Subject<ExportDeliveryStatus | undefined>();
    openModalMock = jest.fn((_request: unknown) => ({
      afterClosed: () => dialogClosed.asObservable(),
    }));
    TestBed.configureTestingModule({
      providers: [{ provide: UiFeedbackHostService, useValue: { openCustomModal: openModalMock } }],
    });
    service = TestBed.inject(FileDownloadService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('should create an object URL, click a temporary anchor, remove it, and revoke the URL after grace period for downloadBlob', () => {
    jest.useFakeTimers();
    const mockUrl = 'blob:http://localhost/mock-123';
    const createObjectUrlSpy = jest.spyOn(URL, 'createObjectURL').mockReturnValue(mockUrl);
    const revokeObjectUrlSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const anchor = doc.createElement('a');
    const clickSpy = jest.spyOn(anchor, 'click').mockImplementation(() => {});
    const removeSpy = jest.spyOn(anchor, 'remove');
    const createElementSpy = jest.spyOn(doc, 'createElement').mockReturnValue(anchor);
    const appendSpy = jest.spyOn(doc.body, 'appendChild');

    const blob = new Blob(['{"ok":true}'], { type: 'application/json' });
    const delivery = service.downloadBlob(blob, 'draft.json');

    expect(delivery).toBeNull();
    expect(createObjectUrlSpy).toHaveBeenCalledWith(blob);
    expect(createElementSpy).toHaveBeenCalledWith('a');
    expect(anchor.href).toBe(mockUrl);
    expect(anchor.download).toBe('draft.json');
    expect(appendSpy).toHaveBeenCalledWith(anchor);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).not.toHaveBeenCalled();

    jest.advanceTimersByTime(60_000);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith(mockUrl);
  });

  it('should still clean up anchor and immediately revoke object URL if anchor.click throws', () => {
    const mockUrl = 'blob:http://localhost/fail-456';
    jest.spyOn(URL, 'createObjectURL').mockReturnValue(mockUrl);
    const revokeObjectUrlSpy = jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const anchor = doc.createElement('a');
    jest.spyOn(anchor, 'click').mockImplementation(() => {
      throw new Error('Click blocked');
    });
    const removeSpy = jest.spyOn(anchor, 'remove');
    jest.spyOn(doc, 'createElement').mockReturnValue(anchor);

    const blob = new Blob(['hello'], { type: 'text/plain' });
    expect(() => service.downloadBlob(blob, 'test.txt')).toThrow('Click blocked');
    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith(mockUrl);
  });

  it('should download a Data URL directly via temporary anchor without calling createObjectURL on non-iOS', () => {
    const createObjectUrlSpy = jest.spyOn(URL, 'createObjectURL');
    const anchor = doc.createElement('a');
    const clickSpy = jest.spyOn(anchor, 'click').mockImplementation(() => {});
    const removeSpy = jest.spyOn(anchor, 'remove');
    jest.spyOn(doc, 'createElement').mockReturnValue(anchor);

    const dataUrl = 'data:image/png;base64,AAAA';
    service.downloadDataUrl(dataUrl, 'preview.png');

    expect(createObjectUrlSpy).not.toHaveBeenCalled();
    expect(anchor.href).toBe(dataUrl);
    expect(anchor.download).toBe('preview.png');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  // Cenário: PDF rápido no iPhone, com a ativação do toque ainda válida.
  // Objetivo: compartilhar direto só o arquivo, sem título, URL, texto, object URL ou diálogo.
  it('should share only the file directly on iPhone without creating an object URL', async () => {
    // Arrange
    const createObjectUrlSpy = jest.spyOn(URL, 'createObjectURL');
    const { shareMock } = useIosWindow();

    // Act
    const delivery = service.downloadBlob(
      new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
      'checklist.pdf',
    );

    // Assert
    expect(shareMock).toHaveBeenCalledTimes(1);
    const shareArg = shareMock.mock.calls[0][0] as { files: File[] };
    expect(Object.keys(shareArg)).toEqual(['files']);
    expect(shareArg.files[0].name).toBe('checklist.pdf');
    expect(shareArg.files[0].type).toBe('application/pdf');
    await expect(delivery).resolves.toBe('delivered');
    expect(createObjectUrlSpy).not.toHaveBeenCalled();
    expect(openModalMock).not.toHaveBeenCalled();
  });

  // Cenário: o WebKit recusa o compartilhamento porque a geração demorou.
  // Objetivo: abrir o diálogo com o arquivo pronto, sem nunca abrir ou navegar para um blob.
  it('should open the file ready dialog on NotAllowedError and never open a tab or anchor', async () => {
    // Arrange
    const createElementSpy = jest.spyOn(doc, 'createElement');
    const { shareMock, openMock } = useIosWindow();
    shareMock.mockRejectedValue(notAllowed());

    // Act
    const delivery = service.downloadBlob(new Blob(['png'], { type: 'image/png' }), 'preview.png');
    await Promise.resolve();
    await Promise.resolve();
    dialogClosed.next('delivered');

    // Assert
    await expect(delivery).resolves.toBe('delivered');
    const request = openModalMock.mock.calls[0][0] as { config: { data: { file: File } } };
    expect(request.config.data.file.name).toBe('preview.png');
    expect(openMock).not.toHaveBeenCalled();
    expect(createElementSpy).not.toHaveBeenCalledWith('a');
  });

  // Cenário: a ativação do toque já expirou quando o arquivo fica pronto.
  // Objetivo: não chamar share antes do novo toque; fechar o diálogo vale como cancelamento.
  it('should not call share before a new tap when the user activation has expired', async () => {
    // Arrange
    const { shareMock } = useIosWindow({ userActivation: { isActive: false } });

    // Act
    const delivery = service.downloadBlob(new Blob(['png'], { type: 'image/png' }), 'preview.png');
    dialogClosed.next(undefined);

    // Assert
    await expect(delivery).resolves.toBe('cancelled');
    expect(shareMock).not.toHaveBeenCalled();
    expect(openModalMock).toHaveBeenCalledTimes(1);
  });

  // Cenário: a pessoa fecha a folha de compartilhamento, ou o share falha por outro motivo.
  // Objetivo: distinguir cancelamento de falha, sem diálogo.
  it.each([
    ['AbortError', 'cancelled'],
    ['DataError', 'failed'],
  ])('should report %s as %s without opening the dialog', async (name, expected) => {
    // Arrange
    const { shareMock } = useIosWindow();
    shareMock.mockRejectedValue(Object.assign(new Error(name), { name }));

    // Act
    const delivery = service.downloadBlob(new Blob(['a'], { type: 'text/csv' }), 'report.csv');

    // Assert
    await expect(delivery).resolves.toBe(expected);
    expect(openModalMock).not.toHaveBeenCalled();
  });

  // Cenário: navegador interno de aplicativo, sem compartilhamento de arquivos.
  // Objetivo: devolver "unsupported" sem criar URL, âncora ou aba.
  it.each([
    ['share is missing', { share: undefined }],
    ['canShare is missing', { canShare: undefined }],
    ['canShare refuses the file', { canShare: jest.fn().mockReturnValue(false) }],
  ])('should report unsupported on iOS when %s', async (_case, overrides) => {
    // Arrange
    const createObjectUrlSpy = jest.spyOn(URL, 'createObjectURL');
    const createElementSpy = jest.spyOn(doc, 'createElement');
    const { openMock } = useIosWindow(overrides);

    // Act
    const delivery = service.downloadDataUrl('data:image/png;base64,iVBORw0KGgo=', 'a.png');

    // Assert
    await expect(delivery).resolves.toBe('unsupported');
    expect(createObjectUrlSpy).not.toHaveBeenCalled();
    expect(createElementSpy).not.toHaveBeenCalledWith('a');
    expect(openMock).not.toHaveBeenCalled();
  });

  // Cenário: PNG gerado como Data URL no iPadOS, que se apresenta como Macintosh.
  // Objetivo: converter para arquivo e compartilhar.
  it('should convert a Data URL into a shared file on iPadOS', async () => {
    // Arrange
    const { shareMock } = useIosWindow({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
    });

    // Act
    await service.downloadDataUrl('data:image/png;base64,iVBORw0KGgo=', 'checklist.png');

    // Assert
    const shareArg = shareMock.mock.calls[0][0] as { files: File[] };
    expect(shareArg.files[0]).toBeInstanceOf(File);
    expect(shareArg.files[0].type).toBe('image/png');
  });

  it('should normalize charset MIME parameters for XLSX, CSV, and JSON when sharing on iOS', () => {
    jest.spyOn(URL, 'createObjectURL').mockReturnValue('blob:http://localhost/ios-exports');
    jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const shareMock = jest.fn().mockResolvedValue(undefined);
    const fakeWindow = {
      navigator: {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15',
        maxTouchPoints: 5,
        share: shareMock,
        canShare: jest.fn().mockReturnValue(true),
      },
      open: jest.fn(),
    } as unknown as Window & typeof globalThis;
    jest.spyOn(doc, 'defaultView', 'get').mockReturnValue(fakeWindow);

    service.downloadBlob(
      new Blob(['PK'], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'report.xlsx',
    );
    service.downloadBlob(new Blob(['a,b'], { type: 'text/csv;charset=utf-8' }), 'report.csv');
    service.downloadBlob(
      new Blob(['{}'], { type: 'application/json;charset=utf-8' }),
      'draft.json',
    );

    expect(shareMock).toHaveBeenCalledTimes(3);
    const xlsxArg = shareMock.mock.calls[0][0] as { files: File[] };
    const csvArg = shareMock.mock.calls[1][0] as { files: File[] };
    const jsonArg = shareMock.mock.calls[2][0] as { files: File[] };
    expect(xlsxArg.files[0].type).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(csvArg.files[0].type).toBe('text/csv');
    expect(jsonArg.files[0].type).toBe('application/json');
  });
});
