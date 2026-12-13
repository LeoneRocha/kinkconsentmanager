import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom, of, Subject } from 'rxjs';
import {
  TermsAcceptanceDialogComponent,
  TermsAcceptanceDialogData,
  TermsReaderDialogComponent,
} from '../../shared/components';
import { AccountApiService } from './account-api.service';
import { AuthService } from './auth.service';
import { I18nService } from './i18n.service';
import { TERMS_ACCEPTANCE_CONFIG } from './terms-acceptance.config';
import { TermsAcceptanceModalService } from './terms-acceptance-modal.service';
import { UiFeedbackHostService } from './ui-feedback-host.service';

describe('TermsAcceptanceModalService', () => {
  let service: TermsAcceptanceModalService;
  let needsTermsSignal: ReturnType<typeof signal<boolean>>;
  let openCustomModalMock: jest.Mock;
  let acceptTermsMock: jest.Mock;
  let successFeedbackMock: jest.Mock;

  beforeEach(() => {
    needsTermsSignal = signal(false);
    openCustomModalMock = jest.fn();
    acceptTermsMock = jest.fn(() => of({ hasAcceptedCurrentTerms: true }));
    successFeedbackMock = jest.fn();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        TermsAcceptanceModalService,
        {
          provide: AuthService,
          useValue: { needsTermsAcceptance: needsTermsSignal.asReadonly() },
        },
        {
          provide: AccountApiService,
          useValue: { acceptTerms: acceptTermsMock },
        },
        {
          provide: UiFeedbackHostService,
          useValue: {
            openCustomModal: openCustomModalMock,
            success: successFeedbackMock,
          },
        },
        {
          provide: I18nService,
          useValue: { translateUi: (key: string) => key },
        },
      ],
    });

    service = TestBed.inject(TermsAcceptanceModalService);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Abertura do leitor de termos pelo botão/link de leitura.
  // Objetivo: Garantir que openTermsReader abre TermsReaderDialogComponent via UiFeedbackHostService.
  it('should open TermsReaderDialogComponent via openCustomModal', () => {
    service.openTermsReader();

    expect(openCustomModalMock).toHaveBeenCalledWith(
      expect.objectContaining({ component: TermsReaderDialogComponent }),
    );
  });

  // Cenário: Usuário já aceitou os termos ou é visitante anônimo.
  // Objetivo: Retornar true imediatamente sem abrir modal.
  it('should return true immediately when needsTermsAcceptance is false', async () => {
    needsTermsSignal.set(false);

    const accepted = await firstValueFrom(service.ensureTermsAccepted());

    expect(accepted).toBe(true);
    expect(openCustomModalMock).not.toHaveBeenCalled();
  });

  // Cenário: Usuário autenticado sem aceite abre o popup, confirma ou ignora.
  // Objetivo: Deduplicar abertura simultânea, chamar acceptTerms e retornar resultado booleano.
  it('should open TermsAcceptanceDialogComponent and handle accept vs ignore', async () => {
    needsTermsSignal.set(true);
    const afterClosed$ = new Subject<boolean | undefined>();
    openCustomModalMock.mockReturnValue({ afterClosed: () => afterClosed$.asObservable() });

    const first$ = service.ensureTermsAccepted();
    const second$ = service.ensureTermsAccepted();
    const firstPromise = firstValueFrom(first$);
    const secondPromise = firstValueFrom(second$);
    expect(openCustomModalMock).toHaveBeenCalledTimes(1);

    const callArg = openCustomModalMock.mock.calls[0][0] as {
      component: unknown;
      config: { data: TermsAcceptanceDialogData };
    };
    expect(callArg.component).toBe(TermsAcceptanceDialogComponent);

    await firstValueFrom(callArg.config.data.onAccept());
    expect(acceptTermsMock).toHaveBeenCalledTimes(1);
    expect(successFeedbackMock).toHaveBeenCalledWith('termsAcceptanceSavedSuccess');

    afterClosed$.next(true);
    afterClosed$.complete();

    await expect(firstPromise).resolves.toBe(true);
    await expect(secondPromise).resolves.toBe(true);
  });

  it('should return false when user ignores or closes the dialog without accepting', async () => {
    needsTermsSignal.set(true);
    openCustomModalMock.mockReturnValue({ afterClosed: () => of(false) });

    const accepted = await firstValueFrom(service.ensureTermsAccepted());

    expect(accepted).toBe(false);
  });

  // Cenário: Pós-login sem aceite vigente dos termos.
  // Objetivo: Redirecionar diretamente para /terms/accept (sem executar onAccepted nem abrir popup).
  it('should navigate to /terms/accept on handlePostLoginTerms when terms acceptance is pending', () => {
    needsTermsSignal.set(true);
    const router = TestBed.inject(Router);
    const navigateSpy = jest.spyOn(router, 'navigate').mockResolvedValue(true);
    const onAccepted = jest.fn();

    service.handlePostLoginTerms(false, onAccepted, '/profile');

    expect(onAccepted).not.toHaveBeenCalled();
    expect(openCustomModalMock).not.toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/terms/accept'], {
      queryParams: { returnUrl: '/profile' },
      replaceUrl: true,
    });
  });

  it('should bypass acceptance modal and invoke post-login callback when disabled in environment config', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        TermsAcceptanceModalService,
        {
          provide: TERMS_ACCEPTANCE_CONFIG,
          useValue: { enabled: false, currentVersion: '1.0.0' },
        },
        {
          provide: AuthService,
          useValue: { needsTermsAcceptance: () => true },
        },
        { provide: AccountApiService, useValue: { acceptTerms: acceptTermsMock } },
        {
          provide: UiFeedbackHostService,
          useValue: { openCustomModal: openCustomModalMock, success: successFeedbackMock },
        },
        { provide: I18nService, useValue: { translateUi: (key: string) => key } },
      ],
    });
    const disabledService = TestBed.inject(TermsAcceptanceModalService);
    const onAccepted = jest.fn();

    await expect(firstValueFrom(disabledService.ensureTermsAccepted())).resolves.toBe(true);
    disabledService.handlePostLoginTerms(false, onAccepted);

    expect(openCustomModalMock).not.toHaveBeenCalled();
    expect(onAccepted).toHaveBeenCalledTimes(1);
  });
});
