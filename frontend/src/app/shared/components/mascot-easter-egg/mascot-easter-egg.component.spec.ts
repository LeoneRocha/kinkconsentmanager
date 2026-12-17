import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../../environments/environment';
import { MASCOT_MESSAGE_RANDOM, MascotEasterEggService } from '../../../core/services';
import { MascotEasterEggComponent } from './mascot-easter-egg.component';

describe('MascotEasterEggComponent', () => {
  let fixture: ComponentFixture<MascotEasterEggComponent>;
  let service: MascotEasterEggService;
  let host: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MascotEasterEggComponent],
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: MASCOT_MESSAGE_RANDOM, useValue: () => 0 },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        mascotEasterEggTitle: 'Diabinho do Chicote',
        mascotEasterEggVersion: '{{appName}} · versão {{version}}',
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

  afterEach(() => jest.restoreAllMocks());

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
  // Objetivo: título, versão, mensagem e a11y do diálogo.
  it('should render title, version, message and dialog a11y attributes', async () => {
    await openOverlay();

    const dialog = host.querySelector('[data-testid="mascot-easter-egg"]') as HTMLElement;
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('mascot-egg-title');
    expect(host.querySelector('#mascot-egg-title')?.textContent).toContain('Diabinho do Chicote');
    expect(host.querySelector('[data-testid="mascot-egg-version"]')?.textContent).toContain(
      `${environment.appName} · versão ${environment.version}`,
    );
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
});
