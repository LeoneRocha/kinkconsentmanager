/** Botão que mantém um menu ou painel aberto. */
const OPEN_TRIGGER_SELECTOR = '[aria-haspopup][aria-expanded="true"]';

/**
 * Contêineres com teclado próprio e o botão de um menu aberto (nos menus do cabeçalho o foco fica nele): enquanto o
 * foco está neles, os atalhos não valem.
 */
const OVERLAY_SELECTOR = `[role="menu"], [role="listbox"], [role="dialog"], [role="alertdialog"], ${OPEN_TRIGGER_SELECTOR}`;

/** Indica se o alvo do evento é um campo de entrada, onde os atalhos devem ser ignorados (a caixa de marcar não digita). */
export function isInteractiveInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target instanceof HTMLInputElement && target.type === 'checkbox') {
    return false;
  }
  const tagName = target.tagName.toUpperCase();
  return tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT';
}

/**
 * Indica se a tecla veio de um menu, lista ou diálogo aberto fora do componente `host`. Com o foco perdido (`body`),
 * por exemplo quando o botão clicado no painel fica desabilitado, vale haver um deles aberto e visível.
 */
export function isExternalOverlayTarget(target: EventTarget | null, host: Element): boolean {
  if (target instanceof HTMLBodyElement) {
    // Ignora o que o layout esconde, como o menu do celular na tela larga.
    return [...target.querySelectorAll(OPEN_TRIGGER_SELECTOR)].some(
      (trigger) => !host.contains(trigger) && (trigger.checkVisibility?.() ?? true),
    );
  }
  const overlay = target instanceof Element ? target.closest(OVERLAY_SELECTOR) : null;
  return overlay !== null && !host.contains(overlay) && !overlay.contains(host);
}
