import { SHELL_FOOTER_COLUMNS } from './shell-footer.config';
import { SHELL_PRIMARY_NAV } from './shell-nav.config';

describe('Shell navigation order', () => {
  // Cenário: menu do topo.
  // Objetivo: o Glossário vem logo depois do Explore.
  it('should place glossary right after explore in the header', () => {
    // Arrange
    const items = SHELL_PRIMARY_NAV;

    // Act
    const ids = items.map((item) => item.id);

    // Assert
    expect(ids).toEqual(['home', 'dashboard', 'glossary', 'checklist', 'download', 'help']);
  });

  // Cenário: colunas do rodapé.
  // Objetivo: o Glossário fica em Produto, abaixo do Explore, e não em Suporte.
  it('should place glossary under explore in the product column only', () => {
    // Arrange
    const linkIds = (columnId: string) =>
      SHELL_FOOTER_COLUMNS.find((column) => column.id === columnId)?.links.map((link) => link.id);

    // Act
    const product = linkIds('product');
    const support = linkIds('support');

    // Assert
    expect(product).toEqual(['dashboard', 'glossary', 'checklist', 'download']);
    expect(support).toEqual(['about', 'help', 'contact', 'feedback']);
  });
});
