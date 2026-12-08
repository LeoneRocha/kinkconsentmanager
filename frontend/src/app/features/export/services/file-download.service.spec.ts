import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FileDownloadService } from './file-download.service';

describe('FileDownloadService', () => {
  let service: FileDownloadService;
  let doc: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({});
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
    service.downloadBlob(blob, 'draft.json');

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

  it('should use Web Share API on iPhone when file sharing is supported', () => {
    const mockUrl = 'blob:http://localhost/ios-share';
    jest.spyOn(URL, 'createObjectURL').mockReturnValue(mockUrl);
    jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const shareMock = jest.fn().mockResolvedValue(undefined);
    const canShareMock = jest.fn().mockReturnValue(true);
    const fakeWindow = {
      navigator: {
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15',
        maxTouchPoints: 5,
        share: shareMock,
        canShare: canShareMock,
      },
      open: jest.fn(),
    } as unknown as Window & typeof globalThis;
    jest.spyOn(doc, 'defaultView', 'get').mockReturnValue(fakeWindow);

    const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    service.downloadBlob(blob, 'checklist.pdf');

    expect(canShareMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledTimes(1);
    const shareArg = shareMock.mock.calls[0][0] as { files: File[]; title: string };
    expect(shareArg.title).toBe('checklist.pdf');
    expect(shareArg.files[0].name).toBe('checklist.pdf');
    expect(shareArg.files[0].type).toBe('application/pdf');
  });

  it('should fall back to opening blob in new tab on iOS when Web Share rejects with non-AbortError', async () => {
    const mockUrl = 'blob:http://localhost/ios-fallback';
    jest.spyOn(URL, 'createObjectURL').mockReturnValue(mockUrl);
    jest.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    const openMock = jest.fn().mockReturnValue({} as Window);
    const shareMock = jest
      .fn()
      .mockRejectedValue(Object.assign(new Error('Not allowed'), { name: 'NotAllowedError' }));
    const fakeWindow = {
      navigator: {
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        maxTouchPoints: 5,
        share: shareMock,
        canShare: jest.fn().mockReturnValue(true),
      },
      open: openMock,
    } as unknown as Window & typeof globalThis;
    jest.spyOn(doc, 'defaultView', 'get').mockReturnValue(fakeWindow);

    service.downloadBlob(new Blob(['png'], { type: 'image/png' }), 'preview.png');
    await Promise.resolve();
    await Promise.resolve();

    expect(openMock).toHaveBeenCalledWith(mockUrl, '_blank', 'noopener');
  });

  it('should convert Data URL to Blob on iPhone when calling downloadDataUrl', () => {
    const mockUrl = 'blob:http://localhost/ios-png';
    const createObjectUrlSpy = jest.spyOn(URL, 'createObjectURL').mockReturnValue(mockUrl);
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

    service.downloadDataUrl('data:image/png;base64,iVBORw0KGgo=', 'checklist.png');

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    const createdBlob = createObjectUrlSpy.mock.calls[0][0] as Blob;
    expect(createdBlob).toBeInstanceOf(Blob);
    expect(createdBlob.type).toBe('image/png');
    expect(shareMock).toHaveBeenCalledTimes(1);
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
