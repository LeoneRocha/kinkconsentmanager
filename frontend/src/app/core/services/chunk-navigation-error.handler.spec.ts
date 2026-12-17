import { TestBed } from '@angular/core/testing';
import { NavigationError } from '@angular/router';
import { CHUNK_RELOAD_STORAGE_KEY } from '../utils/chunk-reload.helper';
import { handleChunkNavigationError } from './chunk-navigation-error.handler';

describe('handleChunkNavigationError', () => {
  const chunkError = new TypeError(
    'Failed to fetch dynamically imported module: http://localhost/chunk-abc.js',
  );
  let assignSpy: jest.Mock;

  beforeEach(() => {
    sessionStorage.clear();
    assignSpy = jest.fn();
  });

  afterEach(() => {
    sessionStorage.clear();
    jest.restoreAllMocks();
  });

  // Cenário: Navegação direta para /download falha ao carregar o chunk.
  // Objetivo: Recarregar uma única vez na URL pretendida; na segunda falha dentro da trava, não recarregar.
  it('should reload to the intended url once and not again inside the guard window', () => {
    TestBed.runInInjectionContext(() => {
      handleChunkNavigationError(new NavigationError(1, '/download', chunkError), assignSpy);
      handleChunkNavigationError(new NavigationError(2, '/download', chunkError), assignSpy);
    });

    expect(assignSpy).toHaveBeenCalledTimes(1);
    expect(assignSpy).toHaveBeenCalledWith('/download');
    expect(sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY)).not.toBeNull();
  });

  // Cenário: Erro de navegação que não é de chunk.
  // Objetivo: Não recarregar.
  it('should ignore navigation errors that are not chunk load errors', () => {
    TestBed.runInInjectionContext(() => {
      handleChunkNavigationError(new NavigationError(1, '/download', new Error('boom')), assignSpy);
    });

    expect(assignSpy).not.toHaveBeenCalled();
  });

  // Cenário: sessionStorage rejeita gravação (modo privado, quota).
  // Objetivo: sem trava gravada, não recarrega (evita loop).
  it('should not reload when the guard cannot be persisted', () => {
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });

    TestBed.runInInjectionContext(() => {
      handleChunkNavigationError(new NavigationError(1, '/download', chunkError), assignSpy);
    });

    expect(assignSpy).not.toHaveBeenCalled();
  });
});
