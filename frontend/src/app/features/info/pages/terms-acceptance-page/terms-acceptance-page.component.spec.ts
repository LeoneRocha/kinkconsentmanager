import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router } from '@angular/router';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import {
  AccountApiService,
  AuthService,
  ChecklistAutosaveService,
  TERMS_ACCEPTANCE_CONFIG,
  UiFeedbackHostService,
  UserProfileStateService,
} from '../../../../core/services';
import { TermsAcceptancePageComponent } from './terms-acceptance-page.component';

describe('TermsAcceptancePageComponent', () => {
  let fixture: ComponentFixture<TermsAcceptancePageComponent>;
  let router: Router;
  let isAuthenticatedSignal: ReturnType<typeof signal<boolean>>;
  let needsTermsSignal: ReturnType<typeof signal<boolean>>;
  let acceptTermsMock: jest.Mock;
  let syncOnSessionStartedMock: jest.Mock;
  let prefetchOnLoginAsyncMock: jest.Mock;
  let successMock: jest.Mock;
  let warningMock: jest.Mock;
  let currentReturnUrl: string | null;

  const createFixture = async (returnUrl?: string) => {
    currentReturnUrl = returnUrl ?? null;
    fixture = TestBed.createComponent(TermsAcceptancePageComponent);
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    isAuthenticatedSignal = signal(true);
    needsTermsSignal = signal(true);
    acceptTermsMock = jest.fn(() => of({ hasAcceptedCurrentTerms: true }));
    syncOnSessionStartedMock = jest.fn().mockResolvedValue(undefined);
    prefetchOnLoginAsyncMock = jest.fn().mockResolvedValue(undefined);
    successMock = jest.fn();
    warningMock = jest.fn();
    currentReturnUrl = null;

    await TestBed.configureTestingModule({
      imports: [TermsAcceptancePageComponent],
      providers: [
        provideRouter([]),
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (key: string) => (key === 'returnUrl' ? currentReturnUrl : null),
              },
            },
          },
        },
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: isAuthenticatedSignal.asReadonly(),
            needsTermsAcceptance: needsTermsSignal.asReadonly(),
          },
        },
        {
          provide: AccountApiService,
          useValue: { acceptTerms: acceptTermsMock },
        },
        {
          provide: ChecklistAutosaveService,
          useValue: { syncOnSessionStarted: syncOnSessionStartedMock },
        },
        {
          provide: UserProfileStateService,
          useValue: { prefetchOnLoginAsync: prefetchOnLoginAsyncMock },
        },
        {
          provide: UiFeedbackHostService,
          useValue: { success: successMock, warning: warningMock },
        },
        {
          provide: TERMS_ACCEPTANCE_CONFIG,
          useValue: { enabled: true, currentVersion: '1.0.0' },
        },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        termsPageTitle: 'Termos de Uso',
        termsAcceptanceDialogTitle: 'Aceite dos Termos de Uso',
        termsAcceptanceDialogSubtitle: 'Leia e aceite os termos para continuar.',
        termsReadLinkLabel: 'Ler termos de uso',
        termsAcceptanceCheckboxLabel: 'Li e aceito os Termos de Uso.',
        termsAcceptanceScrollHint: 'Leia até o fim para liberar a caixa.',
        termsAcceptanceLaterAction: 'Agora não',
        termsAcceptanceConfirmAction: 'Aceitar e continuar',
        termsAcceptanceSubmitting: 'Registrando...',
        termsAcceptanceSavedSuccess: 'Termos de Uso aceitos com sucesso!',
        termsAcceptanceBlockedNotice: 'Aceite os termos para acessar sua conta.',
      },
    });
    translate.use('pt-BR');

    router = TestBed.inject(Router);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Usuário autenticado com aceite pendente abre a página centralizada de termos.
  // Objetivo: Manter confirmação bloqueada antes do checkbox, abrir leitor no link e redirecionar para returnUrl após confirmar.
  it('should require checkbox and redirect to returnUrl after acceptTerms succeeds', async () => {
    const navigateByUrlSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await createFixture('/checklist/fill?mode=quick');

    const hostEl = fixture.nativeElement as HTMLElement;
    const confirmBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="terms-acceptance-page-confirm-btn"]',
    )!;
    const checkbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="terms-acceptance-page-checkbox"]',
    )!;

    expect(confirmBtn.disabled).toBe(true);

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(confirmBtn.disabled).toBe(false);
    confirmBtn.click();
    await fixture.whenStable();

    expect(acceptTermsMock).toHaveBeenCalledTimes(1);
    expect(successMock).toHaveBeenCalledWith('Termos de Uso aceitos com sucesso!');
    expect(syncOnSessionStartedMock).toHaveBeenCalledTimes(1);
    expect(prefetchOnLoginAsyncMock).toHaveBeenCalledTimes(1);
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/checklist/fill?mode=quick', {
      replaceUrl: true,
    });
  });

  // Cenário: Usuário ignora a aceitação ou recebe erro da API; ou retorna já aceito/deslogado.
  // Objetivo: Redirecionar "Agora não" para landing, exibir erro ao falhar e sanitizar returnUrl insegura.
  it('should redirect to landing on ignore, show error on API failure, and sanitize unsafe returnUrl', async () => {
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const navigateByUrlSpy = jest.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    await createFixture('https://evil.example/phish');

    const hostEl = fixture.nativeElement as HTMLElement;
    const checkbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="terms-acceptance-page-checkbox"]',
    )!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    acceptTermsMock.mockReturnValueOnce(throwError(() => new Error('Erro ao registrar aceite')));
    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="terms-acceptance-page-confirm-btn"]')!
      .click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(hostEl.textContent).toContain('Erro ao registrar aceite');

    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="terms-acceptance-page-later-btn"]')!
      .click();
    expect(warningMock).toHaveBeenCalledWith('Aceite os termos para acessar sua conta.');
    expect(navigateSpy).toHaveBeenCalledWith(['/']);

    // Quando usuário já aceitou anteriormente, redireciona direto para fallback seguro /dashboard.
    needsTermsSignal.set(false);
    await createFixture('//evil.example');
    expect(navigateByUrlSpy).toHaveBeenCalledWith('/dashboard', { replaceUrl: true });
  });

  // Cenário: Usuário lê os termos rolando o container até o final.
  // Objetivo: Garantir que rolar até o fim apenas habilita a caixa de aceite, sem marcá-la, e que a marcação segue sendo ação da pessoa.
  it('should enable the checkbox at the end of the scroll without checking it', async () => {
    jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(600);
    jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
    await createFixture('/dashboard');

    const hostEl = fixture.nativeElement as HTMLElement;
    const scrollBox = hostEl.querySelector<HTMLElement>(
      '[data-testid="terms-acceptance-page-scroll"]',
    )!;
    const checkbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="terms-acceptance-page-checkbox"]',
    )!;
    const confirmBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="terms-acceptance-page-confirm-btn"]',
    )!;
    Object.defineProperty(scrollBox, 'scrollTop', {
      value: 150,
      writable: true,
      configurable: true,
    });

    expect(checkbox.disabled).toBe(true);

    scrollBox.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    expect(checkbox.disabled).toBe(true);
    expect(checkbox.checked).toBe(false);

    scrollBox.scrollTop = 390;
    scrollBox.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    expect(checkbox.disabled).toBe(false);
    expect(checkbox.checked).toBe(false);
    expect(confirmBtn.disabled).toBe(true);

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(checkbox.checked).toBe(true);
    expect(confirmBtn.disabled).toBe(false);
  });

  // Cenário: Termos cabem na tela sem rolagem.
  // Objetivo: Garantir que a caixa de aceite nasce habilitada quando não há o que rolar.
  it('should enable the checkbox from the start when the content does not overflow', async () => {
    await createFixture('/dashboard');

    const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      '[data-testid="terms-acceptance-page-checkbox"]',
    )!;

    expect(checkbox.disabled).toBe(false);
    expect(checkbox.checked).toBe(false);
  });

  // Cenário: Termos longos ainda não foram lidos até o fim.
  // Objetivo: Exibir a dica ligada à caixa por aria-describedby e removê-la, com o atributo, ao rolar até o fim.
  it('should show the scroll hint with aria-describedby until the end is reached', async () => {
    jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(600);
    jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
    await createFixture('/dashboard');

    const hostEl = fixture.nativeElement as HTMLElement;
    const scrollBox = hostEl.querySelector<HTMLElement>(
      '[data-testid="terms-acceptance-page-scroll"]',
    )!;
    const checkbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="terms-acceptance-page-checkbox"]',
    )!;
    const hint = hostEl.querySelector<HTMLElement>(
      '[data-testid="terms-acceptance-page-scroll-hint"]',
    );

    expect(hint?.textContent?.trim()).toBe('Leia até o fim para liberar a caixa.');
    expect(checkbox.getAttribute('aria-describedby')).toBe(hint?.id);

    Object.defineProperty(scrollBox, 'scrollTop', { value: 390, configurable: true });
    scrollBox.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();

    expect(hostEl.querySelector('[data-testid="terms-acceptance-page-scroll-hint"]')).toBeNull();
    expect(checkbox.hasAttribute('aria-describedby')).toBe(false);
  });

  // Cenário: O contêiner é redimensionado e o conteúdo passa a caber sem rolagem.
  // Objetivo: Habilitar a caixa sem marcá-la e desconectar o observer assim que ela é liberada, sem nova desconexão ao destruir.
  it('should enable the checkbox on resize without checking it and disconnect as soon as it is released', async () => {
    const callbacks: Array<() => void> = [];
    const disconnectMock = jest.fn();
    const originalObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      constructor(callback: () => void) {
        callbacks.push(callback);
      }
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {
        disconnectMock();
      }
    } as unknown as typeof ResizeObserver;
    const scrollHeightSpy = jest
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockReturnValue(600);
    jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);

    try {
      await createFixture('/dashboard');
      const checkbox = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        '[data-testid="terms-acceptance-page-checkbox"]',
      )!;
      expect(checkbox.disabled).toBe(true);
      expect(callbacks).toHaveLength(1);

      scrollHeightSpy.mockReturnValue(200);
      callbacks[0]();
      await fixture.whenStable();

      expect(checkbox.disabled).toBe(false);
      expect(checkbox.checked).toBe(false);
      expect(disconnectMock).toHaveBeenCalledTimes(1);

      fixture.destroy();
      expect(disconnectMock).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.ResizeObserver = originalObserver;
    }
  });

  // Cenário: A caixa nunca foi liberada e o componente é destruído.
  // Objetivo: Desconectar o observer no destroy.
  it('should disconnect the resize observer on destroy when the checkbox was never released', async () => {
    const disconnectMock = jest.fn();
    const originalObserver = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {
        disconnectMock();
      }
    } as unknown as typeof ResizeObserver;
    jest.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(600);
    jest.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);

    try {
      await createFixture('/dashboard');
      expect(disconnectMock).not.toHaveBeenCalled();

      fixture.destroy();

      expect(disconnectMock).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.ResizeObserver = originalObserver;
    }
  });
});
