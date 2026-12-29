import { ChecklistOptOutType, ChecklistScaleLevelType } from '../models/enums';
import { parseAndValidateDraftContent, processDraftImportPayload } from './draft-import.processor';

describe('draft-import.processor', () => {
  // Cenário: Processamento e validação de rascunho JSON válido com reporte de progresso por etapa.
  // Objetivo: Garantir que todas as etapas de leitura/parse/validação sejam emitidas e o rascunho seja normalizado.
  it('should emit progress stages and validate a valid JSON draft', async () => {
    const stages: { stage: string; progress: number }[] = [];
    const rawContent = JSON.stringify({
      schemaVersion: '1.2.0',
      exportedAt: '2026-11-24T21:00:00.000Z',
      language: 'en-US',
      answers: {
        item_safeword: { selectedOption: 'opt_traffic' },
        item_rope: { primaryScale: 'enjoy' },
      },
    });

    const summary = await processDraftImportPayload(
      {
        requestId: 'req-1',
        expectedSchemaVersion: '1.0.0',
        rawContent,
      },
      (stage, progress) => stages.push({ stage, progress }),
    );

    expect(stages).toEqual([
      { stage: 'reading', progress: 20 },
      { stage: 'parsing', progress: 55 },
      { stage: 'validating', progress: 85 },
      { stage: 'complete', progress: 100 },
    ]);
    expect(summary.answeredCount).toBe(2);
    expect(summary.validation.valid).toBe(true);
    expect(summary.validation.draft?.language).toBe('en-US');
  });

  // Cenário: Rejeição de sintaxe inválida e versão incompatível no processador compartilhado.
  // Objetivo: Garantir mensagens descritivas sem lançar exceções não tratadas.
  it('should reject invalid JSON syntax and incompatible schema versions safely', () => {
    const syntaxResult = parseAndValidateDraftContent('{broken', '1.0.0');
    expect(syntaxResult.valid).toBe(false);
    expect(syntaxResult.errors).toEqual(['Invalid JSON syntax.']);

    const incompatible = parseAndValidateDraftContent(
      JSON.stringify({
        schemaVersion: '4.0',
        exportedAt: '2026-11-24T21:00:00.000Z',
        answers: {},
      }),
      '2.0',
    );
    expect(incompatible.valid).toBe(false);
    expect(incompatible.errors.some((e) => e.toLowerCase().includes('incompatible'))).toBe(true);
  });

  // Cenário: Importação de JSON com BOM UTF-8, objetos de resposta vazios, campos malformados e respostas completas (not_applicable, __other__, texto).
  // Objetivo: Garantir tolerância a BOM, remoção de entradas vazias e rejeição de tipos inválidos em respostas sem vazar propriedades de protótipo.
  it('should accept UTF-8 BOM, strip empty answer entries, and reject invalid answer field types', () => {
    const bomJson =
      '\uFEFF' +
      JSON.stringify({
        schemaVersion: '1.0.0',
        exportedAt: '2026-11-25T13:10:00.000Z',
        language: 'pt-BR',
        answers: {
          empty_entry: {},
          item_bondage: { primaryScale: 'not_applicable', secondaryScale: 'enjoy' },
          item_safeword: { selectedOption: '__other__', otherText: 'Tap twice' },
        },
      });

    const validResult = parseAndValidateDraftContent(bomJson, '1.0.0');
    expect(validResult.valid).toBe(true);
    expect(validResult.draft?.answers['empty_entry']).toBeUndefined();
    expect(validResult.draft?.answers['item_bondage']).toEqual({
      primaryScale: ChecklistScaleLevelType.NotApplicable,
      secondaryScale: ChecklistScaleLevelType.Enjoy,
    });
    expect(validResult.draft?.answers['item_safeword']).toEqual({
      selectedOption: '__other__',
      otherText: 'Tap twice',
    });

    const invalidFieldTypes = parseAndValidateDraftContent(
      JSON.stringify({
        schemaVersion: '1.0.0',
        exportedAt: '2026-11-25T13:10:00.000Z',
        answers: {
          item_a: { primaryScale: 123 },
          item_b: { selectedOptions: 'not-an-array' },
        },
      }),
      '1.0.0',
    );
    expect(invalidFieldTypes.valid).toBe(false);
    expect(invalidFieldTypes.errors).toEqual([
      'Invalid "primaryScale" value for item "item_a".',
      'Invalid "selectedOptions" array for item "item_b".',
    ]);
  });

  describe('optOut', () => {
    const draftWith = (optOut: unknown): string =>
      JSON.stringify({
        formatVersion: 3,
        schemaVersion: '3.1',
        exportedAt: '2026-12-24T10:00:00.000Z',
        language: 'pt-BR',
        answers: { item_safeword: { optOut } },
      });

    // Cenário: rascunho só com a recusa, inclusive o 0.
    // Objetivo: o campo está na lista aceita e a entrada conta como resposta.
    it.each([
      [0, ChecklistOptOutType.NotApplicable],
      [1, ChecklistOptOutType.PreferNotToAnswer],
    ])('should keep the opt-out %s', (raw, expected) => {
      // Arrange
      const content = draftWith(raw);

      // Act
      const result = parseAndValidateDraftContent(content, '3.1');

      // Assert
      expect(result.draft?.answers['item_safeword']).toEqual({ optOut: expected });
    });

    // Cenário: valor fora do mapa.
    // Objetivo: o arquivo é recusado.
    it('should reject an unknown opt-out', () => {
      // Arrange
      const content = draftWith(9);

      // Act
      const result = parseAndValidateDraftContent(content, '3.1');

      // Assert
      expect(result.errors).toEqual(['Invalid "optOut" value for item "item_safeword".']);
    });
  });

  describe('selectedOptionUids sanitization', () => {
    const parseWithUids = (selectedOptionUids: unknown) =>
      parseAndValidateDraftContent(
        JSON.stringify({
          schemaVersion: '2.0',
          exportedAt: '2026-11-25T13:10:00.000Z',
          answers: { item_a: { primaryScale: 'enjoy', selectedOptionUids } },
        }),
        '2.0',
      );

    afterEach(() => {
      jest.restoreAllMocks();
    });

    // Cenário: selectedOptionUids informado como string em vez de array.
    // Objetivo: rejeitar o campo com erro descritivo.
    it('should reject selectedOptionUids that is not an array', () => {
      const result = parseWithUids('option_x');

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['Invalid "selectedOptionUids" array for item "item_a".']);
    });

    // Cenário: array com elemento que não é string nem null.
    // Objetivo: rejeitar o array inteiro com erro descritivo.
    it('should reject entries that are neither string nor null', () => {
      const result = parseWithUids(['option_x', 42]);

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['Invalid "selectedOptionUids" array for item "item_a".']);
    });

    // Cenário: UID com mais de 200 caracteres.
    // Objetivo: rejeitar o array por exceder o tamanho máximo da chave.
    it('should reject entries longer than 200 characters', () => {
      const result = parseWithUids(['x'.repeat(201)]);

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['Invalid "selectedOptionUids" array for item "item_a".']);
    });

    // Cenário: array só com null, sem nenhum UID útil.
    // Objetivo: descartar o campo sem erro, mantendo o restante da resposta.
    it('should drop an array made only of null entries', () => {
      const result = parseWithUids([null, null]);

      expect(result.valid).toBe(true);
      expect(result.draft?.answers['item_a']).toEqual({
        primaryScale: ChecklistScaleLevelType.Enjoy,
      });
    });
  });

  describe('versionType', () => {
    /** Monta um rascunho com ou sem o campo `versionType`. */
    const buildDraftWithVersion = (hasVersion: boolean, versionType?: unknown): string =>
      JSON.stringify({
        formatVersion: 3,
        schemaVersion: '3.0',
        ...(hasVersion ? { versionType } : {}),
        exportedAt: '2026-12-20T10:00:00.000Z',
        language: 'pt-BR',
        answers: {},
      });

    // Cenário: versionType 2 (UserCustom), 3 (TemplateCustom) e 99 (desconhecido), sem catálogo estático.
    // Objetivo: recusar o arquivo como incompatível.
    it.each([2, 3, 99])('should reject versionType %p without a catalog', (value) => {
      const result = parseAndValidateDraftContent(buildDraftWithVersion(true, value), '3.0');

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        `Incompatible versionType "${value}" for expected version "3.0".`,
      ]);
    });

    // Cenário: versionType 0 (Mínima), 1 (Completa, agora preenchível) e campo ausente (arquivo antigo).
    // Objetivo: aceitar todos; o 0 é valor válido e a ausência equivale a Mínima.
    it.each([
      ['0', true, 0],
      ['1 (Complete)', true, 1],
      ['4 (Simplified)', true, 4],
      ['absent', false, undefined],
    ])('should accept versionType %s', (_label, hasVersion, value) => {
      const result = parseAndValidateDraftContent(buildDraftWithVersion(hasVersion, value), '3.0');

      expect(result.valid).toBe(true);
      expect(result.errors).toEqual([]);
    });
  });

  describe('formats 1, 2 and 3 and scale normalization', () => {
    /** Monta um rascunho com o formato e as respostas informados. */
    const buildDraft = (
      formatVersion: number | undefined,
      answers: Record<string, unknown>,
    ): string =>
      JSON.stringify({
        ...(formatVersion === undefined ? {} : { formatVersion }),
        schemaVersion: formatVersion === 3 ? '3.0' : '2.0',
        exportedAt: '2026-12-14T10:00:00.000Z',
        language: 'pt-BR',
        answers,
      });

    // Cenário: rascunhos nos formatos 1 (sem formatVersion), 2 (strings) e 3 (números) com as mesmas respostas.
    // Objetivo: todos viram o mesmo enum, preservando formatVersion como veio.
    it.each([
      [undefined, 'hard_limit', 'favorite'],
      [2, 'hard_limit', 'favorite'],
      [3, 1, 5],
    ])('should normalize scales from format %s', (formatVersion, primary, secondary) => {
      const result = parseAndValidateDraftContent(
        buildDraft(formatVersion, { item_a: { primaryScale: primary, secondaryScale: secondary } }),
        '3.0',
      );

      expect(result.valid).toBe(true);
      expect(result.draft?.formatVersion).toBe(formatVersion);
      expect(result.draft?.answers['item_a']).toEqual({
        primaryScale: ChecklistScaleLevelType.HardLimit,
        secondaryScale: ChecklistScaleLevelType.Favorite,
      });
    });

    // Cenário: formato 3 com NotApplicable (0) em primaryScale e null em secondaryScale.
    // Objetivo: o 0 é resposta válida e não é descartado; null equivale a ausência.
    it('should keep NotApplicable (0) and ignore null scales in format 3', () => {
      const result = parseAndValidateDraftContent(
        buildDraft(3, { item_a: { primaryScale: 0, secondaryScale: null } }),
        '3.0',
      );

      expect(result.valid).toBe(true);
      expect(result.draft?.answers['item_a']).toEqual({
        primaryScale: ChecklistScaleLevelType.NotApplicable,
      });
    });

    // Cenário: números fora do mapa (6, -1, 1.5) e string desconhecida em primaryScale.
    // Objetivo: rejeitar com a mensagem de erro já existente para o campo e o item.
    it.each([6, -1, 1.5, 'unknown_scale', true])(
      'should reject the out-of-map scale value %p with the existing error message',
      (value) => {
        const result = parseAndValidateDraftContent(
          buildDraft(3, { item_a: { primaryScale: value } }),
          '3.0',
        );

        expect(result.valid).toBe(false);
        expect(result.errors).toEqual(['Invalid "primaryScale" value for item "item_a".']);
      },
    );

    // Cenário: formatVersion 4 (futuro).
    // Objetivo: continuar rejeitando formatos não suportados.
    it('should reject an unsupported formatVersion', () => {
      const result = parseAndValidateDraftContent(buildDraft(4, {}), '3.0');

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual(['Incompatible formatVersion "4".']);
    });
  });

  // Cenário: backup com origem e revisão, inclusive um pré-preenchimento, e um valor desconhecido.
  // Objetivo: a importação mantém os dois campos, sem os quais o pré-preenchimento viraria resposta da pessoa.
  it('should keep origin and review status from the backup', () => {
    // Arrange
    const json = JSON.stringify({
      formatVersion: 3,
      schemaVersion: '3.0',
      exportedAt: '2026-12-25T00:00:00.000Z',
      language: 'pt-BR',
      answers: {
        item_a: { primaryScale: 1, origin: 0, reviewStatus: 0 },
        item_b: { primaryScale: 1, origin: 'unknown', reviewStatus: null },
      },
    });

    // Act
    const answers = parseAndValidateDraftContent(json, '3.0').draft?.answers;

    // Assert
    expect(answers?.['item_a']).toEqual({ primaryScale: 1, origin: 0, reviewStatus: 0 });
    expect(answers?.['item_b']).toEqual({ primaryScale: 1 });
  });

  // Cenário: entradas do backup que só trazem origem e/ou revisão.
  // Objetivo: não contam como resposta.
  it('should drop entries that only carry origin or review status', () => {
    // Arrange
    const json = JSON.stringify({
      formatVersion: 3,
      schemaVersion: '3.0',
      exportedAt: '2026-12-25T00:00:00.000Z',
      language: 'pt-BR',
      answers: {
        item_a: { origin: 0 },
        item_b: { reviewStatus: 0 },
        item_c: { questionUid: 'uid-c', origin: 0, reviewStatus: 0 },
        item_d: { primaryScale: 1, origin: 0 },
      },
    });

    // Act
    const answers = parseAndValidateDraftContent(json, '3.0').draft?.answers;

    // Assert
    expect(Object.keys(answers ?? {})).toEqual(['item_d']);
  });

  describe('answer entry fields', () => {
    const parseEntry = (entry: Record<string, unknown>) =>
      parseAndValidateDraftContent(
        JSON.stringify({
          formatVersion: 3,
          schemaVersion: '3.0',
          exportedAt: '2026-12-25T00:00:00.000Z',
          answers: { item_a: entry },
        }),
        '3.0',
      );

    // Cenário: todos os campos inválidos na mesma entrada.
    // Objetivo: uma mensagem por campo, na ordem da validação.
    it('should report every invalid field in validation order', () => {
      // Arrange
      const entry = {
        selectedOptionUids: 1,
        selectedOptions: ['a', 2],
        optOut: 9,
        secondaryScale: 'x',
        primaryScale: 'x',
        customText: 1,
        otherText: 1,
        selectedOptionUid: 1,
        selectedOption: null,
        legacyId: 1,
        questionUid: 1,
      };

      // Act
      const { errors } = parseEntry(entry);

      // Assert
      const invalid = (field: string): string => `Invalid "${field}" value for item "item_a".`;
      expect(errors).toEqual([
        invalid('questionUid'),
        invalid('legacyId'),
        invalid('selectedOption'),
        invalid('selectedOptionUid'),
        invalid('otherText'),
        invalid('customText'),
        invalid('primaryScale'),
        invalid('secondaryScale'),
        invalid('optOut'),
        'Invalid "selectedOptions" array for item "item_a".',
        'Invalid "selectedOptionUids" array for item "item_a".',
      ]);
    });

    // Cenário: strings vazias e listas só com vazios ao lado de uma resposta válida.
    // Objetivo: ignorar sem erro e sem gravar o campo.
    it('should ignore empty strings and lists made only of empty entries', () => {
      // Act
      const result = parseEntry({
        primaryScale: 1,
        questionUid: '',
        otherText: '',
        selectedOptions: [''],
        selectedOptionUids: [''],
      });

      // Assert
      expect(result.errors).toEqual([]);
      expect(result.draft?.answers['item_a']).toEqual({ primaryScale: 1 });
    });

    // Cenário: textos preenchidos e listas com vazios misturados.
    // Objetivo: manter os textos, filtrar opções vazias e trocar UIDs vazios por null.
    it('should keep filled strings and clean the option lists', () => {
      // Arrange
      const strings = {
        questionUid: 'uid-a',
        legacyId: 'item_a',
        selectedOption: 'opt',
        selectedOptionUid: 'uid-opt',
        otherText: 'other',
        customText: 'custom',
      };

      // Act
      const result = parseEntry({
        ...strings,
        selectedOptions: ['', 'b', 'a'],
        selectedOptionUids: ['', 'uid-b'],
      });

      // Assert
      expect(result.draft?.answers['item_a']).toEqual({
        ...strings,
        selectedOptions: ['b', 'a'],
        selectedOptionUids: [null, 'uid-b'],
      });
    });
  });
});
