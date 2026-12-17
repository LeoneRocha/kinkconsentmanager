import fs from 'fs';
import os from 'os';
import path from 'path';

interface UpdateOptions {
  jsonPath: string;
  htmlPath: string;
  env: Record<string, string | undefined>;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const updater = require('../../../../scripts/boot-loader-mode-updater.js') as {
  updateBootLoaderMode: (options: UpdateOptions) => boolean;
};

const HTML_TEMPLATE = (loader: string): string =>
  `<!doctype html>\n<html lang="pt-BR" data-kcm-loader="${loader}">\n  <head><title>x</title></head>\n  <body><app-root></app-root></body>\n</html>\n`;

describe('boot-loader-mode-updater', () => {
  let tempDir: string;
  let options: UpdateOptions;

  const writeConfig = (mode: unknown): void => {
    fs.writeFileSync(options.jsonPath, JSON.stringify({ loading: { mode } }), 'utf8');
  };
  const writeHtml = (loader: string): void => {
    fs.writeFileSync(options.htmlPath, HTML_TEMPLATE(loader), 'utf8');
  };
  const readHtml = (): string => fs.readFileSync(options.htmlPath, 'utf8');
  const run = (env: Record<string, string | undefined> = {}): boolean =>
    updater.updateBootLoaderMode({ ...options, env });

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kcm-boot-loader-'));
    options = {
      jsonPath: path.join(tempDir, 'ui-behavior.json'),
      htmlPath: path.join(tempDir, 'index.html'),
      env: {},
    };
    writeHtml('sober');
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  // Cenário: modo sober no JSON, com o HTML já em sober.
  // Objetivo: não reescrever o arquivo e manter o atributo.
  it('should keep sober and report no change when the html already matches', () => {
    writeConfig('sober');

    expect(run()).toBe(false);
    expect(readHtml()).toBe(HTML_TEMPLATE('sober'));
  });

  // Cenário: modo festive no JSON.
  // Objetivo: gravar data-kcm-loader festive, sem tocar no resto do arquivo.
  it('should write the festive loader', () => {
    writeConfig('festive');

    expect(run()).toBe(true);
    expect(readHtml()).toBe(HTML_TEMPLATE('festive'));
  });

  // Cenário: KCM_LOADING_MODE definido com o JSON em sober.
  // Objetivo: o override por env vencer o JSON.
  it('should let KCM_LOADING_MODE override the json mode', () => {
    writeConfig('sober');

    expect(run({ KCM_LOADING_MODE: ' FESTIVE ' })).toBe(true);
    expect(readHtml()).toBe(HTML_TEMPLATE('festive'));
  });

  // Cenário: KCM_LOADING_MODE vazio.
  // Objetivo: ser ignorado e valer o JSON.
  it('should ignore an empty KCM_LOADING_MODE', () => {
    writeConfig('festive');

    run({ KCM_LOADING_MODE: '   ' });

    expect(readHtml()).toBe(HTML_TEMPLATE('festive'));
  });

  // Cenário: valor inválido (inclusive o antigo auto) na env ou no JSON.
  // Objetivo: falhar alto e não alterar o HTML.
  it.each(['party', 'auto'])(
    'should fail loudly on invalid mode "%s" and leave the html untouched',
    (value) => {
      writeConfig('sober');
      expect(() => run({ KCM_LOADING_MODE: value })).toThrow('KCM_LOADING_MODE invalid');

      writeConfig(value);
      expect(() => run()).toThrow('loading.mode invalid');
      expect(readHtml()).toBe(HTML_TEMPLATE('sober'));
    },
  );

  // Cenário: index.html sem data-kcm-loader.
  // Objetivo: falhar alto em vez de gravar algo inesperado.
  it('should fail when the html lacks the loader attribute', () => {
    writeConfig('festive');

    fs.writeFileSync(options.htmlPath, '<html lang="pt-BR"><body></body></html>', 'utf8');

    expect(() => run()).toThrow('data-kcm-loader attribute not found');
  });
});
