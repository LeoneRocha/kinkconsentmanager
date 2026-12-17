import { clearBootRetryMarker, handleBootstrapFailure } from './boot.helper';

describe('boot.helper', () => {
  const chunkError = new TypeError('Failed to fetch dynamically imported module: /main-ABC.js');

  function createLoader(): HTMLElement {
    document.body.innerHTML = '<div class="kcm-boot-loader"></div>';
    return document.querySelector('.kcm-boot-loader') as HTMLElement;
  }

  afterEach(() => {
    document.body.innerHTML = '';
    jest.restoreAllMocks();
  });

  // Cenário: o getter de sessionStorage lança (cookies bloqueados).
  // Objetivo: não propagar exceção, não recarregar e mostrar o painel de falha.
  it('should show the failure panel without throwing when the sessionStorage getter throws', () => {
    const loader = createLoader();
    const reload = jest.fn();
    const win = {
      location: { reload },
      get sessionStorage(): Storage {
        throw new Error('denied');
      },
    } as unknown as Window;

    expect(() => handleBootstrapFailure(chunkError, win, document)).not.toThrow();

    expect(reload).not.toHaveBeenCalled();
    expect(loader.classList.contains('kcm-boot-loader--failed')).toBe(true);
  });

  // Cenário: erro que não é de chunk.
  // Objetivo: apenas exibir o painel de falha.
  it('should show the failure panel for non-chunk errors', () => {
    const loader = createLoader();
    const reload = jest.fn();
    const win = { location: { reload }, sessionStorage } as unknown as Window;

    handleBootstrapFailure(new Error('boom'), win, document);

    expect(reload).not.toHaveBeenCalled();
    expect(loader.classList.contains('kcm-boot-loader--failed')).toBe(true);
  });

  // Cenário: falha de chunk com storage funcional e sem trava anterior.
  // Objetivo: recarregar uma vez e não exibir o painel.
  it('should reload once on a chunk error when the guard can persist', () => {
    sessionStorage.clear();
    const loader = createLoader();
    const reload = jest.fn();
    const win = { location: { reload }, sessionStorage } as unknown as Window;

    handleBootstrapFailure(chunkError, win, document);

    expect(reload).toHaveBeenCalledTimes(1);
    expect(loader.classList.contains('kcm-boot-loader--failed')).toBe(false);
    sessionStorage.clear();
  });

  // Cenário: falha de chunk com storage que rejeita gravação.
  // Objetivo: falhar fechado, sem reload e com painel visível.
  it('should not reload and should show the panel when the storage rejects writes', () => {
    const loader = createLoader();
    const reload = jest.fn();
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    const win = { location: { reload }, sessionStorage: storage } as unknown as Window;

    handleBootstrapFailure(chunkError, win, document);

    expect(reload).not.toHaveBeenCalled();
    expect(loader.classList.contains('kcm-boot-loader--failed')).toBe(true);
  });

  // Cenário: bootstrap OK numa URL com o marcador e outros parâmetros.
  // Objetivo: remover só kcm_boot_retry, preservando path, demais params e hash.
  it('should remove only the retry marker from the url', () => {
    window.history.replaceState(null, '', '/dashboard?a=1&kcm_boot_retry=123&b=2#sec');

    clearBootRetryMarker(window);

    expect(window.location.pathname + window.location.search + window.location.hash).toBe(
      '/dashboard?a=1&b=2#sec',
    );
  });

  // Cenário: URL sem marcador.
  // Objetivo: não chamar replaceState.
  it('should not touch the history when there is no marker', () => {
    window.history.replaceState(null, '', '/dashboard?a=1');
    const spy = jest.spyOn(window.history, 'replaceState');

    clearBootRetryMarker(window);

    expect(spy).not.toHaveBeenCalled();
  });
});
