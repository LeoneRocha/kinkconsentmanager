import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import statusTranslations from '../../../../assets/i18n/pages/status/pt-BR.json';
import { NetworkStatusService } from '../../../core/services/network-status.service';
import { AppStatusBannerComponent } from './app-status-banner.component';

describe('AppStatusBannerComponent', () => {
  let fixture: ComponentFixture<AppStatusBannerComponent>;
  let network: NetworkStatusService;
  let root: HTMLElement;

  const kind = (): string | null =>
    root.querySelector('[data-testid="status-banner"]')?.getAttribute('data-kind') ?? null;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppStatusBannerComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', { ui: statusTranslations.ui });
    translate.use('pt-BR');
    network = TestBed.inject(NetworkStatusService);
    fixture = TestBed.createComponent(AppStatusBannerComponent);
    root = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: nenhum estado de rede ativo.
  // Objetivo: não renderizar aviso, mantendo a região role=status.
  it('should render only the live region when there is nothing to report', async () => {
    await fixture.whenStable();

    expect(kind()).toBeNull();
    const host = root.querySelector('.status-banner-host');
    expect(host?.getAttribute('role')).toBe('status');
    expect(host?.getAttribute('aria-live')).toBe('polite');
  });

  // Cenário: vários estados simultâneos.
  // Objetivo: respeitar a prioridade offline > manutenção > 429 > sessão expirada > restaurado.
  it('should respect the priority order between messages', async () => {
    network.markSessionExpired();
    await fixture.whenStable();
    expect(kind()).toBe('session-expired');

    network.registerRateLimit(5000);
    await fixture.whenStable();
    expect(kind()).toBe('rate-limit');

    network.registerMaintenance();
    await fixture.whenStable();
    expect(kind()).toBe('maintenance');

    window.dispatchEvent(new Event('offline'));
    await fixture.whenStable();
    expect(kind()).toBe('offline');
    window.dispatchEvent(new Event('online'));
  });

  // Cenário: 429 com contagem regressiva.
  // Objetivo: mostrar os segundos restantes na mensagem.
  it('should show the rate limit countdown seconds', async () => {
    network.registerRateLimit(7000);
    await fixture.whenStable();

    expect(root.querySelector('[data-testid="status-banner-message"]')?.textContent).toContain(
      '7 s',
    );
  });

  // Cenário: sessão expirada em rota pública.
  // Objetivo: o CTA Entrar leva a /signin com returnUrl sanitizado e reason=expired.
  it('should navigate to signin with returnUrl and reason on the sign in CTA', async () => {
    const router = TestBed.inject(Router);
    jest.spyOn(router, 'url', 'get').mockReturnValue('/about?x=1');
    const navigate = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    network.markSessionExpired();
    await fixture.whenStable();

    (root.querySelector('[data-testid="status-banner-signin"]') as HTMLButtonElement).click();

    expect(navigate).toHaveBeenCalledWith(['/signin'], {
      queryParams: { returnUrl: '/about?x=1', reason: 'expired' },
    });
  });

  // Cenário: aviso dispensável (manutenção) e aviso não dispensável (offline).
  // Objetivo: o botão fechar esconde o aviso; offline não oferece o botão.
  it('should allow dismissing non-blocking notices only', async () => {
    network.registerMaintenance();
    await fixture.whenStable();
    (root.querySelector('[data-testid="status-banner-dismiss"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(kind()).toBeNull();

    window.dispatchEvent(new Event('offline'));
    await fixture.whenStable();
    expect(kind()).toBe('offline');
    expect(root.querySelector('[data-testid="status-banner-dismiss"]')).toBeNull();
    window.dispatchEvent(new Event('online'));
  });

  // Cenário: 429 com contagem regressiva visual.
  // Objetivo: o contador fica aria-hidden e o leitor de tela recebe só o texto inicial e o aviso final.
  it('should hide the countdown from assistive tech and announce only start and end', () => {
    jest.useFakeTimers();
    network.registerRateLimit(7000);
    TestBed.tick();

    const message = root.querySelector('[data-testid="status-banner-message"]');
    expect(message?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('[data-testid="status-banner-sr"]')?.textContent).toContain('7 s');

    jest.advanceTimersByTime(3000);
    TestBed.tick();
    expect(root.querySelector('[data-testid="status-banner-sr"]')?.textContent).toContain('7 s');

    jest.advanceTimersByTime(5000);
    TestBed.tick();
    expect(root.querySelector('[data-testid="status-banner-sr"]')).toBeNull();
    expect(root.querySelector('[data-testid="status-banner-sr-end"]')).not.toBeNull();
    jest.useRealTimers();
  });
});
