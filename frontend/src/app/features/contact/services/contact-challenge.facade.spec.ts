import { createHash } from 'node:crypto';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { APP_CLOCK_NOW } from '../../../core/config/ui-behavior.config';
import type { PowWorkerRequest, PowWorkerResponse } from '../../../core/workers/pow-solver';
import { POW_SOLVER_WORKER_FACTORY } from '../../../core/workers/pow-solver-worker.factory';
import {
  CONTACT_CHALLENGE_PROVIDER,
  type ContactChallengeResponse,
} from '../models/contact-challenge.models';
import { ContactApiError } from '../models/contact-submission.models';
import { ContactChallengeFacade } from './contact-challenge.facade';

class FakePowWorker {
  readonly postedMessages: PowWorkerRequest[] = [];
  terminated = false;

  private readonly listeners = new Map<string, Set<EventListener>>();

  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    const fn = typeof listener === 'function' ? listener : listener.handleEvent.bind(listener);
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    const fn = typeof listener === 'function' ? listener : listener.handleEvent.bind(listener);
    this.listeners.get(type)?.delete(fn);
  }

  postMessage(message: PowWorkerRequest): void {
    this.postedMessages.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  emitMessage(data: PowWorkerResponse): void {
    const event = { data } as MessageEvent<PowWorkerResponse>;
    for (const listener of Array.from(this.listeners.get('message') ?? [])) {
      listener(event);
    }
  }

  emitError(): void {
    const event = new Event('error');
    for (const listener of Array.from(this.listeners.get('error') ?? [])) {
      listener(event);
    }
  }
}

function makeChallenge(
  overrides: Partial<ContactChallengeResponse> = {},
  secret = 7,
): ContactChallengeResponse {
  const salt = overrides.salt ?? '0123456789abcdef0123456789abcdef';
  const challenge =
    overrides.challenge ?? createHash('sha256').update(`${salt}:${secret}`, 'utf8').digest('hex');
  return {
    algorithm: 'SHA-256',
    challenge,
    salt,
    maxNumber: 100,
    issuedAtUtc: '2026-12-26T19:00:00.000Z',
    expiresAtUtc: '2026-12-26T19:05:00.000Z',
    pepperVersion: 1,
    signature: 'sig-v1',
    imagesEnabled: true,
    ...overrides,
  };
}

function setDocumentVisibility(state: DocumentVisibilityState): void {
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
}

describe('ContactChallengeFacade', () => {
  let nowMs: number;
  let fakeWorker: FakePowWorker | null;
  let providerFn: jest.Mock<Observable<ContactChallengeResponse>, []>;

  beforeEach(() => {
    jest.useFakeTimers();
    nowMs = 1000;
    fakeWorker = null;
    providerFn = jest.fn<Observable<ContactChallengeResponse>, []>();
    setDocumentVisibility('visible');
  });

  afterEach(() => {
    setDocumentVisibility('visible');
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function createFacade(useWorker: boolean): ContactChallengeFacade {
    fakeWorker = useWorker ? new FakePowWorker() : null;

    TestBed.configureTestingModule({
      providers: [
        ContactChallengeFacade,
        { provide: CONTACT_CHALLENGE_PROVIDER, useValue: providerFn },
        { provide: POW_SOLVER_WORKER_FACTORY, useValue: () => fakeWorker },
        { provide: APP_CLOCK_NOW, useValue: () => nowMs },
      ],
    });

    return TestBed.inject(ContactChallengeFacade);
  }

  it('should transition idle -> loading -> solving -> verified using Web Worker', () => {
    // Cenário: desafio obtido via provider e resolvido pelo worker mockado.
    // Objetivo: percorrer todos os estados e expor imagesEnabled e isVerified corretamente.
    const subject = new Subject<ContactChallengeResponse>();
    providerFn.mockReturnValue(subject.asObservable());
    const facade = createFacade(true);

    expect(facade.status()).toBe('idle');
    expect(facade.isVerified()).toBe(false);

    facade.ensureStarted();
    expect(facade.status()).toBe('loading');

    const challenge = makeChallenge({ imagesEnabled: false });
    subject.next(challenge);
    subject.complete();

    expect(facade.status()).toBe('solving');
    expect(facade.imagesEnabled()).toBe(false);

    const solveRequest = fakeWorker?.postedMessages[0];
    expect(solveRequest?.type).toBe('solve');
    if (solveRequest && solveRequest.type === 'solve') {
      fakeWorker?.emitMessage({
        type: 'solved',
        requestId: solveRequest.requestId,
        number: 7,
      });
    }

    expect(facade.status()).toBe('verified');
    expect(facade.isVerified()).toBe(true);
    expect(facade.errorCode()).toBeNull();
  });

  it('should fall back to in-process solvePow when worker factory returns null', async () => {
    // Cenário: ambiente sem suporte a Web Worker (factory retorna null).
    // Objetivo: resolver o desafio usando solvePow diretamente e transitar para verified.
    jest.useRealTimers();
    const challenge = makeChallenge({}, 5);
    providerFn.mockReturnValue(of(challenge));
    const facade = createFacade(false);

    facade.ensureStarted();

    // Aguarda resolução assíncrona de crypto.subtle.digest.
    for (let i = 0; i < 20 && facade.status() !== 'verified'; i++) {
      await new Promise<void>((resolve) => setTimeout(resolve, 10));
    }

    expect(facade.status()).toBe('verified');
    expect(facade.isVerified()).toBe(true);
  });

  it('should wait remaining time until 3 seconds elapsed and invalidate solution after single use', async () => {
    // Cenário: desafio recebido em t=1000ms e submetido em t=1800ms (800ms de idade).
    // Objetivo: aguardar os 2200ms restantes, devolver a solução e invalidá-la após o uso.
    const challenge = makeChallenge({}, 12);
    providerFn.mockReturnValue(of(challenge));
    const facade = createFacade(true);

    facade.ensureStarted();
    const solveRequest = fakeWorker?.postedMessages[0];
    if (solveRequest && solveRequest.type === 'solve') {
      fakeWorker?.emitMessage({
        type: 'solved',
        requestId: solveRequest.requestId,
        number: 12,
      });
    }

    nowMs = 1800;
    let resolved = false;
    const solutionPromise = facade.getSolutionForSubmit().then((sol) => {
      resolved = true;
      return sol;
    });

    await Promise.resolve();
    expect(resolved).toBe(false);

    jest.advanceTimersByTime(2199);
    await Promise.resolve();
    expect(resolved).toBe(false);

    jest.advanceTimersByTime(1);
    const solution = await solutionPromise;

    expect(solution.number).toBe(12);
    expect(solution.challenge).toBe(challenge.challenge);
    expect(facade.status()).toBe('idle');
    expect(facade.isVerified()).toBe(false);
  });

  it('should schedule background refresh 60 seconds before expiration', () => {
    // Cenário: desafio com validade de 5 minutos (300s).
    // Objetivo: renovar automaticamente aos 240s (60s antes de expirar).
    const first = makeChallenge({}, 3);
    const second = makeChallenge({ salt: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }, 4);
    providerFn.mockReturnValueOnce(of(first)).mockReturnValueOnce(of(second));
    const facade = createFacade(true);

    facade.ensureStarted();
    const firstReq = fakeWorker?.postedMessages[0];
    if (firstReq && firstReq.type === 'solve') {
      fakeWorker?.emitMessage({ type: 'solved', requestId: firstReq.requestId, number: 3 });
    }
    expect(providerFn).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(239_999);
    expect(providerFn).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1);
    expect(providerFn).toHaveBeenCalledTimes(2);
    expect(facade.status()).toBe('solving');
  });

  it('should pause refresh while document is hidden and resume when visible again', () => {
    // Cenário: aba fica oculta antes do vencimento do timer de renovação.
    // Objetivo: não renovar em segundo plano enquanto oculta e renovar ao ficar visível.
    const first = makeChallenge({}, 3);
    const second = makeChallenge({ salt: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' }, 4);
    providerFn.mockReturnValueOnce(of(first)).mockReturnValueOnce(of(second));
    const facade = createFacade(true);

    facade.ensureStarted();
    const firstReq = fakeWorker?.postedMessages[0];
    if (firstReq && firstReq.type === 'solve') {
      fakeWorker?.emitMessage({ type: 'solved', requestId: firstReq.requestId, number: 3 });
    }

    nowMs = 1000 + 100_000;
    setDocumentVisibility('hidden');
    document.dispatchEvent(new Event('visibilitychange'));

    jest.advanceTimersByTime(200_000);
    expect(providerFn).toHaveBeenCalledTimes(1);

    nowMs = 1000 + 250_000;
    setDocumentVisibility('visible');
    document.dispatchEvent(new Event('visibilitychange'));

    expect(providerFn).toHaveBeenCalledTimes(2);
  });

  it('should enter error state on provider failure and recover on retry', () => {
    // Cenário: primeira requisição falha e a segunda tem sucesso após refresh().
    // Objetivo: expor estado error com código e voltar para solving/verified no retry.
    providerFn
      .mockReturnValueOnce(throwError(() => ({ status: 429 })))
      .mockReturnValueOnce(of(makeChallenge({}, 9)));
    const facade = createFacade(true);

    facade.ensureStarted();
    expect(facade.status()).toBe('error');
    expect(facade.errorCode()).toBe('http_429');

    facade.refresh();
    expect(facade.status()).toBe('solving');
    expect(facade.errorCode()).toBeNull();

    const solveReq = fakeWorker?.postedMessages[0];
    if (solveReq && solveReq.type === 'solve') {
      fakeWorker?.emitMessage({ type: 'solved', requestId: solveReq.requestId, number: 9 });
    }
    expect(facade.status()).toBe('verified');
  });

  it.each([false, true])(
    'should reject with the original API error when the challenge request fails (async: %s)',
    async (isAsync) => {
      // Cenário: o GET do desafio devolve um erro tipado, na hora ou depois.
      // Objetivo: entregar o mesmo erro a quem pediu a solução.
      const failure = new ContactApiError({ kind: 'rateLimited', statusCode: 429, message: 'x' });
      const response = new Subject<ContactChallengeResponse>();
      providerFn.mockReturnValue(isAsync ? response : throwError(() => failure));
      const facade = createFacade(true);

      const result = facade.getSolutionForSubmit();
      response.error(failure);

      await expect(result).rejects.toBe(failure);
    },
  );

  it('should request a new challenge when a solution is asked after a failure', async () => {
    // Cenário: a primeira busca falha e a pessoa tenta enviar de novo.
    // Objetivo: buscar outro desafio em vez de repetir o erro antigo.
    providerFn
      .mockReturnValueOnce(throwError(() => new Error('down')))
      .mockReturnValueOnce(of(makeChallenge({}, 4)));
    const facade = createFacade(true);
    facade.ensureStarted();
    expect(facade.status()).toBe('error');

    const result = facade.getSolutionForSubmit();
    const request = fakeWorker?.postedMessages[0];
    fakeWorker?.emitMessage({ type: 'solved', requestId: request?.requestId ?? '', number: 4 });
    nowMs += 3000;
    await jest.advanceTimersByTimeAsync(3000);

    expect((await result).number).toBe(4);
    expect(providerFn).toHaveBeenCalledTimes(2);
  });

  it('should terminate worker and clear timers when destroyed', () => {
    // Cenário: usuário sai da rota enquanto há worker ativo e timer de renovação agendado.
    // Objetivo: encerrar worker, remover listener e impedir renovação após destroy.
    providerFn.mockReturnValue(of(makeChallenge({}, 2)));
    const facade = createFacade(true);

    facade.ensureStarted();
    const firstReq = fakeWorker?.postedMessages[0];
    if (firstReq && firstReq.type === 'solve') {
      fakeWorker?.emitMessage({ type: 'solved', requestId: firstReq.requestId, number: 2 });
    }

    TestBed.resetTestingModule();
    jest.advanceTimersByTime(300_000);

    expect(fakeWorker?.terminated).toBe(true);
    expect(providerFn).toHaveBeenCalledTimes(1);
  });

  function solveLatest(number: number): void {
    const request = fakeWorker?.postedMessages.at(-1);
    fakeWorker?.emitMessage({ type: 'solved', requestId: request?.requestId ?? '', number });
  }

  it.each([
    ['not-found', 'challenge_not_found'],
    ['error', 'challenge_worker_error'],
  ] as const)('should fail on a %s worker reply and recover on retry', (type, code) => {
    // Cenário: o worker responde sem solução ou com falha.
    // Objetivo: ir a error e voltar a verified na nova tentativa.
    // Arrange
    providerFn.mockReturnValue(of(makeChallenge()));
    const facade = createFacade(true);
    facade.ensureStarted();
    const requestId = fakeWorker?.postedMessages[0]?.requestId ?? '';

    // Act
    fakeWorker?.emitMessage(
      type === 'error' ? { type, requestId, message: 'boom' } : { type, requestId },
    );

    // Assert
    expect(facade.status()).toBe('error');
    expect(facade.errorCode()).toBe(code);

    // Act
    facade.refresh();
    solveLatest(7);

    // Assert
    expect(facade.status()).toBe('verified');
    expect(providerFn).toHaveBeenCalledTimes(2);
  });

  it('should drop the worker after its error event and create another one on retry', () => {
    // Cenário: o worker quebra e dispara o evento error.
    // Objetivo: encerrar o worker quebrado e resolver a nova tentativa em outro.
    // Arrange
    providerFn.mockReturnValue(of(makeChallenge()));
    const facade = createFacade(true);
    facade.ensureStarted();
    const broken = fakeWorker;

    // Act
    broken?.emitError();

    // Assert
    expect(facade.status()).toBe('error');
    expect(facade.errorCode()).toBe('challenge_worker_error');
    expect(broken?.terminated).toBe(true);

    // Act
    fakeWorker = new FakePowWorker();
    facade.refresh();
    solveLatest(7);

    // Assert
    expect(broken?.postedMessages).toHaveLength(1);
    expect(fakeWorker.postedMessages[0]?.type).toBe('solve');
    expect(facade.status()).toBe('verified');
  });

  it.each([
    ['destroy', 'challenge_destroyed'],
    ['refresh', 'challenge_cancelled'],
  ] as const)(
    'should reject the pending solution on %s during the minimum age wait',
    async (action, code) => {
      // Cenário: a solução está pronta, mas ainda dentro da espera de 3 s.
      // Objetivo: a promessa rejeitar na hora, sem ficar pendente.
      // Arrange
      providerFn.mockReturnValue(of(makeChallenge()));
      const facade = createFacade(true);
      facade.ensureStarted();
      solveLatest(7);
      const onRejected = jest.fn();
      facade.getSolutionForSubmit().catch(onRejected);
      await jest.advanceTimersByTimeAsync(100);
      expect(onRejected).not.toHaveBeenCalled();

      // Act
      if (action === 'destroy') {
        TestBed.resetTestingModule();
      } else {
        facade.refresh();
      }
      await jest.advanceTimersByTimeAsync(0);

      // Assert
      expect(onRejected).toHaveBeenCalledWith(new Error(code));
    },
  );
});
