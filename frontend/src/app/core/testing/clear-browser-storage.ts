import { TestBed } from '@angular/core/testing';
import { BROWSER_STORAGE_REPOSITORY_TOKEN } from '../repositories/browser-storage.repository';

/**
 * Esvazia o `localStorage` e o `sessionStorage` pelo repositório, sem acesso nativo nos specs.
 * Instancia o módulo de teste: em `beforeEach`, chame depois do `configureTestingModule`; antes dele, só com um
 * `TestBed.resetTestingModule()` em seguida.
 */
export function clearBrowserStorage(): void {
  const repository = TestBed.inject(BROWSER_STORAGE_REPOSITORY_TOKEN);
  repository.clear('local');
  repository.clear('session');
}
