import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import {
  MASCOT_FIGURE_RANDOM,
  MASCOT_MESSAGE_RANDOM,
  MascotEasterEggService,
} from '../../../core/services';
import { MascotEasterEggComponent } from './mascot-easter-egg.component';
import { clearBrowserStorage } from '../../../core/testing/clear-browser-storage';

describe('MascotEasterEggComponent', () => {
  let fixture: ComponentFixture<MascotEasterEggComponent>;
  let service: MascotEasterEggService;
  let host: HTMLElement;
  let figureRandom: number;

  beforeEach(async () => {
    figureRandom = 0;
    await TestBed.configureTestingModule({
      imports: [MascotEasterEggComponent],
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: MASCOT_MESSAGE_RANDOM, useValue: () => 0 },
        { provide: MASCOT_FIGURE_RANDOM, useValue: () => figureRandom },
      ],
    }).compileComponents();
    // A última arma exibida fica no localStorage; cada teste começa sem histórico.
    clearBrowserStorage();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        mascotEasterEggTitle: 'Diabinho Pervertido',
        mascotEasterEggClose: 'Fechar',
        mascotEasterEggMessage1: 'Sem combinado, sem chicote.',
      },
    });
    translate.use('pt-BR');

    service = TestBed.inject(MascotEasterEggService);
    fixture = TestBed.createComponent(MascotEasterEggComponent);
    host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    clearBrowserStorage();
    jest.restoreAllMocks();
  });

  async function openOverlay(trigger?: HTMLElement): Promise<void> {
    service.open(trigger);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  // Cenário: overlay fechado.
  // Objetivo: nada é renderizado.
  it('should render nothing while closed', () => {
    expect(host.querySelector('[data-testid="mascot-easter-egg"]')).toBeNull();
  });

  // Cenário: overlay aberto.
  // Objetivo: título, mensagem e a11y do diálogo, sem linha técnica de versão.
  it('should render title, message (no version) and dialog a11y attributes', async () => {
    await openOverlay();

    const dialog = host.querySelector('[data-testid="mascot-easter-egg"]') as HTMLElement;
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('mascot-egg-title');
    expect(host.querySelector('#mascot-egg-title')?.textContent).toContain('Diabinho Pervertido');
    expect(host.querySelector('[data-testid="mascot-egg-version"]')).toBeNull();
    expect(host.querySelector('[data-testid="mascot-egg-message"]')?.textContent).toContain(
      'Sem combinado, sem chicote.',
    );
    expect(host.textContent).not.toContain('Carregando');
    expect(host.querySelector('[data-testid="mascot-egg-close"]')?.getAttribute('aria-label')).toBe(
      'Fechar',
    );
  });

  // Cenário: overlay aberto.
  // Objetivo: o foco vai para o botão fechar.
  it('should focus the close button on open', async () => {
    await openOverlay();

    expect(document.activeElement).toBe(host.querySelector('[data-testid="mascot-egg-close"]'));
  });

  // Cenário: clique em qualquer lugar.
  // Objetivo: fecha e devolve o foco ao gatilho.
  it('should close on click and restore focus to the trigger', async () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);
    await openOverlay(trigger);

    (host.querySelector('[data-testid="mascot-easter-egg"]') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(service.visible()).toBe(false);
    expect(host.querySelector('[data-testid="mascot-easter-egg"]')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  // Cenário: botão fechar.
  // Objetivo: fecha o overlay.
  it('should close with the close button', async () => {
    await openOverlay();

    (host.querySelector('[data-testid="mascot-egg-close"]') as HTMLElement).click();

    expect(service.visible()).toBe(false);
  });

  // Cenário: tecla Esc.
  // Objetivo: fecha o overlay.
  it('should close on Escape', async () => {
    await openOverlay();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(service.visible()).toBe(false);
  });
  // Cenário: sorteio da arma caiu no chicote.
  // Objetivo: o boneco usa a variante chicote, com o título fixo do mascote.
  it('should render the whip figure with the fixed title when the draw picks the whip', async () => {
    // Arrange
    figureRandom = 0.2;

    // Act
    await openOverlay();

    // Assert
    const figure = host.querySelector('app-devil-figure') as HTMLElement;
    expect(figure.querySelector('.app-loading__whip')).not.toBeNull();
    expect(figure.querySelector('.app-loading__trident')).toBeNull();
    expect(host.querySelector('#mascot-egg-title')?.textContent).toContain('Diabinho Pervertido');
  });

  // Cenário: sorteio da arma caiu no tridente.
  // Objetivo: o boneco usa a variante tridente, com o mesmo título fixo do mascote.
  it('should render the trident figure with the fixed title when the draw picks the trident', async () => {
    // Arrange
    figureRandom = 0.8;

    // Act
    await openOverlay();

    // Assert
    const figure = host.querySelector('app-devil-figure') as HTMLElement;
    expect(figure.querySelector('.app-loading__trident')).not.toBeNull();
    expect(figure.querySelector('.app-loading__whip')).toBeNull();
    expect(host.querySelector('#mascot-egg-title')?.textContent).toContain('Diabinho Pervertido');
  });
});
