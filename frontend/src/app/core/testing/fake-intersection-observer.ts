/** Função chamada pelo observador falso com as entradas simuladas. */
type ObserverCallback = (entries: Partial<IntersectionObserverEntry>[]) => void;

/**
 * IntersectionObserver falso para specs: guarda as instâncias e permite simular a visibilidade.
 */
export class FakeIntersectionObserver {
  /** Observadores criados desde a última instalação. */
  static readonly instances: FakeIntersectionObserver[] = [];

  /** Espião das chamadas a `observe`. */
  readonly observe = jest.fn();
  /** Espião das chamadas a `disconnect`; um observador desconectado deixa de contar como ativo. */
  readonly disconnect = jest.fn();

  /** Registra a instância para que os testes possam simular a visibilidade. */
  constructor(
    private readonly callback: ObserverCallback,
    readonly options?: IntersectionObserverInit,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  /** Substitui o `IntersectionObserver` global pelo falso e devolve a função que restaura o original. */
  static install(): () => void {
    const target = globalThis as { IntersectionObserver?: unknown };
    const original = target.IntersectionObserver;
    FakeIntersectionObserver.instances.length = 0;
    target.IntersectionObserver = FakeIntersectionObserver;
    return () => {
      target.IntersectionObserver = original;
      FakeIntersectionObserver.instances.length = 0;
    };
  }

  /** Simula todos os observadores ainda conectados vendo o elemento (>= 50 %). */
  static showAll(): void {
    for (const observer of FakeIntersectionObserver.instances) {
      if (observer.disconnect.mock.calls.length === 0) {
        observer.callback([{ isIntersecting: true, intersectionRatio: 1 }]);
      }
    }
  }

  /** Quantidade de observadores ainda conectados. */
  static get activeCount(): number {
    return FakeIntersectionObserver.instances.filter(
      (observer) => observer.disconnect.mock.calls.length === 0,
    ).length;
  }
}
