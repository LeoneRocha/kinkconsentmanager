import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import statusTranslations from '../../../../../assets/i18n/pages/status/pt-BR.json';
import { SeoMetaService } from '../../../../core/services/seo-meta.service';
import { UiFeedbackHostService } from '../../../../core/services/ui-feedback-host.service';
import { FatalErrorPageComponent } from './fatal-error-page.component';

describe('FatalErrorPageComponent', () => {
  const feedbackMock = { success: jest.fn() };
  const seoMock = { applyNoIndex: jest.fn() };

  async function setup(code: string | null): Promise<ComponentFixture<FatalErrorPageComponent>> {
    await TestBed.configureTestingModule({
      imports: [FatalErrorPageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: UiFeedbackHostService, useValue: feedbackMock },
        { provide: SeoMetaService, useValue: seoMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(code === null ? {} : { code }) },
          },
        },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: statusTranslations.ui });
    translate.use('pt-BR');

    const fixture = TestBed.createComponent(FatalErrorPageComponent);
    await fixture.whenStable();
    return fixture;
  }

  const query = (fixture: ComponentFixture<unknown>, testId: string): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector(`[data-testid="${testId}"]`);

  afterEach(() => {
    jest.restoreAllMocks();
    feedbackMock.success.mockReset();
    seoMock.applyNoIndex.mockReset();
  });

  // Cenário: acesso com código válido.
  // Objetivo: exibe cópia traduzida, mascote de erro e o código; aplica noindex.
  it('should render the copy, the error mascot and a valid code', async () => {
    const fixture = await setup('KCM-ABC123-XYZ789');

    expect(query(fixture, 'fatal-title')?.textContent).toContain(
      statusTranslations.ui.statusFatalTitle,
    );
    expect(query(fixture, 'app-mascot')?.getAttribute('data-pose')).toBe('error');
    expect(query(fixture, 'fatal-code')?.textContent).toContain('KCM-ABC123-XYZ789');
    expect(seoMock.applyNoIndex).toHaveBeenCalledTimes(1);
  });

  // Cenário: ações da página de erro grave.
  // Objetivo: sem botão "Tentar novamente"; só o botão de volta ao início.
  it('should not render the retry button and keep the home action', async () => {
    // Arrange / Act
    const fixture = await setup(null);

    // Assert
    expect(query(fixture, 'fatal-retry')).toBeNull();
    expect(query(fixture, 'fatal-home')?.textContent).toContain(
      statusTranslations.ui.statusHomeCta,
    );
  });

  // Cenário: código inválido ou ausente (tentativa de injeção).
  // Objetivo: o bloco do código é omitido.
  it.each(['<img src=x>', 'abc', 'KCM-a', null])('should omit the code for %s', async (code) => {
    const fixture = await setup(code);

    expect(query(fixture, 'fatal-code')).toBeNull();
  });

  // Cenário: clique em copiar código.
  // Objetivo: grava na área de transferência e avisa pelo feedback.
  it('should copy the code and show feedback', async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    const fixture = await setup('KCM-ABC123-XYZ789');

    query(fixture, 'fatal-copy')?.click();
    await fixture.whenStable();

    expect(writeText).toHaveBeenCalledWith('KCM-ABC123-XYZ789');
    expect(feedbackMock.success).toHaveBeenCalledWith(statusTranslations.ui.statusCodeCopied);
  });

  // Cenário: Clipboard API indisponível.
  // Objetivo: falha silenciosa, sem feedback nem exceção.
  it('should fail silently when the clipboard is unavailable', async () => {
    Object.defineProperty(globalThis.navigator, 'clipboard', {
      value: { writeText: jest.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    const fixture = await setup('KCM-ABC123-XYZ789');

    query(fixture, 'fatal-copy')?.click();
    await fixture.whenStable();

    expect(feedbackMock.success).not.toHaveBeenCalled();
  });

  // Cenário: abertura da página.
  // Objetivo: mover o foco para o h1 (tabindex -1), pois o shell não foca o conteúdo ao rotear.
  it('should move focus to the page title on open', async () => {
    const fixture = await setup(null);
    const title = query(fixture, 'fatal-title');

    expect(title?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(title);
  });
});
