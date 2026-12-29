import fs from 'fs';
import os from 'os';
import path from 'path';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const updater = require('../../../../scripts/ui-behavior-config-updater.js') as {
  updateUiBehaviorConfig: (jsonPath: string, env: Record<string, string | undefined>) => boolean;
  assertOfferedChecklistVersions: (config: unknown) => void;
  validateUiBehaviorConfig: (jsonPath?: string) => void;
};

interface WorkerLoadingConfig {
  workerLoading: { totalDelayMs: number; startDelayMs: number; completionDelayMs: number };
}

const BASE_CONFIG: WorkerLoadingConfig = {
  workerLoading: { totalDelayMs: 3000, startDelayMs: 100, completionDelayMs: 200 },
};

describe('ui-behavior-config-updater checklist versions', () => {
  // Cenário: o ui-behavior.json real é validado no build.
  // Objetivo: passar sem erro.
  it('should accept the shipped ui-behavior.json', () => {
    expect(() => updater.validateUiBehaviorConfig()).not.toThrow();
  });

  // Cenário: offered só com Mínima (0), Completa, Simplificada (4) ou combinações delas.
  // Objetivo: aceitar (0 é valor válido; 4 é oferecível mesmo fora do JSON publicado).
  it.each([[[0]], [[1]], [[4]], [[0, 1]], [[0, 4, 1]]])('should accept offered %j', (offered) => {
    expect(() =>
      updater.assertOfferedChecklistVersions({ checklistVersions: { offered } }),
    ).not.toThrow();
  });

  // Cenário: UserCustom, TemplateCustom, valor fora do enum, texto, repetido, vazio ou ausente.
  // Objetivo: falhar o build.
  it.each([[[2]], [[0, 3]], [[9]], [['0']], [[0, 0]], [[4, 4]], [[]], [undefined]])(
    'should reject offered %j',
    (offered) => {
      expect(() =>
        updater.assertOfferedChecklistVersions({ checklistVersions: { offered } }),
      ).toThrow('checklistVersions.offered');
    },
  );
});

describe('ui-behavior-config-updater', () => {
  let tempDir: string;
  let jsonPath: string;

  const writeConfig = (config: object = BASE_CONFIG): void => {
    fs.writeFileSync(jsonPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
  };
  const readConfig = (): WorkerLoadingConfig =>
    JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as WorkerLoadingConfig;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kcm-ui-behavior-'));
    jsonPath = path.join(tempDir, 'ui-behavior.json');
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  // Cenário: cada variável WORKER_LOADING_* válida, aplicada a um arquivo temporário.
  // Objetivo: gravar somente o campo correspondente e informar que houve alteração.
  it.each([
    ['WORKER_LOADING_DELAY_MS', 'totalDelayMs'],
    ['WORKER_LOADING_START_DELAY_MS', 'startDelayMs'],
    ['WORKER_LOADING_COMPLETION_DELAY_MS', 'completionDelayMs'],
  ] as const)('should apply a valid %s override to %s', (envName, field) => {
    writeConfig();

    const changed = updater.updateUiBehaviorConfig(jsonPath, { [envName]: '1234' });

    expect(changed).toBe(true);
    expect(readConfig().workerLoading).toEqual({ ...BASE_CONFIG.workerLoading, [field]: 1234 });
  });

  // Cenário: apenas o alias APP_WORKER_LOADING_DELAY_MS definido.
  // Objetivo: o alias sobrescreve totalDelayMs.
  it('should accept the APP_WORKER_LOADING_DELAY_MS alias', () => {
    writeConfig();

    const changed = updater.updateUiBehaviorConfig(jsonPath, {
      APP_WORKER_LOADING_DELAY_MS: '777',
    });

    expect(changed).toBe(true);
    expect(readConfig().workerLoading.totalDelayMs).toBe(777);
  });

  // Cenário: variável principal e alias definidos ao mesmo tempo.
  // Objetivo: a primeira variável válida (WORKER_LOADING_DELAY_MS) vence.
  it('should prefer WORKER_LOADING_DELAY_MS over the alias', () => {
    writeConfig();

    updater.updateUiBehaviorConfig(jsonPath, {
      WORKER_LOADING_DELAY_MS: '500',
      APP_WORKER_LOADING_DELAY_MS: '900',
    });

    expect(readConfig().workerLoading.totalDelayMs).toBe(500);
  });

  // Cenário: valores inválidos (negativo, texto, decimal e vazio).
  // Objetivo: ignorar o valor, não alterar o arquivo e retornar false.
  it.each(['-1', 'abc', '1.5', ''])('should ignore the invalid value "%s"', (value) => {
    writeConfig();
    const before = fs.readFileSync(jsonPath, 'utf8');

    const changed = updater.updateUiBehaviorConfig(jsonPath, { WORKER_LOADING_DELAY_MS: value });

    expect(changed).toBe(false);
    expect(fs.readFileSync(jsonPath, 'utf8')).toBe(before);
  });

  // Cenário: nenhuma variável de ambiente relevante.
  // Objetivo: não tocar no arquivo (nem exigir que ele exista).
  it('should change nothing and not require the file when no env is set', () => {
    const changed = updater.updateUiBehaviorConfig(path.join(tempDir, 'missing.json'), {});

    expect(changed).toBe(false);
    expect(fs.existsSync(path.join(tempDir, 'missing.json'))).toBe(false);
  });

  // Cenário: override válido, mas o arquivo não existe.
  // Objetivo: falhar alto com erro explícito.
  it('should throw when the file does not exist', () => {
    expect(() =>
      updater.updateUiBehaviorConfig(path.join(tempDir, 'missing.json'), {
        WORKER_LOADING_DELAY_MS: '10',
      }),
    ).toThrow('not found');
  });

  // Cenário: override válido, mas o bloco workerLoading não existe no JSON.
  // Objetivo: falhar alto citando bloco e campo.
  it('should throw when the target block does not exist', () => {
    writeConfig({ loading: { navigationDelayMs: 150 } });

    expect(() =>
      updater.updateUiBehaviorConfig(jsonPath, { WORKER_LOADING_DELAY_MS: '10' }),
    ).toThrow('workerLoading.totalDelayMs');
  });

  // Cenário: arquivo reescrito após um override.
  // Objetivo: manter indentação de 2 espaços e uma quebra de linha final.
  it('should write the output with 2-space indentation and a trailing newline', () => {
    writeConfig();

    updater.updateUiBehaviorConfig(jsonPath, { WORKER_LOADING_DELAY_MS: '42' });

    const raw = fs.readFileSync(jsonPath, 'utf8');
    expect(raw).toBe(
      `${JSON.stringify({ workerLoading: { ...BASE_CONFIG.workerLoading, totalDelayMs: 42 } }, null, 2)}\n`,
    );
    expect(raw).toContain('\n  "workerLoading": {\n    "totalDelayMs": 42');
    expect(raw.endsWith('}\n')).toBe(true);
    expect(raw.endsWith('\n\n')).toBe(false);
  });

  // Cenário: arquivo com "$schema" como primeira chave e um override aplicado.
  // Objetivo: reescrever o JSON preservando o "$schema" na primeira posição.
  it('should preserve the $schema key when rewriting the json', () => {
    writeConfig({ $schema: './ui-behavior.schema.json', ...BASE_CONFIG });

    updater.updateUiBehaviorConfig(jsonPath, { WORKER_LOADING_DELAY_MS: '500' });

    const rewritten = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as Record<string, unknown>;
    expect(Object.keys(rewritten)[0]).toBe('$schema');
    expect(rewritten['$schema']).toBe('./ui-behavior.schema.json');
  });

  describe('apiWarmup overrides', () => {
    const WARMUP_CONFIG = { apiWarmup: { enabled: true, intervalMs: 1200000 } };
    const readWarmup = (): { enabled: boolean; intervalMs: number } =>
      (JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as typeof WARMUP_CONFIG).apiWarmup;

    // Cenário: KCM_API_WARMUP_ENABLED com valores aceitos.
    // Objetivo: gravar o booleano correspondente em apiWarmup.enabled.
    it.each([
      ['false', false],
      ['0', false],
      ['TRUE', true],
      ['1', true],
    ])('should write enabled=%s as %p', (raw, expected) => {
      writeConfig({ apiWarmup: { ...WARMUP_CONFIG.apiWarmup, enabled: !expected } });

      const changed = updater.updateUiBehaviorConfig(jsonPath, { KCM_API_WARMUP_ENABLED: raw });

      expect(changed).toBe(true);
      expect(readWarmup().enabled).toBe(expected);
    });

    // Cenário: KCM_API_WARMUP_INTERVAL_MS válido.
    // Objetivo: gravar o intervalo sem tocar em enabled.
    it('should write a positive KCM_API_WARMUP_INTERVAL_MS', () => {
      writeConfig(WARMUP_CONFIG);

      updater.updateUiBehaviorConfig(jsonPath, { KCM_API_WARMUP_INTERVAL_MS: '900000' });

      expect(readWarmup()).toEqual({ enabled: true, intervalMs: 900000 });
    });

    // Cenário: valores inválidos (flag desconhecida, intervalo zero, negativo ou texto).
    // Objetivo: ignorar e manter o arquivo intacto.
    it.each([
      ['KCM_API_WARMUP_ENABLED', 'yes'],
      ['KCM_API_WARMUP_ENABLED', ''],
      ['KCM_API_WARMUP_INTERVAL_MS', '0'],
      ['KCM_API_WARMUP_INTERVAL_MS', '-5'],
      ['KCM_API_WARMUP_INTERVAL_MS', '20min'],
    ])('should ignore %s="%s"', (envName, raw) => {
      writeConfig(WARMUP_CONFIG);
      const before = fs.readFileSync(jsonPath, 'utf8');

      const changed = updater.updateUiBehaviorConfig(jsonPath, { [envName]: raw });

      expect(changed).toBe(false);
      expect(fs.readFileSync(jsonPath, 'utf8')).toBe(before);
    });

    // Cenário: override de apiWarmup, mas o bloco não existe no JSON.
    // Objetivo: falhar alto citando bloco e campo.
    it('should throw when the apiWarmup block does not exist', () => {
      writeConfig(BASE_CONFIG);

      expect(() =>
        updater.updateUiBehaviorConfig(jsonPath, { KCM_API_WARMUP_ENABLED: 'false' }),
      ).toThrow('apiWarmup.enabled');
    });
  });

  describe('contactForm.images overrides', () => {
    const CONTACT_CONFIG = {
      contactForm: {
        images: {
          enabled: true,
          maxCount: 3,
          maxTotalBytes: 900000,
          maxDimensionPx: 1600,
        },
      },
    };
    const readContactImages = (): typeof CONTACT_CONFIG.contactForm.images =>
      (JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as typeof CONTACT_CONFIG).contactForm.images;

    // Cenário: KCM_CONTACT_IMAGES_ENABLED com valores booleanos aceitos.
    // Objetivo: sobrescrever o caminho aninhado contactForm.images.enabled preservando os limites.
    it.each([
      ['false', false],
      ['0', false],
      ['TRUE', true],
      ['1', true],
    ])('should write contactForm.images.enabled=%s as %p', (raw, expected) => {
      writeConfig({
        contactForm: { images: { ...CONTACT_CONFIG.contactForm.images, enabled: !expected } },
      });

      const changed = updater.updateUiBehaviorConfig(jsonPath, {
        KCM_CONTACT_IMAGES_ENABLED: raw,
      });

      expect(changed).toBe(true);
      expect(readContactImages()).toEqual({
        ...CONTACT_CONFIG.contactForm.images,
        enabled: expected,
      });
    });

    // Cenário: KCM_CONTACT_IMAGES_ENABLED com valor inválido.
    // Objetivo: ignorar e manter o arquivo intacto.
    it.each(['maybe', ''])('should ignore invalid KCM_CONTACT_IMAGES_ENABLED="%s"', (raw) => {
      writeConfig(CONTACT_CONFIG);
      const before = fs.readFileSync(jsonPath, 'utf8');

      const changed = updater.updateUiBehaviorConfig(jsonPath, {
        KCM_CONTACT_IMAGES_ENABLED: raw,
      });

      expect(changed).toBe(false);
      expect(fs.readFileSync(jsonPath, 'utf8')).toBe(before);
    });

    // Cenário: override válido, mas o bloco aninhado contactForm.images não existe no JSON.
    // Objetivo: falhar alto citando o caminho completo.
    it('should throw when the contactForm.images block does not exist', () => {
      writeConfig(BASE_CONFIG);

      expect(() =>
        updater.updateUiBehaviorConfig(jsonPath, { KCM_CONTACT_IMAGES_ENABLED: 'false' }),
      ).toThrow('contactForm.images.enabled');
    });
  });
});
