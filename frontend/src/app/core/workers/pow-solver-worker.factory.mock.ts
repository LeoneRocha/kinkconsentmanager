import { InjectionToken } from '@angular/core';

export type PowSolverWorkerFactory = () => Worker | null;

/**
 * Versão de teste (Jest) sem referência a `import.meta.url`, retornando `null` por padrão
 * para acionar o fallback assíncrono controlado ou permitir mock via DI.
 */
export const POW_SOLVER_WORKER_FACTORY = new InjectionToken<PowSolverWorkerFactory>(
  'POW_SOLVER_WORKER_FACTORY',
  {
    providedIn: 'root',
    factory: () => () => null,
  },
);
