import { DraftAnswerEntry, DraftValidationResult, SupportedLanguage } from '../models';
import {
  ChecklistOptOutType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
  parseOptOut,
  parseOrigin,
  parseReviewStatus,
  parseScaleLevel,
} from '../models/enums';
import { isFillableVersion, resolveVersionType } from '../utils/checklist-version.helper';

/** Etapas da importação, usadas para informar o progresso. */
export type DraftImportWorkerStage = 'reading' | 'parsing' | 'validating' | 'complete';

/** Pedido de importação: o arquivo ou o conteúdo bruto, com a versão de schema esperada. */
export interface DraftImportWorkerRequest {
  readonly requestId: string;
  readonly expectedSchemaVersion: string;
  readonly file?: File;
  readonly rawContent?: string;
}

/** Resumo da importação: resultado da validação, duração e quantidade de respostas válidas. */
export interface DraftImportProcessSummary {
  readonly validation: DraftValidationResult;
  readonly durationMs: number;
  readonly answeredCount: number;
}

/** Mensagens trocadas com o Web Worker: progresso por etapa, resultado final ou erro. */
export type DraftImportWorkerMessage =
  | {
      readonly type: 'progress';
      readonly requestId: string;
      readonly stage: DraftImportWorkerStage;
      readonly progress: number;
    }
  | {
      readonly type: 'result';
      readonly requestId: string;
      readonly summary: DraftImportProcessSummary;
    }
  | {
      readonly type: 'error';
      readonly requestId: string;
      readonly message: string;
    };

/** Chaves proibidas nas respostas, para evitar poluição de protótipo. */
const FORBIDDEN_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);

/** Versões principais do `schemaVersion` aceitas na importação: `1.x` e `2.x` (legados) e `3.x` (atual). */
const SUPPORTED_SCHEMA_MAJORS: ReadonlySet<string> = new Set(['1', '2', '3']);
/** Formatos do rascunho aceitos: 1 (sem `formatVersion`), 2 (com UIDs, strings) e 3 (enumeradores numéricos). */
const SUPPORTED_FORMAT_VERSIONS: ReadonlySet<number> = new Set([1, 2, 3]);
/** Campos de escala do rascunho, lidos como string legada (v1/v2) ou número (v3). */
const SCALE_FIELDS = ['primaryScale', 'secondaryScale'] as const;
/** Campos de texto do rascunho, copiados quando preenchidos. */
const STRING_FIELDS = [
  'questionUid',
  'legacyId',
  'selectedOption',
  'selectedOptionUid',
  'otherText',
  'customText',
] as const;
/** Tamanho máximo aceito para cada UID de opção do rascunho. */
const MAX_KEY_LENGTH = 200;

/** Indica se o valor é um objeto literal (não nulo e não array). */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Valida e limpa uma entrada de resposta, registrando em `errors` cada campo inválido.
 * Devolve `null` quando não sobra valor de resposta.
 */
function sanitizeAnswerEntry(
  itemId: string,
  raw: Record<string, unknown>,
  errors: string[],
): DraftAnswerEntry | null {
  const cleaned: {
    questionUid?: string;
    legacyId?: string;
    primaryScale?: ChecklistScaleLevelType;
    secondaryScale?: ChecklistScaleLevelType;
    selectedOption?: string;
    selectedOptionUid?: string;
    selectedOptions?: readonly string[];
    selectedOptionUids?: readonly (string | null)[];
    otherText?: string;
    customText?: string;
    optOut?: ChecklistOptOutType;
  } = {};

  sanitizeStringFields(itemId, raw, cleaned, errors);
  sanitizeScaleFields(itemId, raw, cleaned, errors);
  sanitizeOptOutField(itemId, raw['optOut'], cleaned, errors);

  sanitizeSelectedOptions(itemId, raw['selectedOptions'], cleaned, errors);

  sanitizeOptionUids(itemId, raw['selectedOptionUids'], cleaned, errors);
  // Origem e revisão voltam com o backup: sem elas o pré-preenchimento passaria a valer como resposta da pessoa.
  const origin = parseOrigin(raw['origin']);
  const reviewStatus = parseReviewStatus(raw['reviewStatus']);
  Object.assign(
    cleaned,
    origin === null ? {} : { origin },
    reviewStatus === null ? {} : { reviewStatus },
  );

  return hasAnswerValue(cleaned) ? (cleaned as DraftAnswerEntry) : null;
}

/** Copia os campos de texto preenchidos; string vazia é ignorada e valor de outro tipo gera erro. */
function sanitizeStringFields(
  itemId: string,
  raw: Record<string, unknown>,
  cleaned: Partial<Record<(typeof STRING_FIELDS)[number], string>>,
  errors: string[],
): void {
  for (const field of STRING_FIELDS) {
    const value = raw[field];
    if (value === undefined) {
      continue;
    }
    if (typeof value !== 'string') {
      errors.push(`Invalid "${field}" value for item "${itemId}".`);
      continue;
    }
    if (value.length > 0) {
      cleaned[field] = value;
    }
  }
}

/** Valida a lista de opções e copia só as preenchidas; lista sem nenhuma não grava o campo. */
function sanitizeSelectedOptions(
  itemId: string,
  rawOptions: unknown,
  cleaned: { selectedOptions?: readonly string[] },
  errors: string[],
): void {
  if (rawOptions === undefined) {
    return;
  }
  if (!Array.isArray(rawOptions) || !rawOptions.every((entry) => typeof entry === 'string')) {
    errors.push(`Invalid "selectedOptions" array for item "${itemId}".`);
    return;
  }
  const validOptions = rawOptions.filter((entry) => entry.length > 0);
  if (validOptions.length > 0) {
    cleaned.selectedOptions = validOptions;
  }
}

/**
 * Normaliza as escalas para o enum: aceita a string legada (v1/v2) e o número (v3); `null` e ausência são ignorados.
 * Valor de outro tipo, string desconhecida ou número fora do mapa gera o erro `Invalid "<campo>" value`.
 * O 0 (`NotApplicable`) é válido: a checagem é por `null`, nunca por valor falsy.
 */
function sanitizeScaleFields(
  itemId: string,
  raw: Record<string, unknown>,
  cleaned: { primaryScale?: ChecklistScaleLevelType; secondaryScale?: ChecklistScaleLevelType },
  errors: string[],
): void {
  for (const field of SCALE_FIELDS) {
    const value = raw[field];
    if (value === undefined || value === null || value === '') {
      continue;
    }
    const parsed = parseScaleLevel(value);
    if (parsed === null) {
      errors.push(`Invalid "${field}" value for item "${itemId}".`);
      continue;
    }
    cleaned[field] = parsed;
  }
}

/** Valida a recusa de resposta. O 0 (`NotApplicable`) é válido: a checagem é por `null`, nunca por valor falsy. */
function sanitizeOptOutField(
  itemId: string,
  rawOptOut: unknown,
  cleaned: { optOut?: ChecklistOptOutType },
  errors: string[],
): void {
  if (rawOptOut === undefined || rawOptOut === null || rawOptOut === '') {
    return;
  }
  const parsed = parseOptOut(rawOptOut);
  if (parsed === null) {
    errors.push(`Invalid "optOut" value for item "${itemId}".`);
    return;
  }
  cleaned.optOut = parsed;
}

/** Verifica se o elemento de `selectedOptionUids` é nulo ou string dentro do limite. */
function isValidOptionUidEntry(entry: unknown): entry is string | null {
  return entry === null || (typeof entry === 'string' && entry.length <= MAX_KEY_LENGTH);
}

/** Valida a lista de UIDs de opção e a copia para a entrada limpa, trocando vazios por `null`. */
function sanitizeOptionUids(
  itemId: string,
  rawUids: unknown,
  cleaned: { selectedOptionUids?: readonly (string | null)[] },
  errors: string[],
): void {
  if (rawUids === undefined) {
    return;
  }
  if (!Array.isArray(rawUids) || !rawUids.every(isValidOptionUidEntry)) {
    errors.push(`Invalid "selectedOptionUids" array for item "${itemId}".`);
    return;
  }
  if (rawUids.some((entry) => entry !== null && entry.length > 0)) {
    cleaned.selectedOptionUids = rawUids.map((entry) =>
      entry !== null && entry.length > 0 ? entry : null,
    );
  }
}

/** Chaves que identificam ou qualificam uma entrada, sem serem valor de resposta. */
const ENTRY_METADATA_KEYS: ReadonlySet<string> = new Set([
  'questionUid',
  'legacyId',
  'origin',
  'reviewStatus',
]);

/** Uma entrada só conta se trouxer valor de resposta; identificação, origem e revisão sozinhas não bastam. */
function hasAnswerValue(entry: Record<string, unknown>): boolean {
  return Object.keys(entry).some((key) => !ENTRY_METADATA_KEYS.has(key));
}

/** Extrai a versão principal de um `schemaVersion` (aceita prefixo `v`); `null` se não reconhecer. */
function extractMajorVersion(version: string): string | null {
  const match = /^\s*v?(\d+)(?:\.|$)/.exec(version);
  return match ? match[1] : null;
}

/** Lê o arquivo como texto UTF-8, com alternativa por `FileReader` quando `File.text` não existe. */
async function readTextFromFile(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(typeof reader.result === 'string' ? reader.result : '');
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Failed to read selected file.'));
    };
    reader.readAsText(file, 'utf-8');
  });
}

/** Formata um valor desconhecido para mensagem de erro sem cair em `[object Object]`. */
function formatUnknownForError(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value) ?? '';
}

/** Valida o campo `formatVersion`; ausente é aceito, e valor incompatível gera erro. */
function validateFormatVersionField(
  rawFormatVersion: unknown,
  errors: string[],
): number | undefined {
  if (rawFormatVersion === undefined) {
    return undefined;
  }
  if (typeof rawFormatVersion !== 'number' || !SUPPORTED_FORMAT_VERSIONS.has(rawFormatVersion)) {
    errors.push(`Incompatible formatVersion "${formatUnknownForError(rawFormatVersion)}".`);
    return undefined;
  }
  return rawFormatVersion;
}

/** Valida o `schemaVersion`: precisa existir e ter versão principal suportada. */
function validateSchemaVersionField(
  rawSchemaVersion: unknown,
  expectedSchemaVersion: string,
  errors: string[],
): void {
  if (typeof rawSchemaVersion !== 'string' || rawSchemaVersion.trim().length === 0) {
    errors.push('Missing or invalid "schemaVersion" field.');
    return;
  }

  const actualMajor = extractMajorVersion(rawSchemaVersion);
  if (actualMajor === null || !SUPPORTED_SCHEMA_MAJORS.has(actualMajor)) {
    errors.push(
      `Incompatible schemaVersion "${rawSchemaVersion}" for expected version "${expectedSchemaVersion}".`,
    );
  }
}

/** Valida o `versionType`: ausente equivale a Mínima (não entra no rascunho); valor desconhecido é recusado como arquivo incompatível. */
function validateVersionTypeField(
  rawVersionType: unknown,
  expectedSchemaVersion: string,
  errors: string[],
): ChecklistVersionType | undefined {
  const resolved = resolveVersionType(rawVersionType);
  if (resolved === null || !isFillableVersion(resolved)) {
    errors.push(
      `Incompatible versionType "${String(rawVersionType)}" for expected version "${expectedSchemaVersion}".`,
    );
    return undefined;
  }
  return rawVersionType === null || rawVersionType === undefined ? undefined : resolved;
}

/** Valida que `exportedAt` existe e não está vazio. */
function validateExportedAtField(rawExportedAt: unknown, errors: string[]): void {
  if (typeof rawExportedAt !== 'string' || rawExportedAt.trim().length === 0) {
    errors.push('Missing or invalid "exportedAt" field.');
  }
}

/** Valida o mapa de respostas, ignorando chaves proibidas ou vazias e acumulando os erros. */
function sanitizeAnswersObject(
  rawAnswers: unknown,
  errors: string[],
): Record<string, DraftAnswerEntry> {
  const validatedAnswers: Record<string, DraftAnswerEntry> = {};
  if (!isPlainObject(rawAnswers)) {
    errors.push('Missing or invalid "answers" object.');
    return validatedAnswers;
  }

  for (const [itemId, value] of Object.entries(rawAnswers)) {
    if (FORBIDDEN_KEYS.has(itemId) || itemId.trim().length === 0) {
      continue;
    }
    if (!isPlainObject(value)) {
      errors.push(`Invalid answer object for item "${itemId}".`);
      continue;
    }
    const sanitized = sanitizeAnswerEntry(itemId, value, errors);
    if (sanitized !== null) {
      validatedAnswers[itemId] = sanitized;
    }
  }

  return validatedAnswers;
}

/** Devolve o idioma do rascunho quando suportado; caso contrário, `pt-BR`. */
function resolveDraftLanguage(rawLanguage: unknown): SupportedLanguage {
  return rawLanguage === 'pt-BR' || rawLanguage === 'en-US' || rawLanguage === 'es-ES'
    ? rawLanguage
    : 'pt-BR';
}

/** Faz o parse do JSON bruto e valida estrutura, formato (1, 2 ou 3) e versão principal do schema (`1.x` ou `2.x`). */
export function parseAndValidateDraftContent(
  rawContent: string,
  expectedSchemaVersion: string,
): DraftValidationResult {
  const normalizedContent = rawContent.replace(/^\uFEFF/, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(normalizedContent);
  } catch {
    return {
      valid: false,
      errors: ['Invalid JSON syntax.'],
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      valid: false,
      errors: ['Draft payload must be a JSON object.'],
    };
  }

  const errors: string[] = [];
  const rawSchemaVersion = parsed['schemaVersion'];
  const formatVersion = validateFormatVersionField(parsed['formatVersion'], errors);
  validateSchemaVersionField(rawSchemaVersion, expectedSchemaVersion, errors);
  const versionType = validateVersionTypeField(
    parsed['versionType'],
    expectedSchemaVersion,
    errors,
  );
  validateExportedAtField(parsed['exportedAt'], errors);
  const validatedAnswers = sanitizeAnswersObject(parsed['answers'], errors);

  if (errors.length > 0) {
    return {
      valid: false,
      errors,
    };
  }

  return {
    valid: true,
    errors: [],
    draft: {
      ...(formatVersion === undefined ? {} : { formatVersion }),
      schemaVersion: (rawSchemaVersion as string).trim(),
      exportedAt: (parsed['exportedAt'] as string).trim(),
      language: resolveDraftLanguage(parsed['language']),
      ...(versionType === undefined ? {} : { versionType }),
      answers: validatedAnswers,
    },
  };
}

/**
 * Executa leitura, parse e validação do rascunho JSON, informando o progresso por etapa.
 * Serve tanto ao Web Worker dedicado quanto ao fallback em memória quando Workers não estão disponíveis.
 */
export async function processDraftImportPayload(
  request: DraftImportWorkerRequest,
  onProgress?: (stage: DraftImportWorkerStage, progress: number) => void,
): Promise<DraftImportProcessSummary> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  onProgress?.('reading', 20);
  const rawContent = await resolveDraftRawContent(request);

  onProgress?.('parsing', 55);
  const validation = parseAndValidateDraftContent(rawContent, request.expectedSchemaVersion);

  onProgress?.('validating', 85);
  const answeredCount = validation.draft ? Object.keys(validation.draft.answers).length : 0;

  onProgress?.('complete', 100);
  const endedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    validation,
    durationMs: Math.max(0, Math.round(endedAt - startedAt)),
    answeredCount,
  };
}

/** Obtém o texto do rascunho a partir do conteúdo bruto ou do arquivo; sem nenhum, devolve vazio. */
async function resolveDraftRawContent(request: DraftImportWorkerRequest): Promise<string> {
  if (typeof request.rawContent === 'string') {
    return request.rawContent;
  }
  if (request.file) {
    return readTextFromFile(request.file);
  }
  return '';
}
