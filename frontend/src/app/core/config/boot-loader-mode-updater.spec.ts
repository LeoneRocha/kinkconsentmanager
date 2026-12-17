import fs from 'fs';
import os from 'os';
import path from 'path';

interface UpdateOptions {
  jsonPath: string;
  seasonsPath: string;
  htmlPath: string;
  env: Record<string, string | undefined>;
  now: Date;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const updater = require('../../../../scripts/boot-loader-mode-updater.js') as {
  updateBootLoaderMode: (options: UpdateOptions) => boolean;
  resolveActiveSeasonId: (date: Date, seasons: unknown[]) => string | null;
};

const SEASONS = {
  seasons: [
    { id: 'christmas', ranges: [{ from: '12-20', to: '12-26' }] },
    { id: 'new-year', ranges: [{ from: '12-30', to: '01-02' }] },
  ],
};
const HTML_TEMPLATE = (mode: string): string =>
  `<!doctype html>\n<html lang="pt-BR" data-kcm-loader="${mode}">\n  <head><title>x</title></head>\n  <body><app-root></app-root></body>\n</html>\n`;
const REGULAR_DAY = new Date(2026, 2, 10);
const CHRISTMAS = new Date(2026, 11, 24);

describe('boot-loader-mode-updater', () => {
  let tempDir: string;
  let options: UpdateOptions;

  const writeConfig = (mode: unknown): void => {
    fs.writeFileSync(options.jsonPath, JSON.stringify({ loading: { mode } }), 'utf8');
  };
  const readHtml = (): string => fs.readFileSync(options.htmlPath, 'utf8');
  const run = (env: Record<string, string | undefined> = {}, now: Date = REGULAR_DAY): boolean =>
    updater.updateBootLoaderMode({ ...options, env, now });

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kcm-boot-loader-'));
    options = {
      jsonPath: path.join(tempDir, 'ui-behavior.json'),
      seasonsPath: path.join(tempDir, 'loading-seasons.json'),
      htmlPath: path.join(tempDir, 'index.html'),
      env: {},
      now: REGULAR_DAY,
    };
    fs.writeFileSync(options.seasonsPath, JSON.stringify(SEASONS), 'utf8');
    fs.writeFileSync(options.htmlPath, HTML_TEMPLATE('sober'), 'utf8');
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
  // Objetivo: gravar festive trocando só o valor do atributo.
  it('should write festive and change only the attribute value', () => {
    writeConfig('festive');

    expect(run()).toBe(true);
    expect(readHtml()).toBe(HTML_TEMPLATE('festive'));
  });

  // Cenário: modo auto dentro de uma temporada (Natal).
  // Objetivo: gravar festive pela data do build.
  it('should resolve auto to festive inside a season', () => {
    writeConfig('auto');

    expect(run({}, CHRISTMAS)).toBe(true);
    expect(readHtml()).toBe(HTML_TEMPLATE('festive'));
  });

  // Cenário: modo auto fora de temporada, com o HTML em festive.
  // Objetivo: voltar para sober.
  it('should resolve auto to sober outside any season', () => {
    writeConfig('auto');
    fs.writeFileSync(options.htmlPath, HTML_TEMPLATE('festive'), 'utf8');

    expect(run({}, REGULAR_DAY)).toBe(true);
    expect(readHtml()).toBe(HTML_TEMPLATE('sober'));
  });

  // Cenário: virada de ano em auto (12-31 e 01-01 dentro; 01-03 fora).
  // Objetivo: a temporada que cruza o ano valer nos dois lados da virada.
  it.each([
    [new Date(2026, 11, 31), 'festive'],
    [new Date(2027, 0, 1), 'festive'],
    [new Date(2027, 0, 3), 'sober'],
  ])('should resolve auto on %s to %s', (date, expected) => {
    writeConfig('auto');

    run({}, date);

    expect(readHtml()).toBe(HTML_TEMPLATE(expected));
  });

  // Cenário: KCM_LOADING_MODE definido com o JSON em sober.
  // Objetivo: o override por env vencer o JSON.
  it('should let KCM_LOADING_MODE override the json mode', () => {
    writeConfig('sober');

    expect(run({ KCM_LOADING_MODE: 'festive' })).toBe(true);
    expect(readHtml()).toBe(HTML_TEMPLATE('festive'));
  });

  // Cenário: KCM_LOADING_MODE vazio.
  // Objetivo: ser ignorado e valer o JSON.
  it('should ignore an empty KCM_LOADING_MODE', () => {
    writeConfig('festive');

    run({ KCM_LOADING_MODE: '   ' });

    expect(readHtml()).toBe(HTML_TEMPLATE('festive'));
  });

  // Cenário: valor inválido na env ou no JSON.
  // Objetivo: falhar alto e não alterar o HTML.
  it('should fail loudly on an invalid mode and leave the html untouched', () => {
    writeConfig('sober');
    expect(() => run({ KCM_LOADING_MODE: 'party' })).toThrow('KCM_LOADING_MODE invalid');

    writeConfig('party');
    expect(() => run()).toThrow('loading.mode invalid');
    expect(readHtml()).toBe(HTML_TEMPLATE('sober'));
  });

  // Cenário: index.html sem o atributo data-kcm-loader.
  // Objetivo: falhar alto em vez de gravar algo inesperado.
  it('should fail when the html has no data-kcm-loader attribute', () => {
    writeConfig('festive');
    fs.writeFileSync(options.htmlPath, '<html lang="pt-BR"><body></body></html>', 'utf8');

    expect(() => run()).toThrow('data-kcm-loader attribute not found');
  });

  // Cenário: resolução do id da temporada no script.
  // Objetivo: devolver o id dentro da temporada e null fora dela.
  it('should resolve the active season id', () => {
    expect(updater.resolveActiveSeasonId(CHRISTMAS, SEASONS.seasons)).toBe('christmas');
    expect(updater.resolveActiveSeasonId(REGULAR_DAY, SEASONS.seasons)).toBeNull();
  });
});
