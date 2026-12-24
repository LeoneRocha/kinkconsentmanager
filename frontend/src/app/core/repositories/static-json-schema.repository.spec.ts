import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ChecklistSchema } from '../models';
import { buildGroup, buildSchema } from '../testing/checklist-schema.fixtures';
import { CHECKLIST_CATALOG_ADAPTERS, StaticJsonCatalogAdapter } from './catalog-adapters';
import { SCHEMA_REPOSITORY_TOKEN } from './schema.repository';
import { StaticJsonSchemaRepository } from './static-json-schema.repository';
import {
  ChecklistQuestionType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
  ChecklistVersionType,
} from '../models/enums';

const ASSET_URL = 'assets/schemas/checklist-v1.json';

const VALID_SCHEMA: ChecklistSchema = buildSchema({
  scales: [
    {
      id: ChecklistScaleLevelType.HardLimit,
      order: 1,
      color: '#d32f2f',
      contrastColor: '#ffffff',
      icon: 'pi pi-ban',
    },
  ],
  groups: [
    buildGroup({
      id: 'safety',
      order: 1,
      orderGroup: 0,
      defaultDualRole: false,
      rolePairId: ChecklistRolePairType.General,
      items: [{ id: 'safeword', type: ChecklistQuestionType.RestrictedText, maxLength: 200 }],
    }),
  ],
});

describe('StaticJsonSchemaRepository (compatibility facade)', () => {
  let repository: StaticJsonSchemaRepository;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CHECKLIST_CATALOG_ADAPTERS, useExisting: StaticJsonCatalogAdapter, multi: true },
        { provide: SCHEMA_REPOSITORY_TOKEN, useExisting: StaticJsonSchemaRepository },
      ],
    });

    repository = TestBed.inject(StaticJsonSchemaRepository);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jest.restoreAllMocks();
  });

  it('should fetch checklist-v1.json via the orchestrator and return the normalized schema', () => {
    // Cenário: consumidor legado chama a fachada sem versão.
    // Objetivo: o asset estático é lido uma vez e o schema volta normalizado.
    let result: ChecklistSchema | undefined;

    repository.getChecklistSchema().subscribe((schema) => {
      result = schema;
    });

    const req = httpMock.expectOne(ASSET_URL);
    expect(req.request.method).toBe('GET');
    req.flush(VALID_SCHEMA);

    expect(result).toEqual(VALID_SCHEMA);
  });

  it('should serve legacy "v1" and default requests from a single cached HTTP call', () => {
    // Cenário: consumidores pedem '' , 'v1' e novamente 'v1'.
    // Objetivo: apenas um GET e três emissões iguais.
    const emissions: ChecklistSchema[] = [];

    repository.getChecklistSchema().subscribe((schema) => emissions.push(schema));
    repository.getChecklistSchema('v1').subscribe((schema) => emissions.push(schema));

    httpMock.expectOne(ASSET_URL).flush(VALID_SCHEMA);

    repository.getChecklistSchema('v1').subscribe((schema) => emissions.push(schema));
    httpMock.expectNone(ASSET_URL);

    expect(emissions).toHaveLength(3);
    expect(emissions.every((schema) => schema === emissions[0])).toBe(true);
  });

  it('should reject versions not provided by the static asset', () => {
    // Cenário: versão inexistente no asset estático.
    // Objetivo: erro descritivo sem nenhuma chamada HTTP.
    let capturedError: Error | undefined;

    repository.getChecklistSchema('v2').subscribe({
      error: (err: Error) => {
        capturedError = err;
      },
    });

    httpMock.expectNone('assets/schemas/checklist-v2.json');
    expect(capturedError?.message).toContain('"v2"');
  });

  it('should throw descriptive error if schema payload is missing groups', () => {
    // Cenário: payload sem a lista de grupos.
    // Objetivo: mensagem aponta "groups".
    let capturedError: Error | undefined;

    repository.getChecklistSchema().subscribe({
      error: (err: Error) => {
        capturedError = err;
      },
    });

    httpMock.expectOne(ASSET_URL).flush({ schemaVersion: '1.1.0', scales: [] });

    expect(capturedError).toBeInstanceOf(Error);
    expect(capturedError?.message).toContain('groups');
  });

  it('should throw descriptive error if payload is missing schemaVersion or scales', () => {
    // Cenário: dois payloads malformados em sequência (a evicção permite o segundo pedido).
    // Objetivo: mensagens apontam schemaVersion e scales.
    let versionError: Error | undefined;
    repository.getChecklistSchema().subscribe({
      error: (err: Error) => {
        versionError = err;
      },
    });
    httpMock.expectOne(ASSET_URL).flush({ scales: [], groups: [] });
    expect(versionError?.message).toContain('schemaVersion');

    let scalesError: Error | undefined;
    repository.getChecklistSchema().subscribe({
      error: (err: Error) => {
        scalesError = err;
      },
    });
    httpMock.expectOne(ASSET_URL).flush({ schemaVersion: '1.1.0', groups: [] });
    expect(scalesError?.message).toContain('scales');
  });

  it('should throw descriptive error if payload is not a JSON object', () => {
    // Cenário: payload é um array.
    // Objetivo: erro "expected a JSON object".
    let capturedError: Error | undefined;

    repository.getChecklistSchema().subscribe({
      error: (err: Error) => {
        capturedError = err;
      },
    });

    httpMock.expectOne(ASSET_URL).flush(['invalid']);
    expect(capturedError?.message).toContain('expected a JSON object');
  });

  it('should request the catalog file of the edition in the checklist state', () => {
    // Cenário: a edição Completa é pedida por parâmetro.
    // Objetivo: a fachada pede o arquivo da Completa, não o da Mínima fixa.
    let result: ChecklistSchema | undefined;

    repository.getChecklistSchema(undefined, ChecklistVersionType.Complete).subscribe((schema) => {
      result = schema;
    });

    httpMock.expectOne('assets/schemas/checklist-v1-complete.json').flush(VALID_SCHEMA);
    expect(result).toEqual(VALID_SCHEMA);
  });

  it('should resolve via SCHEMA_REPOSITORY_TOKEN', () => {
    // Cenário: injeção pelo token legado.
    // Objetivo: o token aponta para a fachada.
    const tokenInstance = TestBed.inject(SCHEMA_REPOSITORY_TOKEN);
    expect(tokenInstance).toBe(repository);
  });
});
