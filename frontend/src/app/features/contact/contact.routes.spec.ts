import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of } from 'rxjs';
import { APP_CLOCK_NOW, UI_BEHAVIOR_CONFIG } from '../../core/config/ui-behavior.config';
import { AuthService, I18nService, NetworkStatusService, ThemeService } from '../../core/services';
import { ChecklistCatalogService } from '../../core/services/checklist-catalog.service';
import { QuestionTextService } from '../../core/services/question-text.service';
import type { PowWorkerRequest } from '../../core/workers/pow-solver';
import { POW_SOLVER_WORKER_FACTORY } from '../../core/workers/pow-solver-worker.factory';
import { CONTACT_ROUTES } from './contact.routes';
import type { ContactChallengeResponse } from './models/contact-challenge.models';
import { ContactPageComponent } from './pages/contact-page';
import { ContactApiService } from './services/contact-api.service';

@Component({ selector: 'app-elsewhere', template: '' })
class ElsewhereComponent {}

const CHALLENGE: ContactChallengeResponse = {
  algorithm: 'SHA-256',
  challenge: 'c',
  salt: 's',
  maxNumber: 100,
  issuedAtUtc: '2026-12-26T19:00:00.000Z',
  expiresAtUtc: '2026-12-26T19:05:00.000Z',
  pepperVersion: 1,
  signature: 'sig',
  imagesEnabled: false,
};

describe('CONTACT_ROUTES lifecycle', () => {
  let getChallenge: jest.Mock<Observable<ContactChallengeResponse>, []>;
  let workers: { postMessage: jest.Mock; terminate: jest.Mock; emitSolved: () => void }[];

  function createWorker(): Worker {
    let onMessage: ((event: unknown) => void) | null = null;
    let request: PowWorkerRequest | null = null;
    const worker = {
      postMessage: jest.fn((message: PowWorkerRequest) => (request = message)),
      terminate: jest.fn(),
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        if (type === 'message') {
          onMessage = listener;
        }
      },
      removeEventListener: jest.fn(),
      emitSolved: () =>
        onMessage?.({ data: { type: 'solved', requestId: request?.requestId, number: 1 } }),
    };
    workers.push(worker);
    return worker as unknown as Worker;
  }

  beforeEach(() => {
    jest.useFakeTimers({ advanceTimers: true });
    workers = [];
    getChallenge = jest.fn(() => of(CHALLENGE));

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'contact', children: CONTACT_ROUTES },
          { path: 'elsewhere', component: ElsewhereComponent },
        ]),
        { provide: ContactApiService, useValue: { getChallenge, submit: jest.fn() } },
        { provide: POW_SOLVER_WORKER_FACTORY, useValue: createWorker },
        { provide: APP_CLOCK_NOW, useValue: () => Date.now() },
        {
          provide: I18nService,
          useValue: {
            currentLang: signal('pt-BR'),
            translateUi: (key: string) => key,
            translateProfile: (key: string) => key,
            getScaleLabel: (key: string) => key,
          },
        },
        { provide: AuthService, useValue: { isAuthenticated: signal(false), user: signal(null) } },
        { provide: ThemeService, useValue: { isDark: signal(false) } },
        { provide: NetworkStatusService, useValue: { offline: signal(false) } },
        {
          provide: QuestionTextService,
          useValue: {
            groupTitle: (k: string) => k,
            groupDescription: (k: string) => k,
            questionLabel: (k: string) => k,
            questionHelp: (k: string) => k,
            optionLabel: (k: string) => k,
          },
        },
        { provide: ChecklistCatalogService, useValue: { keyIndex: () => null } },
        {
          provide: UI_BEHAVIOR_CONFIG,
          useValue: { contactForm: { images: { enabled: false } } },
        },
      ],
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  async function enterAndVerify(harness: RouterTestingHarness): Promise<ContactPageComponent> {
    const page = await harness.navigateByUrl('/contact', ContactPageComponent);
    page['onFirstInteraction']();
    workers.at(-1)?.emitSolved();
    return page;
  }

  it('should stop the worker, the renewal and the visibility listener after leaving the page', async () => {
    // Cenário: visitante abre /contact, a verificação conclui e ele navega para outra página.
    // Objetivo: nenhum worker, timer ou listener continuar vivo depois da saída.
    const addSpy = jest.spyOn(document, 'addEventListener');
    const removeSpy = jest.spyOn(document, 'removeEventListener');
    const harness = await RouterTestingHarness.create();
    const page = await enterAndVerify(harness);
    const listener = addSpy.mock.calls.find(([type]) => type === 'visibilitychange')?.[1];
    expect(page.challengeStatus()).toBe('verified');
    expect(listener).toBeDefined();

    await harness.navigateByUrl('/elsewhere');
    jest.advanceTimersByTime(600_000);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(workers[0].terminate).toHaveBeenCalledTimes(1);
    expect(getChallenge).toHaveBeenCalledTimes(1);
    expect(removeSpy).toHaveBeenCalledWith('visibilitychange', listener);
  });

  it('should create a new challenge facade when the page is entered again', async () => {
    // Cenário: visitante sai de /contact e volta.
    // Objetivo: a nova página começar com verificação própria, sem estado da anterior.
    const harness = await RouterTestingHarness.create();
    const first = await enterAndVerify(harness);
    const firstFacade = first['challengeFacade'];
    await harness.navigateByUrl('/elsewhere');

    const second = await harness.navigateByUrl('/contact', ContactPageComponent);

    expect(second['challengeFacade']).not.toBe(firstFacade);
    expect(second.challengeStatus()).toBe('idle');
  });
});
