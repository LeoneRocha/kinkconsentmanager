interface WatchdogApi {
  install(win: unknown, doc: unknown, options?: Record<string, number>): void;
  RETRY_PARAM: string;
  FAILED_CLASS: string;
  STUCK_TIMEOUT_MS: number;
  FETCH_FALLBACK_MS: number;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const watchdog = require('../../../../public/boot-watchdog.v1.js') as WatchdogApi;

describe('boot-watchdog.v1', () => {
  type Handler = (event: { target: unknown }) => void;

  function setup(href: string, loaderPresent = true, fetchImpl?: jest.Mock) {
    let handler: Handler | undefined;
    const classes = new Set<string>();
    const loader = loaderPresent ? { classList: { add: (c: string) => classes.add(c) } } : null;
    const replace = jest.fn();
    const fetchFn = fetchImpl ?? jest.fn().mockResolvedValue({});
    const win: Record<string, unknown> = {
      location: { href, origin: 'https://kcm.test', replace },
      fetch: fetchFn,
      setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
      addEventListener: (_type: string, fn: Handler, capture: boolean) => {
        expect(capture).toBe(true);
        handler = fn;
      },
    };
    const doc = { querySelector: () => loader };
    watchdog.install(win, doc);
    return {
      win,
      classes,
      replace,
      fetchFn,
      fire: (target: unknown) => handler?.({ target }),
    };
  }

  const moduleScript = {
    tagName: 'SCRIPT',
    type: 'module',
    src: 'https://kcm.test/main-ABC.js',
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Date, 'now').mockReturnValue(111);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  // Cenário: main module falha sem marcador na URL.
  // Objetivo: fetch com cache reload e replace com kcm_boot_retry, preservando query e hash.
  it('should refetch the script and replace the url with the retry marker', async () => {
    const t = setup('https://kcm.test/dashboard?a=1#x');

    t.fire(moduleScript);
    await Promise.resolve();
    await Promise.resolve();

    expect(t.fetchFn).toHaveBeenCalledWith(moduleScript.src, { cache: 'reload' });
    expect(t.replace).toHaveBeenCalledTimes(1);
    expect(t.replace).toHaveBeenCalledWith(
      `https://kcm.test/dashboard?a=1&${watchdog.RETRY_PARAM}=111#x`,
    );
    expect(t.classes.size).toBe(0);
  });

  // Cenário: fetch rejeita ou trava.
  // Objetivo: recarregar mesmo assim (rejeição) ou após o timeout curto (travado).
  it('should still replace the url when fetch rejects or hangs', async () => {
    const rejecting = setup('https://kcm.test/', true, jest.fn().mockRejectedValue(new Error('x')));
    rejecting.fire(moduleScript);
    await Promise.resolve();
    await Promise.resolve();
    expect(rejecting.replace).toHaveBeenCalledWith(`https://kcm.test/?${watchdog.RETRY_PARAM}=111`);

    const hanging = setup(
      'https://kcm.test/',
      true,
      jest.fn().mockReturnValue(new Promise(() => undefined)),
    );
    hanging.fire(moduleScript);
    expect(hanging.replace).not.toHaveBeenCalled();
    jest.advanceTimersByTime(watchdog.FETCH_FALLBACK_MS);
    expect(hanging.replace).toHaveBeenCalledTimes(1);
  });

  // Cenário: URL já tem o marcador.
  // Objetivo: não recarregar e exibir o painel de falha.
  it('should mark failure and not reload when the marker is already present', () => {
    const t = setup(`https://kcm.test/dashboard?${watchdog.RETRY_PARAM}=1`);

    t.fire(moduleScript);

    expect(t.replace).not.toHaveBeenCalled();
    expect(t.fetchFn).not.toHaveBeenCalled();
    expect(t.classes.has(watchdog.FAILED_CLASS)).toBe(true);
  });

  // Cenário: nada acontece até o timeout de travamento.
  // Objetivo: com splash presente, só adicionar a classe de falha, sem recarregar.
  it('should only mark failure on the stuck timeout while the splash exists', () => {
    const t = setup('https://kcm.test/dashboard');

    jest.advanceTimersByTime(watchdog.STUCK_TIMEOUT_MS);

    expect(t.classes.has(watchdog.FAILED_CLASS)).toBe(true);
    expect(t.replace).not.toHaveBeenCalled();
  });

  // Cenário: splash já removido pelo Angular.
  // Objetivo: nem erro de script nem timeout fazem nada.
  it('should do nothing when the splash is gone', () => {
    const t = setup('https://kcm.test/dashboard', false);

    t.fire(moduleScript);
    jest.advanceTimersByTime(watchdog.STUCK_TIMEOUT_MS);

    expect(t.fetchFn).not.toHaveBeenCalled();
    expect(t.replace).not.toHaveBeenCalled();
    expect(t.classes.size).toBe(0);
  });

  // Cenário: erro de imagem, de link e de runtime (target é a window).
  // Objetivo: ignorar.
  it('should ignore non-script and runtime errors', () => {
    const t = setup('https://kcm.test/dashboard');

    t.fire({ tagName: 'IMG', src: 'https://kcm.test/a.png' });
    t.fire({ tagName: 'LINK', href: 'x.css' });
    t.fire(t.win);

    expect(t.fetchFn).not.toHaveBeenCalled();
    expect(t.replace).not.toHaveBeenCalled();
    expect(t.classes.size).toBe(0);
  });

  // Cenário: vários scripts falham na mesma página.
  // Objetivo: disparar o reload uma única vez.
  it('should trigger the retry only once per page', async () => {
    const t = setup('https://kcm.test/dashboard');

    t.fire(moduleScript);
    t.fire({ tagName: 'SCRIPT', type: 'module', src: 'https://kcm.test/chunk-2.js' });
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(watchdog.FETCH_FALLBACK_MS);

    expect(t.fetchFn).toHaveBeenCalledTimes(1);
    expect(t.replace).toHaveBeenCalledTimes(1);
  });
});
