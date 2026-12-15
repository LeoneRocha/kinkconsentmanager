import * as fs from 'node:fs';
import * as path from 'node:path';

const APP_ROOT = path.resolve(__dirname, '../../..');

/** Únicos arquivos de produção autorizados a usar o `TranslateService` (infraestrutura de i18n). */
const TRANSLATE_SERVICE_ALLOWED_FILES: readonly string[] = [
  'app.config.ts',
  'core/services/i18n.service.ts',
];

/** Único arquivo que pode definir/delegar os getters legados de texto de pergunta. */
const LEGACY_GETTERS_ALLOWED_FILES: readonly string[] = ['core/services/i18n.service.ts'];

const TRANSLATE_SERVICE_REGEX = /\bTranslateService\b/;
const LEGACY_GETTER_CALL_REGEX =
  /\bi18n\w*\??\.get(?:GroupTitle|GroupDescription|ItemLabel|ItemTooltip|OptionLabel)\s*\(/i;

function listFiles(dir: string, extensions: readonly string[]): string[] {
  const result: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      result.push(...listFiles(fullPath, extensions));
    } else if (extensions.some((extension) => entry.name.endsWith(extension))) {
      result.push(fullPath);
    }
  }
  return result;
}

function toRelativePath(fullPath: string): string {
  return path.relative(APP_ROOT, fullPath).split(path.sep).join('/');
}

function listProductionSources(extensions: readonly string[]): string[] {
  return listFiles(APP_ROOT, extensions).filter((file) => !file.endsWith('.spec.ts'));
}

function findOffenders(
  files: readonly string[],
  pattern: RegExp,
  allowed: readonly string[],
): string[] {
  return files
    .filter((file) => !allowed.includes(toRelativePath(file)))
    .filter((file) => pattern.test(fs.readFileSync(file, 'utf8')))
    .map(toRelativePath);
}

describe('Question text usage guard', () => {
  // Cenário: código de produção em src/app (exceto .spec.ts).
  // Objetivo: Garantir que o TranslateService fique encapsulado na infraestrutura de i18n.
  it('should not use TranslateService outside the allowed i18n infrastructure files', () => {
    const sources = listProductionSources(['.ts']);

    const offenders = findOffenders(
      sources,
      TRANSLATE_SERVICE_REGEX,
      TRANSLATE_SERVICE_ALLOWED_FILES,
    );

    expect(sources.length).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });

  // Cenário: componentes, páginas, pipes e templates do app.
  // Objetivo: Garantir que textos de grupo, pergunta e opção passem pelo QuestionTextService.
  it('should not call the legacy I18nService question text getters outside I18nService', () => {
    const sources = listProductionSources(['.ts', '.html']);

    const offenders = findOffenders(
      sources,
      LEGACY_GETTER_CALL_REGEX,
      LEGACY_GETTERS_ALLOWED_FILES,
    );

    expect(offenders).toEqual([]);
  });

  // Cenário: arquivo sintético com chamada proibida.
  // Objetivo: Garantir que as expressões do guard realmente detectam as violações.
  it('should detect forbidden patterns in representative snippets', () => {
    expect(LEGACY_GETTER_CALL_REGEX.test('this.i18n.getGroupTitle(group.id)')).toBe(true);
    expect(LEGACY_GETTER_CALL_REGEX.test('this.i18nService.getOptionLabel(id)')).toBe(true);
    expect(LEGACY_GETTER_CALL_REGEX.test('this.questionText.groupTitle(group)')).toBe(false);
    expect(TRANSLATE_SERVICE_REGEX.test('private t = inject(TranslateService);')).toBe(true);
    expect(TRANSLATE_SERVICE_REGEX.test('inject(I18nService)')).toBe(false);
  });
});
