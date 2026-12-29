import fs from 'fs';
import path from 'path';
import uiBehaviorJson from './ui-behavior.json';

interface SchemaNode {
  type?: string;
  enum?: (string | number)[];
  minimum?: number;
  maximum?: number;
  description?: string;
  additionalProperties?: boolean;
  required?: string[];
  properties?: Record<string, SchemaNode>;
  items?: SchemaNode;
  minItems?: number;
  uniqueItems?: boolean;
}

const schema = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'ui-behavior.schema.json'), 'utf8'),
) as SchemaNode;

/** Validador mínimo (type incluindo boolean, enum, minimum/maximum, required, additionalProperties); devolve os erros encontrados. */
function validate(value: unknown, node: SchemaNode, at = '$'): string[] {
  const errors: string[] = [];
  if (node.type === 'object') {
    if (value === null || typeof value !== 'object') {
      return [`${at}: expected object`];
    }
    const record = value as Record<string, unknown>;
    const props = node.properties ?? {};
    for (const key of node.required ?? []) {
      if (!(key in record)) {
        errors.push(`${at}.${key}: required`);
      }
    }
    for (const [key, child] of Object.entries(record)) {
      if (props[key] === undefined) {
        if (node.additionalProperties === false) {
          errors.push(`${at}.${key}: not in schema`);
        }
        continue;
      }
      errors.push(...validate(child, props[key], `${at}.${key}`));
    }
    return errors;
  }
  if (node.type === 'array') {
    if (!Array.isArray(value)) {
      return [`${at}: expected array`];
    }
    if (node.minItems !== undefined && value.length < node.minItems) {
      errors.push(`${at}: too few items`);
    }
    if (node.uniqueItems === true && new Set(value).size !== value.length) {
      errors.push(`${at}: duplicated items`);
    }
    value.forEach((item, index) => {
      errors.push(...validate(item, node.items ?? {}, `${at}[${index}]`));
    });
    return errors;
  }
  if (node.type === 'integer' && !Number.isInteger(value)) {
    errors.push(`${at}: expected integer`);
  }
  if (node.type === 'string' && typeof value !== 'string') {
    errors.push(`${at}: expected string`);
  }
  if (node.type === 'boolean' && typeof value !== 'boolean') {
    errors.push(`${at}: expected boolean`);
  }
  if (node.enum && !node.enum.includes(value as never)) {
    errors.push(`${at}: not in enum`);
  }
  if (typeof value === 'number') {
    if (node.minimum !== undefined && value < node.minimum) {
      errors.push(`${at}: below minimum`);
    }
    if (node.maximum !== undefined && value > node.maximum) {
      errors.push(`${at}: above maximum`);
    }
  }
  return errors;
}

function collectLeafPaths(node: SchemaNode | Record<string, unknown>, prefix = ''): string[] {
  const entries =
    'properties' in node && node.properties
      ? Object.entries(node.properties)
      : Object.entries(node as Record<string, unknown>);
  return entries.flatMap(([key, child]) => {
    const full = prefix ? `${prefix}.${key}` : key;
    const isBranch =
      child !== null &&
      typeof child === 'object' &&
      !Array.isArray(child) &&
      ('properties' in child || !('type' in child || 'enum' in child));
    return isBranch ? collectLeafPaths(child as SchemaNode, full) : [full];
  });
}

describe('ui-behavior.json versus ui-behavior.schema.json', () => {
  // Cenário: JSON real validado contra o schema com um validador mínimo.
  // Objetivo: nenhum erro de tipo, faixa, chave obrigatória ou chave fora do schema.
  it('should validate the json against the schema', () => {
    expect(validate(uiBehaviorJson, schema)).toEqual([]);
  });

  // Cenário: chaves do JSON e do schema.
  // Objetivo: todas as chaves do JSON existirem no schema e vice-versa (exceto o próprio $schema).
  it('should have the same keys in the json and in the schema', () => {
    const { $schema: referenced, ...config } = uiBehaviorJson;
    const jsonKeys = collectLeafPaths(config).sort();
    const schemaKeys = collectLeafPaths({
      properties: Object.fromEntries(
        Object.entries(schema.properties ?? {}).filter(([key]) => key !== '$schema'),
      ),
    } as SchemaNode).sort();

    expect(referenced).toBe('./ui-behavior.schema.json');
    expect(jsonKeys).toEqual(schemaKeys);
  });

  // Cenário: loading.mode no schema.
  // Objetivo: aceitar só sober e festive, com padrão sober e descrição de cada valor.
  it('should restrict loading.mode to the two values with sober as default', () => {
    const mode = schema.properties?.['loading']?.properties?.['mode'] as SchemaNode & {
      default?: string;
    };

    expect(mode.enum).toEqual(['sober', 'festive']);
    expect(mode.default).toBe('sober');
    expect(mode.description).toContain('festive');
    expect(
      validate({ ...uiBehaviorJson, loading: { ...uiBehaviorJson.loading, mode: 'x' } }, schema),
    ).toContain('$.loading.mode: not in enum');
  });

  // Cenário: chave extra e valor fora da faixa.
  // Objetivo: o validador rejeitar ambos (additionalProperties false e minimum).
  it('should reject unknown keys and out-of-range numbers', () => {
    const broken = {
      ...uiBehaviorJson,
      extra: 1,
      resilience: { ...uiBehaviorJson.resilience, fatalServerErrorThreshold: 0 },
    };

    const errors = validate(broken, schema);

    expect(errors).toContain('$.extra: not in schema');
    expect(errors).toContain('$.resilience.fatalServerErrorThreshold: below minimum');
  });

  // Cenário: checklistVersions.offered com UserCustom, repetido ou vazio.
  // Objetivo: o schema recusar o que o painel não oferece.
  it('should reject custom, duplicated or empty offered checklist versions', () => {
    const withOffered = (offered: number[]) =>
      validate({ ...uiBehaviorJson, checklistVersions: { offered } }, schema);

    expect(uiBehaviorJson.checklistVersions.offered).toEqual([0, 4, 1]);
    expect(withOffered([0, 4, 1])).toEqual([]);
    expect(withOffered([4])).toEqual([]);
    expect(withOffered([0, 2])).toContain('$.checklistVersions.offered[1]: not in enum');
    expect(withOffered([0, 3])).toContain('$.checklistVersions.offered[1]: not in enum');
    expect(withOffered([0, 0])).toContain('$.checklistVersions.offered: duplicated items');
    expect(withOffered([])).toContain('$.checklistVersions.offered: too few items');
  });

  // Cenário: apiWarmup com tipos errados.
  // Objetivo: rejeitar enabled não booleano e intervalMs menor que 1.
  it('should reject a non-boolean apiWarmup.enabled and a zero interval', () => {
    const broken = { ...uiBehaviorJson, apiWarmup: { enabled: 'yes', intervalMs: 0 } };

    const errors = validate(broken, schema);

    expect(errors).toContain('$.apiWarmup.enabled: expected boolean');
    expect(errors).toContain('$.apiWarmup.intervalMs: below minimum');
  });

  // Cenário: contactForm.images com valores inválidos.
  // Objetivo: rejeitar enabled não booleano e limites fora da faixa do schema.
  it('should reject invalid contactForm.images configuration', () => {
    const broken = {
      ...uiBehaviorJson,
      contactForm: {
        images: {
          enabled: 'true',
          maxCount: 4,
          maxTotalBytes: 950000,
          maxDimensionPx: 50,
        },
      },
    };

    const errors = validate(broken, schema);

    expect(errors).toContain('$.contactForm.images.enabled: expected boolean');
    expect(errors).toContain('$.contactForm.images.maxCount: above maximum');
    expect(errors).toContain('$.contactForm.images.maxTotalBytes: above maximum');
    expect(errors).toContain('$.contactForm.images.maxDimensionPx: below minimum');
  });
});
