import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistCatalogService } from '../../../core/services/checklist-catalog.service';
import { I18nService } from '../../../core/services/i18n.service';
import { QuestionTextService } from '../../../core/services/question-text.service';
import { loadLocaleBundle } from '../../../core/testing/i18n-bundles.fixtures';
import {
  RICH_TEXT_IMAGE_PROCESSOR,
  RichTextEditorComponent,
  containsExternalOrBase64Image,
  detectImageMimeType,
  resolveMarkdownForSubmit,
  sanitizePastedHtmlToText,
  type RichTextAttachedImage,
  type RichTextImageOptions,
  type RichTextImageProcessor,
} from './index';

const ENABLED_IMAGES: RichTextImageOptions = {
  enabled: true,
  maxCount: 2,
  maxTotalBytes: 900000,
  maxDimensionPx: 1600,
};

function createFakeClipboardEvent(init: {
  html?: string;
  plain?: string;
  files?: readonly File[];
}): ClipboardEvent {
  const event = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
  const files = init.files ?? [];
  const items = files.map((file) => ({
    kind: 'file',
    type: file.type,
    getAsFile: () => file,
  }));
  Object.defineProperty(event, 'clipboardData', {
    value: {
      getData: (type: string) => {
        if (type === 'text/html') {
          return init.html ?? '';
        }
        if (type === 'text/plain') {
          return init.plain ?? '';
        }
        return '';
      },
      items,
      files,
    },
  });
  return event;
}

function createFakeDropEvent(files: readonly File[], type = 'drop'): DragEvent {
  const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      files,
      types: files.length > 0 ? ['Files'] : ['text/plain'],
      items: files.map((file) => ({
        kind: 'file',
        type: file.type,
        getAsFile: () => file,
      })),
    },
  });
  return event;
}

describe('RichTextEditor image helpers', () => {
  it('should detect PNG, JPEG and WebP magic bytes and reject SVG/GIF/HTML', () => {
    // Cenário: cabeçalhos binários reais vs formatos proibidos disfarçados.
    // Objetivo: aceitar apenas PNG, JPEG e WebP pelos magic bytes.
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    const html = new TextEncoder().encode('<!DOCTYPE html><html></html>');

    expect(detectImageMimeType(png)).toBe('image/png');
    expect(detectImageMimeType(jpeg)).toBe('image/jpeg');
    expect(detectImageMimeType(webp)).toBe('image/webp');
    expect(detectImageMimeType(gif)).toBeNull();
    expect(detectImageMimeType(svg)).toBeNull();
    expect(detectImageMimeType(html)).toBeNull();
  });

  it('should strip external images, base64 images and scripts from pasted HTML', () => {
    // Cenário: HTML colado contendo rastreador externo, base64 e script.
    // Objetivo: preservar apenas texto seguro e sinalizar presença de imagem bloqueada.
    const dirtyHtml =
      '<p>Hello <strong>world</strong><img src="https://evil.com/t.png"><img src="data:image/png;base64,AAA"><script>alert(1)</script></p>';

    expect(containsExternalOrBase64Image(dirtyHtml)).toBe(true);
    expect(sanitizePastedHtmlToText(dirtyHtml)).toBe('Hello world');
  });

  it('should replace blob URLs with sequential kcm-image indices in text order and drop unreferenced images', () => {
    // Cenário: três imagens anexadas, mas apenas duas presentes no texto em ordem invertida.
    // Objetivo: renumerar kcm-image:1 e kcm-image:2 na ordem de aparição e omitir a não referenciada.
    const mkImg = (id: string, blobUrl: string): RichTextAttachedImage => ({
      id,
      fileName: `${id}.png`,
      altText: id,
      blobUrl,
      blob: new Blob(['x'], { type: 'image/png' }),
      contentType: 'image/png',
      sizeBytes: 1,
    });
    const img1 = mkImg('a', 'blob:http://localhost/one');
    const img2 = mkImg('b', 'blob:http://localhost/two');
    const img3 = mkImg('c', 'blob:http://localhost/three');

    const resolved = resolveMarkdownForSubmit(
      'First ![second](blob:http://localhost/two) then ![first](blob:http://localhost/one)',
      [img1, img2, img3],
    );

    expect(resolved.markdown).toBe('First ![second](kcm-image:1) then ![first](kcm-image:2)');
    expect(resolved.orderedImages.map((img) => img.id)).toEqual(['b', 'a']);
  });
});

describe('RichTextEditorComponent', () => {
  let fixture: ComponentFixture<RichTextEditorComponent>;
  let component: RichTextEditorComponent;
  let processorMock: { process: jest.Mock };
  let urlSequence = 0;

  const ptBundle = loadLocaleBundle('pt-BR');
  const i18nServiceStub = {
    currentLang: signal('pt-BR'),
    translateUi: (key: string, params?: Record<string, string | number>) => {
      let text = ptBundle.dict.ui[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replaceAll(`{{${k}}}`, String(v));
        }
      }
      return text;
    },
    translateProfile: (key: string) => key,
    getScaleLabel: (key: string) => key,
  };
  const questionTextStub = {
    groupTitle: (key: string) => key,
    groupDescription: (key: string) => key,
    questionLabel: (key: string) => key,
    questionHelp: (key: string) => key,
    optionLabel: (key: string) => key,
  };
  const catalogStub = { keyIndex: () => null };

  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  beforeEach(async () => {
    urlSequence = 0;
    URL.createObjectURL = jest.fn(() => {
      urlSequence += 1;
      return `blob:http://localhost/mock-${urlSequence}`;
    });
    URL.revokeObjectURL = jest.fn();

    processorMock = {
      process: jest.fn(async () => ({
        ok: true as const,
        blob: new Blob(['img'], { type: 'image/webp' }),
        contentType: 'image/webp' as const,
        sizeBytes: 1200,
      })),
    };

    await TestBed.configureTestingModule({
      imports: [RichTextEditorComponent],
      providers: [
        { provide: I18nService, useValue: i18nServiceStub },
        { provide: QuestionTextService, useValue: questionTextStub },
        { provide: ChecklistCatalogService, useValue: catalogStub },
        {
          provide: RICH_TEXT_IMAGE_PROCESSOR,
          useValue: processorMock as RichTextImageProcessor,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RichTextEditorComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    URL.createObjectURL = originalCreateObjectUrl;
    URL.revokeObjectURL = originalRevokeObjectUrl;
    jest.restoreAllMocks();
  });

  it('should emit ready after next render and display toolbar and counter', async () => {
    // Cenário: componente inicializado sem valor.
    // Objetivo: emitir ready, exibir toolbar acessível e contador 0 / 10000.
    const readySpy = jest.spyOn(component.ready, 'emit');

    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(readySpy).toHaveBeenCalledTimes(1);
    expect(hostEl.querySelector('[role="toolbar"]')).not.toBeNull();
    expect(hostEl.querySelector('.rich-text-editor__counter')?.textContent?.trim()).toContain(
      '0 / 10000',
    );
  });

  it('should insert markdown syntax when clicking toolbar formatting buttons', async () => {
    // Cenário: usuário clica no botão Negrito com texto vazio.
    // Objetivo: emitir valueChange contendo sintaxe **...**.
    const valueSpy = jest.spyOn(component.valueChange, 'emit');
    await fixture.whenStable();

    const boldBtn = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      `button[aria-label="${ptBundle.dict.ui['contactEditorBold']}"]`,
    );
    boldBtn?.click();

    expect(valueSpy).toHaveBeenCalledWith(`**${ptBundle.dict.ui['contactEditorBold']}**`);
  });

  it('should hide image button and reject pasted/dropped images when images input is disabled or null', async () => {
    // Cenário: imagens desligadas (null e depois enabled: false).
    // Objetivo: ocultar botão de anexo e emitir imageRejected({ reason: 'disabled' }) ao colar ou arrastar.
    const rejectSpy = jest.spyOn(component.imageRejected, 'emit');
    fixture.componentRef.setInput('images', null);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const textarea = hostEl.querySelector<HTMLTextAreaElement>('textarea')!;
    const imageBtn = hostEl.querySelector('.rich-text-editor__tool-btn--image');
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'shot.png', {
      type: 'image/png',
    });

    textarea.dispatchEvent(createFakeClipboardEvent({ files: [file] }));
    textarea.dispatchEvent(createFakeDropEvent([file]));
    await fixture.whenStable();

    expect(imageBtn).toBeNull();
    expect(rejectSpy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ reason: 'disabled', fileName: 'shot.png' }),
    );
    expect(rejectSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ reason: 'disabled', fileName: 'shot.png' }),
    );
    expect(processorMock.process).not.toHaveBeenCalled();
  });

  it('should attach valid images, enforce maxCount, and revoke blob URLs on remove and destroy', async () => {
    // Cenário: imagens ligadas com maxCount=2; usuário anexa 3 arquivos via paste.
    // Objetivo: anexar os 2 primeiros, rejeitar o 3º com limit_count, revogar ao remover e ao destruir.
    const rejectSpy = jest.spyOn(component.imageRejected, 'emit');
    const imagesSpy = jest.spyOn(component.imagesChange, 'emit');
    fixture.componentRef.setInput('images', ENABLED_IMAGES);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const textarea = hostEl.querySelector<HTMLTextAreaElement>('textarea')!;
    const f1 = new File(['1'], 'one.png', { type: 'image/png' });
    const f2 = new File(['2'], 'two.png', { type: 'image/png' });
    const f3 = new File(['3'], 'three.png', { type: 'image/png' });

    textarea.dispatchEvent(createFakeClipboardEvent({ files: [f1, f2, f3] }));
    await fixture.whenStable();
    await Promise.resolve();
    await fixture.whenStable();

    expect(imagesSpy).toHaveBeenCalledTimes(2);
    expect(rejectSpy).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'limit_count', fileName: 'three.png' }),
    );

    const removeBtn = hostEl.querySelector<HTMLButtonElement>('.rich-text-editor__remove-btn');
    removeBtn?.click();
    await fixture.whenStable();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/mock-1');

    fixture.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:http://localhost/mock-2');
  });

  it('should rewrite and remove only the markdown of the edited image', async () => {
    // Cenário: imagem anexada por item de clipboard (sem lista de arquivos) tem o texto alternativo editado e é removida.
    // Objetivo: reescrever e apagar só a referência dela, escapando a URL, sem tocar no restante do texto.
    component.valueChange.subscribe((next) => fixture.componentRef.setInput('value', next));
    fixture.componentRef.setInput('images', ENABLED_IMAGES);
    fixture.componentRef.setInput('value', 'intro');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const textarea = hostEl.querySelector<HTMLTextAreaElement>('textarea')!;
    textarea.setSelectionRange(5, 5);
    const file = new File(['1'], 'one.png', { type: 'image/png' });
    const event = createFakeClipboardEvent({ files: [file] });
    Object.defineProperty(event.clipboardData, 'files', { value: [] });

    textarea.dispatchEvent(event);
    await fixture.whenStable();
    await Promise.resolve();
    await fixture.whenStable();

    const altInput = hostEl.querySelector<HTMLInputElement>('.rich-text-editor__alt-input')!;
    altInput.value = 'novo ]texto';
    altInput.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(component.value()).toBe('intro\n![novo texto](blob:http://localhost/mock-1)');

    hostEl.querySelector<HTMLButtonElement>('.rich-text-editor__remove-btn')!.click();
    await fixture.whenStable();

    expect(component.value()).toBe('intro');
  });

  it('should forward invalid_type and too_large rejections from the image processor', async () => {
    // Cenário: processador recusa arquivo disfarçado (invalid_type) e arquivo grande (too_large).
    // Objetivo: emitir imageRejected correspondente sem criar blob URL.
    const rejectSpy = jest.spyOn(component.imageRejected, 'emit');
    fixture.componentRef.setInput('images', ENABLED_IMAGES);
    await fixture.whenStable();

    const textarea = (fixture.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>(
      'textarea',
    )!;
    processorMock.process
      .mockResolvedValueOnce({ ok: false, reason: 'invalid_type' })
      .mockResolvedValueOnce({ ok: false, reason: 'too_large' });

    const fakePng = new File(['<svg/>'], 'fake.png', { type: 'image/png' });
    const hugeImg = new File(['huge'], 'huge.jpg', { type: 'image/jpeg' });

    textarea.dispatchEvent(createFakeDropEvent([fakePng, hugeImg]));
    await fixture.whenStable();
    await Promise.resolve();

    expect(rejectSpy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ reason: 'invalid_type', fileName: 'fake.png' }),
    );
    expect(rejectSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ reason: 'too_large', fileName: 'huge.jpg' }),
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('should block pasted HTML containing external images and insert only safe text', async () => {
    // Cenário: usuário cola HTML com <img> externa e texto.
    // Objetivo: impedir a colagem padrão, inserir apenas o texto seguro e emitir external_blocked.
    const valueSpy = jest.spyOn(component.valueChange, 'emit');
    const rejectSpy = jest.spyOn(component.imageRejected, 'emit');
    fixture.componentRef.setInput('images', ENABLED_IMAGES);
    await fixture.whenStable();

    const textarea = (fixture.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>(
      'textarea',
    )!;
    textarea.dispatchEvent(
      createFakeClipboardEvent({
        html: '<p>Safe text<img src="https://evil.example/pixel.png"></p>',
      }),
    );

    expect(valueSpy).toHaveBeenCalledWith('Safe text');
    expect(rejectSpy).toHaveBeenCalledWith(expect.objectContaining({ reason: 'external_blocked' }));
  });

  it('should be a plain editor without images: no image controls, promises or hard limit', async () => {
    // Cenário: imagens desligadas e colagem de HTML com imagem externa.
    // Objetivo: sem botão, dica ou corte silencioso do texto; o aviso não cita "Adicionar imagem".
    const rejectSpy = jest.spyOn(component.imageRejected, 'emit');
    fixture.componentRef.setInput('images', null);
    fixture.componentRef.setInput('value', '  a\r\nb  ');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const textarea = hostEl.querySelector<HTMLTextAreaElement>('textarea')!;
    textarea.dispatchEvent(
      createFakeClipboardEvent({ html: '<p>x<img src="https://evil.example/p.png"></p>' }),
    );

    expect(textarea.hasAttribute('maxlength')).toBe(false);
    expect(hostEl.querySelector('input[type="file"]')).toBeNull();
    expect(hostEl.querySelector('.rich-text-editor__hint')).toBeNull();
    expect(hostEl.querySelector('.rich-text-editor__counter')?.textContent?.trim()).toContain(
      '3 / 10000',
    );
    expect(rejectSpy).toHaveBeenCalledWith(expect.objectContaining({ reason: 'disabled' }));
  });

  it.each([
    [false, 'disabled'],
    [true, 'invalid_type'],
  ] as const)(
    'should never let the browser open a dropped non-image file (images enabled: %s)',
    async (enabled, reason) => {
      // Cenário: PDF arrastado sobre o editor, com imagens desligadas ou ligadas.
      // Objetivo: cancelar a ação padrão (sem navegar) e avisar o motivo.
      // Arrange
      const rejectSpy = jest.spyOn(component.imageRejected, 'emit');
      fixture.componentRef.setInput('images', enabled ? ENABLED_IMAGES : null);
      await fixture.whenStable();
      const textarea = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
      const pdf = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
      const over = createFakeDropEvent([pdf], 'dragover');
      const drop = createFakeDropEvent([pdf]);

      // Act
      textarea.dispatchEvent(over);
      textarea.dispatchEvent(drop);

      // Assert
      expect(over.defaultPrevented).toBe(true);
      expect(drop.defaultPrevented).toBe(true);
      expect(rejectSpy).toHaveBeenCalledWith(
        expect.objectContaining({ reason, fileName: 'doc.pdf' }),
      );
      expect(processorMock.process).not.toHaveBeenCalled();
    },
  );

  it('should block a file dropped on a disabled editor without any notice', async () => {
    // Cenário: editor desabilitado durante o envio; arquivo solto no campo ou na moldura.
    // Objetivo: o navegador não abrir o arquivo nem o editor reagir.
    // Arrange
    const rejectSpy = jest.spyOn(component.imageRejected, 'emit');
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();
    const hostEl = fixture.nativeElement as HTMLElement;
    const file = new File(['x'], 'shot.png', { type: 'image/png' });
    const targets = [
      hostEl.querySelector('textarea')!,
      hostEl.querySelector('.rich-text-editor__footer')!,
    ];

    for (const target of targets) {
      const over = createFakeDropEvent([file], 'dragover');
      const drop = createFakeDropEvent([file]);

      // Act
      target.dispatchEvent(over);
      target.dispatchEvent(drop);

      // Assert
      expect(over.defaultPrevented).toBe(true);
      expect(drop.defaultPrevented).toBe(true);
    }
    expect(rejectSpy).not.toHaveBeenCalled();
    expect(processorMock.process).not.toHaveBeenCalled();
  });

  it('should leave dragged text to the native textarea behavior', async () => {
    // Cenário: a pessoa arrasta um trecho de texto para o campo.
    // Objetivo: não cancelar dragover nem drop, para o navegador inserir o texto.
    // Arrange
    await fixture.whenStable();
    const textarea = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
    const over = createFakeDropEvent([], 'dragover');
    const drop = createFakeDropEvent([]);

    // Act
    textarea.dispatchEvent(over);
    textarea.dispatchEvent(drop);

    // Assert
    expect(over.defaultPrevented).toBe(false);
    expect(drop.defaultPrevented).toBe(false);
  });

  it('should keep the cursor after the formatted text when formatting in the middle', async () => {
    // Cenário: a pessoa seleciona uma palavra no meio do texto e aplica negrito.
    // Objetivo: cursor logo após a palavra, depois de o novo valor chegar ao textarea.
    // Arrange
    component.valueChange.subscribe((next) => fixture.componentRef.setInput('value', next));
    fixture.autoDetectChanges();
    fixture.componentRef.setInput('value', 'one two three');
    await fixture.whenStable();
    const hostEl = fixture.nativeElement as HTMLElement;
    const textarea = hostEl.querySelector('textarea')!;
    textarea.setSelectionRange(4, 7);

    // Act
    hostEl
      .querySelector<HTMLButtonElement>(
        `button[aria-label="${ptBundle.dict.ui['contactEditorBold']}"]`,
      )!
      .click();
    await fixture.whenStable();

    // Assert
    expect(textarea.value).toBe('one **two** three');
    expect(textarea.selectionStart).toBe(9);
    expect(textarea.selectionEnd).toBe(9);
  });

  it('should use the localized placeholder when formatting empty text as code', async () => {
    // Cenário: botão de código sem seleção.
    // Objetivo: inserir o texto do dicionário, sem palavra fixa no componente.
    // Arrange
    const valueSpy = jest.spyOn(component.valueChange, 'emit');
    await fixture.whenStable();

    // Act
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>(
        `button[aria-label="${ptBundle.dict.ui['contactEditorCode']}"]`,
      )!
      .click();

    // Assert
    expect(valueSpy).toHaveBeenCalledWith(`\`${ptBundle.dict.ui['contactEditorCode']}\``);
  });

  it('should normalize line breaks and keep the cursor after pasted multiline text', async () => {
    // Cenário: colagem com várias linhas (CRLF e CR) e imagem Markdown externa no meio do texto.
    // Objetivo: inserir só com \n, sem a imagem, e deixar o cursor no fim do trecho colado.
    // Arrange
    component.valueChange.subscribe((next) => fixture.componentRef.setInput('value', next));
    fixture.autoDetectChanges();
    fixture.componentRef.setInput('value', 'start end');
    await fixture.whenStable();
    const textarea = (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
    textarea.setSelectionRange(6, 6);

    // Act
    textarea.dispatchEvent(
      createFakeClipboardEvent({ plain: 'a\r\n![x](https://evil.com/t.png)\r\nb\rc ' }),
    );
    await fixture.whenStable();

    // Assert
    expect(textarea.value).toBe('start a\n\nb\nc end');
    expect(textarea.selectionStart).toBe('start a\n\nb\nc '.length);
    expect(textarea.selectionEnd).toBe(textarea.selectionStart);
  });
});
