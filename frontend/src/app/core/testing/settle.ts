/**
 * Deixa as promessas e os timers pendentes andarem até o próximo ponto de espera (ex.: o próximo pedido HTTP).
 * Funciona com timers reais e com `jest.useFakeTimers()` (avança o relógio falso em 0 ms).
 */
export async function settle(): Promise<void> {
  if ('clock' in setTimeout) {
    await jest.advanceTimersByTimeAsync(0);
    return;
  }
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}
