import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { SupportTallyEmbedComponent } from './support-tally-embed.component';

describe('SupportTallyEmbedComponent', () => {
  let fixture: ComponentFixture<SupportTallyEmbedComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupportTallyEmbedComponent],
      providers: [provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' })],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        supportFeedbackEmbedTitle: 'Formulário Tally',
        supportFeedbackOpenInNewTab: 'Abrir formulário em nova aba',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(SupportTallyEmbedComponent);
  });

  it('should render iframe only for allowlisted tally.so https URLs', () => {
    fixture.componentRef.setInput(
      'embedUrl',
      'https://tally.so/embed/1Wl26b?alignLeft=1&hideTitle=1',
    );
    fixture.componentRef.setInput('testId', 'support-feedback-tally-suggestion');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const iframe = host.querySelector('iframe');
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute('src')).toBe(
      'https://tally.so/embed/1Wl26b?alignLeft=1&hideTitle=1',
    );
    expect(host.querySelector('[data-testid="support-feedback-tally-suggestion"]')).not.toBeNull();
    expect(
      host.querySelector<HTMLAnchorElement>('[data-testid="support-feedback-open-new-tab"]')?.href,
    ).toContain('https://tally.so/embed/1Wl26b');
  });

  it('should render nothing for rejected hosts', () => {
    fixture.componentRef.setInput('embedUrl', 'https://evil.example/embed');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('iframe')).toBeNull();
    expect(host.querySelector('a')).toBeNull();
  });

  it('should reject non-https schemes such as javascript or http', () => {
    for (const unsafeUrl of ['javascript:alert(1)', 'http://tally.so/embed/1Wl26b']) {
      fixture.componentRef.setInput('embedUrl', unsafeUrl);
      fixture.detectChanges();

      const host = fixture.nativeElement as HTMLElement;
      expect(host.querySelector('iframe')).toBeNull();
      expect(host.querySelector('a')).toBeNull();
    }
  });
});
