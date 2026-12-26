import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { take, type Subscription } from 'rxjs';
import { APP_CLOCK_NOW } from '../../../core/config/ui-behavior.config';
import { POW_SOLVER_WORKER_FACTORY } from '../../../core/workers/pow-solver-worker.factory';
import {
  solvePow,
  type PowWorkerRequest,
  type PowWorkerResponse,
} from '../../../core/workers/pow-solver';
import {
  CONTACT_CHALLENGE_PROVIDER,
  type ContactChallengeResponse,
  type ContactChallengeSolution,
  type ContactChallengeStatus,
} from '../models/contact-challenge.models';

const MIN_SOLUTION_AGE_MS = 3000;
const REFRESH_LEAD_MS = 60_000;
const MIN_REFRESH_DELAY_MS = 5_000;

/**
 * Facade de ciclo de vida da prova de trabalho (PoW) do formulário de contato.
 * Provida no componente da página (não na rota) para cancelar worker e timers ao sair.
 */
@Injectable()
export class ContactChallengeFacade {
  private readonly challengeProvider = inject(CONTACT_CHALLENGE_PROVIDER);
  private readonly workerFactory = inject(POW_SOLVER_WORKER_FACTORY);
  private readonly clockNow = inject(APP_CLOCK_NOW);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _status = signal<ContactChallengeStatus>('idle');
  private readonly _imagesEnabled = signal<boolean | null>(null);
  private readonly _errorCode = signal<string | null>(null);

  readonly status = this._status.asReadonly();
  readonly imagesEnabled = this._imagesEnabled.asReadonly();
  readonly errorCode = this._errorCode.asReadonly();
  readonly isVerified = computed<boolean>(() => this._status() === 'verified');

  private destroyed = false;
  private generation = 0;
  private requestSubscription: Subscription | null = null;
  private activeAbortController: AbortController | null = null;
  private worker: Worker | null = null;
  private activeWorkerRequestId: string | null = null;
  private currentSolution: ContactChallengeSolution | null = null;
  private receivedAtMs: number | null = null;
  private lastError: Error | null = null;

  private refreshTimerId: ReturnType<typeof setTimeout> | null = null;
  private refreshDueAtMs: number | null = null;
  private minAgeTimerId: ReturnType<typeof setTimeout> | null = null;
  private minAgeReject: ((reason?: unknown) => void) | null = null;

  private readyPromise: Promise<void> | null = null;
  private resolveReady: (() => void) | null = null;
  private rejectReady: ((reason?: unknown) => void) | null = null;

  private readonly onVisibilityChange = (): void => {
    this.handleVisibilityChange();
  };

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }

    this.destroyRef.onDestroy(() => {
      this.cleanupOnDestroy();
    });
  }

  /**
   * Inicia a busca do primeiro desafio somente quando ainda estiver em `idle`.
   */
  ensureStarted(): void {
    if (this.destroyed) {
      return;
    }
    if (this._status() === 'idle') {
      this.refresh();
    }
  }

  /**
   * Cancela qualquer operação anterior, busca um novo desafio e resolve o PoW.
   */
  refresh(): void {
    if (this.destroyed) {
      return;
    }

    this.generation += 1;
    const currentGeneration = this.generation;

    this.cancelInFlightWork();
    this.clearRefreshTimer();
    this.clearMinAgeWait(new Error('challenge_cancelled'));

    this.currentSolution = null;
    this.receivedAtMs = null;
    this._errorCode.set(null);
    this._status.set('loading');

    const promise = this.ensureReadyPromise();

    this.requestSubscription = this.challengeProvider()
      .pipe(take(1))
      .subscribe({
        next: (challenge) => {
          if (this.isStale(currentGeneration)) {
            return;
          }
          this.receivedAtMs = this.clockNow();
          this._imagesEnabled.set(challenge.imagesEnabled);
          this._status.set('solving');
          this.solveChallenge(challenge, currentGeneration);
        },
        error: (err: unknown) => {
          if (this.isStale(currentGeneration)) {
            return;
          }
          const code = this.extractErrorCode(err, 'challenge_fetch_failed');
          this.fail(code, err instanceof Error ? err : undefined);
        },
      });

    // Mantém a referência da promise ativa sem rejeição não tratada caso refresh() seja chamado sem await.
    promise.catch(() => undefined);
  }

  /**
   * Retorna a solução pronta para envio, aguardando conclusão e a idade mínima de 3 s.
   * A solução devolvida é de uso único e é invalidada imediatamente após o retorno.
   * Após uma falha, tenta de novo. A rejeição preserva o erro tipado da busca do desafio.
   */
  async getSolutionForSubmit(): Promise<ContactChallengeSolution> {
    if (this.destroyed) {
      throw new Error('challenge_destroyed');
    }

    if (this._status() === 'idle' || this._status() === 'error') {
      this.refresh();
    }

    // A nova busca pode falhar de forma síncrona, antes de haver promise para aguardar.
    if (this._status() === 'error') {
      throw this.lastError ?? new Error('challenge_error');
    }

    if (this._status() === 'loading' || this._status() === 'solving') {
      await this.ensureReadyPromise();
    }

    if (this.destroyed || !this.currentSolution || this.receivedAtMs === null) {
      throw new Error(this._errorCode() ?? 'challenge_unavailable');
    }

    const elapsedMs = this.clockNow() - this.receivedAtMs;
    const remainingMs = MIN_SOLUTION_AGE_MS - elapsedMs;
    if (remainingMs > 0) {
      await this.waitForMinAge(Math.ceil(remainingMs));
    }

    if (this.destroyed || !this.currentSolution) {
      throw new Error(this._errorCode() ?? 'challenge_cancelled');
    }

    const solution = this.currentSolution;
    this.currentSolution = null;
    this.receivedAtMs = null;
    this.clearRefreshTimer();
    this._status.set('idle');

    return solution;
  }

  /**
   * Descarta a solução atual (após qualquer resposta de POST) e solicita novo desafio.
   */
  resetAfterSubmit(): void {
    if (this.destroyed) {
      return;
    }
    this.currentSolution = null;
    this.receivedAtMs = null;
    this.refresh();
  }

  private solveChallenge(challenge: ContactChallengeResponse, currentGeneration: number): void {
    const worker = this.ensureWorker();
    if (worker) {
      this.solveWithWorker(worker, challenge, currentGeneration);
      return;
    }

    this.solveWithFallback(challenge, currentGeneration);
  }

  private solveWithWorker(
    worker: Worker,
    challenge: ContactChallengeResponse,
    currentGeneration: number,
  ): void {
    const requestId = `pow-${currentGeneration}`;
    this.activeWorkerRequestId = requestId;

    const handleMessage = (event: MessageEvent<PowWorkerResponse>): void => {
      const data = event.data;
      if (!data || data.requestId !== requestId) {
        return;
      }

      detachListeners();
      if (this.isStale(currentGeneration)) {
        return;
      }

      this.activeWorkerRequestId = null;

      switch (data.type) {
        case 'solved':
          this.completeVerification(challenge, data.number);
          return;
        case 'not-found':
          this.fail('challenge_not_found');
          return;
        case 'cancelled':
          return;
        case 'error':
          this.fail('challenge_worker_error');
          return;
      }
    };

    const handleError = (): void => {
      detachListeners();
      if (this.isStale(currentGeneration)) {
        return;
      }
      this.activeWorkerRequestId = null;
      this.terminateWorker();
      this.fail('challenge_worker_error');
    };

    const detachListeners = (): void => {
      worker.removeEventListener('message', handleMessage);
      worker.removeEventListener('error', handleError);
    };

    worker.addEventListener('message', handleMessage);
    worker.addEventListener('error', handleError);

    const message: PowWorkerRequest = {
      type: 'solve',
      requestId,
      salt: challenge.salt,
      challenge: challenge.challenge,
      maxNumber: challenge.maxNumber,
    };
    worker.postMessage(message);
  }

  private solveWithFallback(challenge: ContactChallengeResponse, currentGeneration: number): void {
    const controller = new AbortController();
    this.activeAbortController = controller;

    solvePow(challenge.salt, challenge.challenge, challenge.maxNumber, {
      signal: controller.signal,
    })
      .then((found) => {
        if (this.isStale(currentGeneration) || controller.signal.aborted) {
          return;
        }
        this.activeAbortController = null;
        if (found === null) {
          this.fail('challenge_not_found');
          return;
        }
        this.completeVerification(challenge, found);
      })
      .catch(() => {
        if (this.isStale(currentGeneration) || controller.signal.aborted) {
          return;
        }
        this.activeAbortController = null;
        this.fail('challenge_solve_failed');
      });
  }

  private completeVerification(challenge: ContactChallengeResponse, number: number): void {
    this.currentSolution = {
      algorithm: challenge.algorithm,
      challenge: challenge.challenge,
      salt: challenge.salt,
      maxNumber: challenge.maxNumber,
      issuedAtUtc: challenge.issuedAtUtc,
      expiresAtUtc: challenge.expiresAtUtc,
      pepperVersion: challenge.pepperVersion,
      signature: challenge.signature,
      number,
    };

    this._errorCode.set(null);
    this._status.set('verified');
    this.scheduleBackgroundRefresh(challenge);
    this.settleReadySuccess();
  }

  private fail(code: string, cause: Error = new Error(code)): void {
    this.lastError = cause;
    this.currentSolution = null;
    this.receivedAtMs = null;
    this.clearRefreshTimer();
    this._errorCode.set(code);
    this._status.set('error');
    this.settleReadyError(cause);
  }

  private scheduleBackgroundRefresh(challenge: ContactChallengeResponse): void {
    const issuedMs = Date.parse(challenge.issuedAtUtc);
    const expiresMs = Date.parse(challenge.expiresAtUtc);
    const lifetimeMs =
      Number.isFinite(issuedMs) && Number.isFinite(expiresMs)
        ? expiresMs - issuedMs
        : MIN_REFRESH_DELAY_MS + REFRESH_LEAD_MS;
    const delayMs = Math.max(MIN_REFRESH_DELAY_MS, lifetimeMs - REFRESH_LEAD_MS);

    this.refreshDueAtMs = this.clockNow() + delayMs;
    if (this.isDocumentHidden()) {
      this.clearTimerHandle();
      return;
    }

    this.armRefreshTimer(delayMs);
  }

  private armRefreshTimer(delayMs: number): void {
    this.clearTimerHandle();
    this.refreshTimerId = setTimeout(() => {
      this.refreshTimerId = null;
      if (this.destroyed || this._status() !== 'verified') {
        return;
      }
      if (this.isDocumentHidden()) {
        return;
      }
      this.refresh();
    }, delayMs);
  }

  private handleVisibilityChange(): void {
    if (this.destroyed || this._status() !== 'verified' || this.refreshDueAtMs === null) {
      return;
    }

    if (this.isDocumentHidden()) {
      this.clearTimerHandle();
      return;
    }

    const remainingMs = this.refreshDueAtMs - this.clockNow();
    if (remainingMs <= 0) {
      this.refresh();
      return;
    }

    this.armRefreshTimer(Math.ceil(remainingMs));
  }

  private waitForMinAge(delayMs: number): Promise<void> {
    this.clearMinAgeWait(new Error('challenge_cancelled'));

    return new Promise<void>((resolve, reject) => {
      this.minAgeReject = reject;
      this.minAgeTimerId = setTimeout(() => {
        this.minAgeTimerId = null;
        this.minAgeReject = null;
        resolve();
      }, delayMs);
    });
  }

  private ensureReadyPromise(): Promise<void> {
    if (!this.readyPromise) {
      this.readyPromise = new Promise<void>((resolve, reject) => {
        this.resolveReady = resolve;
        this.rejectReady = reject;
      });
    }
    return this.readyPromise;
  }

  private settleReadySuccess(): void {
    const resolve = this.resolveReady;
    this.readyPromise = null;
    this.resolveReady = null;
    this.rejectReady = null;
    resolve?.();
  }

  private settleReadyError(error: unknown): void {
    const reject = this.rejectReady;
    this.readyPromise = null;
    this.resolveReady = null;
    this.rejectReady = null;
    reject?.(error);
  }

  private ensureWorker(): Worker | null {
    if (!this.worker) {
      this.worker = this.workerFactory();
    }
    return this.worker;
  }

  private cancelInFlightWork(): void {
    this.requestSubscription?.unsubscribe();
    this.requestSubscription = null;

    if (this.activeAbortController) {
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }

    if (this.worker && this.activeWorkerRequestId) {
      const cancelMessage: PowWorkerRequest = {
        type: 'cancel',
        requestId: this.activeWorkerRequestId,
      };
      this.worker.postMessage(cancelMessage);
      this.activeWorkerRequestId = null;
    }
  }

  private terminateWorker(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.activeWorkerRequestId = null;
  }

  private clearTimerHandle(): void {
    if (this.refreshTimerId !== null) {
      clearTimeout(this.refreshTimerId);
      this.refreshTimerId = null;
    }
  }

  private clearRefreshTimer(): void {
    this.clearTimerHandle();
    this.refreshDueAtMs = null;
  }

  private clearMinAgeWait(reason?: unknown): void {
    if (this.minAgeTimerId !== null) {
      clearTimeout(this.minAgeTimerId);
      this.minAgeTimerId = null;
    }
    if (this.minAgeReject) {
      const reject = this.minAgeReject;
      this.minAgeReject = null;
      reject(reason);
    }
  }

  private isStale(targetGeneration: number): boolean {
    return this.destroyed || targetGeneration !== this.generation;
  }

  private isDocumentHidden(): boolean {
    return typeof document !== 'undefined' && document.visibilityState === 'hidden';
  }

  private extractErrorCode(err: unknown, fallback: string): string {
    if (err instanceof Error && err.message.trim().length > 0) {
      return err.message;
    }
    if (typeof err === 'object' && err !== null && 'status' in err) {
      const status = (err as { status?: unknown }).status;
      if (typeof status === 'number') {
        return `http_${status}`;
      }
    }
    return fallback;
  }

  private cleanupOnDestroy(): void {
    this.destroyed = true;
    this.generation += 1;

    this.cancelInFlightWork();
    this.terminateWorker();
    this.clearRefreshTimer();
    this.clearMinAgeWait(new Error('challenge_destroyed'));
    this.settleReadyError(new Error('challenge_destroyed'));

    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
  }
}
