import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import {
  AccessibilityService,
  NotificationService,
  PwaInstallService,
} from '../../../../core/services';
import { ReadAloudButtonComponent } from '../../../../shared/components/read-aloud-button/read-aloud-button.component';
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
        downloadCompatLabel: 'Instalar o app pelo navegador',
        downloadCompatMeta: 'No Chrome ou no Edge',
        downloadCompatBody: 'O app ganha um ícone no seu aparelho.',
        downloadChromeHintTitle: 'Instalar pelo menu do navegador',
        downloadChromeHintBody: 'Abra o menu do navegador e escolha “Instalar app”.',
        downloadChromeHintToast: 'Use o menu do navegador para instalar o app.',
        downloadAlreadyInstalled: 'Já está instalado neste dispositivo.',
        downloadInstallAccepted: 'Instalação iniciada.',
        downloadAndroidLabel: 'Download para Android',
        downloadIosLabel: 'Download para iOS',
        downloadComingSoon: 'Em breve',
        downloadReviewsTitle: 'O que as pessoas descobrem',
        downloadReviewsLead:
          'Avaliações reais das lojas aparecem aqui quando os apps forem publicados.',
        downloadReviewsPlaceholderMeta: 'App Store e Google Play',
        downloadIphoneTitle: 'Instalar no iPhone',
        downloadIphoneStep1: 'Abra esta página no Safari.',
        downloadIphoneStep2: 'Toque em Compartilhar.',
        downloadIphoneStep3: 'Escolha Adicionar à Tela de Início.',
      },
    });

    fixture = TestBed.createComponent(DownloadPageComponent);
    fixture.detectChanges();
  });

  // Cenário: Usuário abre a página de download.
  // Objetivo: Garantir a instalação pelo navegador, Android e iOS desabilitados como "Em breve", as avaliações e os 3 passos do iPhone.
  it('should render browser install, coming soon stores, reviews and the iPhone steps', () => {
    // Arrange
    const el = fixture.nativeElement as HTMLElement;

    // Act
    const optionTestIds = Array.from(
      el.querySelectorAll('.download-page__options [data-testid]'),
    ).map((node) => node.getAttribute('data-testid'));
    const android = el.querySelector<HTMLButtonElement>('[data-testid="download-android-soon"]');
    const ios = el.querySelector<HTMLButtonElement>('[data-testid="download-ios-soon"]');

    // Assert
    expect(el.querySelector('[data-testid="download-page"]')).not.toBeNull();
    expect(optionTestIds).toEqual([
      'download-chrome-install',
      'download-android-soon',
      'download-ios-soon',
    ]);
    expect(android?.disabled).toBe(true);
    expect(ios?.disabled).toBe(true);
    expect(android?.textContent).toContain('Em breve');
    expect(ios?.textContent).toContain('Em breve');
    expect(el.querySelector('[data-testid="download-reviews-soon"]')).not.toBeNull();
    expect(el.textContent).toContain('Instalar o app pelo navegador');
    expect(el.textContent).toContain('Instalar no iPhone');
    expect(el.querySelectorAll('[data-testid="download-iphone"] ol li')).toHaveLength(3);
  });

  // Cenário: O navegador não oferece o pedido de instalação.
  // Objetivo: Mostrar o aviso com o caminho pelo menu do navegador.
  it('should trigger browser install mode and show Chrome hint when prompt is unavailable', async () => {
    // Arrange
    const el = fixture.nativeElement as HTMLElement;
    const btn = el.querySelector<HTMLButtonElement>('[data-testid="download-chrome-install"]');

    // Act
    btn?.click();
    await fixture.whenStable();
    fixture.detectChanges();

    // Assert
    expect(promptInstall).toHaveBeenCalled();
    expect(info).toHaveBeenCalledWith('Use o menu do navegador para instalar o app.');
    expect(el.querySelector('[data-testid="download-chrome-hint"]')).not.toBeNull();
  });

  // Cenário: Usuário ativa a leitura em voz alta.
  // Objetivo: Exibir os botões de leitura de todas as seções, inclusive a do aviso do navegador.
  it('should show read-aloud controls when Ativar leitura is enabled', async () => {
    // Arrange
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="download-read-hero"]')).toBeNull();

    // Act
    TestBed.inject(AccessibilityService).toggleReadAloudIcons();
    fixture.detectChanges();

    // Assert
    expect(el.querySelector('[data-testid="download-read-hero"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="download-read-options"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="download-read-iphone"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="download-read-reviews"]')).not.toBeNull();

    const btn = el.querySelector<HTMLButtonElement>('[data-testid="download-chrome-install"]');
    btn?.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="download-read-chrome-hint"]')).not.toBeNull();
  });

  // Cenário: Usuário ouve a seção de instalação no iPhone.
  // Objetivo: Garantir que a leitura traz o título e os 3 passos.
  it('should read the iPhone title and steps aloud', () => {
    // Arrange
    const buttons = fixture.debugElement.queryAll(By.directive(ReadAloudButtonComponent));

    // Act
    const iphone = buttons
      .map((button) => button.componentInstance as ReadAloudButtonComponent)
      .find((button) => button.testId() === 'download-read-iphone');

    // Assert
    expect(iphone?.text()).toContain('Instalar no iPhone');
    expect(iphone?.text()).toContain('Abra esta página no Safari');
    expect(iphone?.text()).toContain('Toque em Compartilhar');
    expect(iphone?.text()).toContain('Escolha Adicionar à Tela de Início');
  });
});
