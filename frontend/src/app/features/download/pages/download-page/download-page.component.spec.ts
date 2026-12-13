import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import {
  AccessibilityService,
  NotificationService,
  PwaInstallService,
} from '../../../../core/services';
import { DownloadPageComponent } from './download-page.component';

describe('DownloadPageComponent', () => {
  let fixture: ComponentFixture<DownloadPageComponent>;
  let promptInstall: jest.Mock;
  let info: jest.Mock;

  beforeEach(async () => {
    document.documentElement.classList.remove('app-read-aloud-icons');
    promptInstall = jest.fn().mockResolvedValue('unavailable');
    info = jest.fn();

    await TestBed.configureTestingModule({
      imports: [DownloadPageComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        {
          provide: PwaInstallService,
          useValue: {
            canPrompt: () => false,
            isInstalled: () => false,
            promptInstall,
          },
        },
        {
          provide: NotificationService,
          useValue: {
            info,
            success: jest.fn(),
          },
        },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        title: 'Kink Consent Manager',
        backToHome: 'Voltar ao início',
        accessibilityReadAloudItem: 'Ouvir leitura deste item',
        downloadPageTitle: 'Leve o checklist com você',
        downloadPageLead: 'Escolha como instalar.',
        downloadIosLabel: 'Download para iOS',
        downloadAndroidLabel: 'Download para Android',
        downloadComingSoon: 'Em breve',
        downloadCompatLabel: 'Instalar modo compatibilidade',
        downloadCompatMeta: 'Via Google Chrome',
        downloadCompatBody: 'Funciona como um app, pelo Chrome.',
        downloadChromeHintTitle: 'Instalar pelo Chrome',
        downloadChromeHintBody: 'No menu do Chrome, escolha Instalar app.',
        downloadChromeHintToast: 'Use o menu do Chrome para instalar o app.',
        downloadAlreadyInstalled: 'Já está instalado neste dispositivo.',
        downloadInstallAccepted: 'Instalação iniciada.',
        downloadReviewsTitle: 'O que as pessoas descobrem',
        downloadReviewsLead:
          'Avaliações reais das lojas aparecem aqui quando os apps forem publicados.',
        downloadReviewsPlaceholderMeta: 'App Store e Google Play',
      },
    });

    fixture = TestBed.createComponent(DownloadPageComponent);
    fixture.detectChanges();
  });

  it('should render Chrome install first, then Android/iOS as coming soon', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="download-page"]')).not.toBeNull();
    const optionTestIds = Array.from(
      el.querySelectorAll('.download-page__options [data-testid]'),
    ).map((node) => node.getAttribute('data-testid'));
    expect(optionTestIds).toEqual([
      'download-chrome-install',
      'download-android-soon',
      'download-ios-soon',
    ]);
    expect(el.querySelector<HTMLButtonElement>('[data-testid="download-ios-soon"]')?.disabled).toBe(
      true,
    );
    expect(
      el.querySelector<HTMLButtonElement>('[data-testid="download-android-soon"]')?.disabled,
    ).toBe(true);
    expect(el.querySelector('[data-testid="download-chrome-install"]')).not.toBeNull();
    expect(el.textContent).toContain('Em breve');
    expect(el.textContent).toContain('Instalar modo compatibilidade');
    expect(el.querySelector('[data-testid="download-reviews-soon"]')).not.toBeNull();
    expect(el.textContent).toContain('O que as pessoas descobrem');
  });

  it('should trigger browser install mode and show Chrome hint when prompt is unavailable', async () => {
    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector<HTMLButtonElement>('[data-testid="download-chrome-install"]');
    btn?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(promptInstall).toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith('Use o menu do Chrome para instalar o app.');
    expect(el.querySelector('[data-testid="download-chrome-hint"]')).not.toBeNull();
  });

  it('should show read-aloud controls when Ativar leitura is enabled', async () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="download-read-hero"]')).toBeNull();

    TestBed.inject(AccessibilityService).toggleReadAloudIcons();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="download-read-hero"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="download-read-options"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="download-read-reviews"]')).not.toBeNull();

    const btn = el.querySelector<HTMLButtonElement>('[data-testid="download-chrome-install"]');
    btn?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="download-read-chrome-hint"]')).not.toBeNull();
  });
});
