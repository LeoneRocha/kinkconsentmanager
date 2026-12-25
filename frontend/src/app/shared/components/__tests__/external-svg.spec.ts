import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const APP_DIR = join(process.cwd(), 'src/app');

/** Só o invólucro do Font Awesome monta o `<svg>` no HTML: os traços vêm da biblioteca, não do projeto. */
const ALLOWED_TEMPLATES: readonly string[] = ['shared/components/app-icon/app-icon.component.html'];

/** Arquivos do app com a extensão informada, sem testes nem relatórios de cobertura. */
function listFiles(extension: string): readonly string[] {
  return readdirSync(APP_DIR, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
    .map((entry) => relative(APP_DIR, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .filter((path) => !path.startsWith('coverage/') && !path.endsWith('.spec.ts'));
}

describe('external SVG governance', () => {
  // Cenário: todos os templates HTML do app.
  // Objetivo: desenho fica em arquivo `.svg`, nunca dentro do HTML.
  it('should not have svg drawings inside html templates', () => {
    // Arrange
    const templates = listFiles('.html');

    // Act
    const offenders = templates.filter((path) =>
      readFileSync(join(APP_DIR, path), 'utf8').includes('<svg'),
    );

    // Assert
    expect(templates.length).toBeGreaterThan(0);
    expect(offenders).toEqual(ALLOWED_TEMPLATES);
  });

  // Cenário: todo o código TypeScript do app.
  // Objetivo: nenhum SVG montado por código nem embutido em texto.
  it('should not build svg drawings in typescript', () => {
    // Arrange / Act
    const offenders = listFiles('.ts').filter((path) =>
      /createElementNS\(|data:image\/svg|<svg[\s>](?!:)[^`]*viewBox/.test(
        readFileSync(join(APP_DIR, path), 'utf8'),
      ),
    );

    // Assert
    expect(offenders).toEqual([]);
  });
});
