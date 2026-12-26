import { InjectionToken } from '@angular/core';

export type PowSolverWorkerFactory = () => Worker | null;

/**
 * Provider factory desacoplado para instanciar o Web Worker de prova de trabalho (PoW).
 * Retorna `null` quando Web Workers não estão disponíveis ou falham ao inicializar,
 * permitindo fallback controlado na thread principal.
 */
export const POW_SOLVER_WORKER_FACTORY = new InjectionToken<PowSolverWorkerFactory>(
  'POW_SOLVER_WORKER_FACTORY',
  {
    providedIn: 'root',
    factory: () => () => {
      if (typeof Worker === 'undefined') {
        return null;
      }

      try {
        return new Worker(new URL('./pow-solver.worker', import.meta.url), { type: 'module' });
      } catch {
        return null;
      }
    },
  },
);
