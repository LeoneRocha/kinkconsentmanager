import { isExternalOverlayTarget, isInteractiveInputTarget } from './keyboard-targets';

describe('keyboard targets', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  // Cenário: alvos de tecla dos atalhos.
  // Objetivo: campo de texto e lista bloqueiam o atalho; caixa de marcar e botão não.
  it('should treat typing fields as interactive and checkboxes as not', () => {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';

    const fields = ['input', 'textarea', 'select'].map((tag) => document.createElement(tag));

    expect(fields.every(isInteractiveInputTarget)).toBe(true);
    expect(isInteractiveInputTarget(checkbox)).toBe(false);
    expect(isInteractiveInputTarget(document.createElement('button'))).toBe(false);
  });

  // Cenário: foco em um menu de fora, em um diálogo que contém o componente e no corpo com menu aberto.
  // Objetivo: só o que é externo ao componente desliga os atalhos.
  it('should detect only overlays outside the host', () => {
    document.body.innerHTML =
      '<div role="dialog"><section id="host"><button id="inside"></button></section></div>' +
      '<div role="menu"><button id="outside"></button></div>';
    const host = document.querySelector('#host')!;

    const outside = isExternalOverlayTarget(document.querySelector('#outside'), host);
    const inside = isExternalOverlayTarget(document.querySelector('#inside'), host);
    const idleBody = isExternalOverlayTarget(document.body, host);
    document.body.insertAdjacentHTML(
      'beforeend',
      '<button aria-haspopup="true" aria-expanded="true"></button>',
    );
    const bodyWithMenu = isExternalOverlayTarget(document.body, host);

    expect([outside, inside, idleBody, bodyWithMenu]).toEqual([true, false, false, true]);
  });
});
