import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { buildSchema } from '../../testing/checklist-schema.fixtures';
import { StaticJsonCatalogAdapter } from './static-json-catalog.adapter';

const ASSET_URL = 'assets/schemas/checklist-v1.json';

describe('StaticJsonCatalogAdapter', () => {
  let adapter: StaticJsonCatalogAdapter;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    adapter = TestBed.inject(StaticJsonCatalogAdapter);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jest.restoreAllMocks();
  });

  it('should expose the static kind', () => {
    // Cenário: adapter recém-criado.
    // Objetivo: kind é "static".
    expect(adapter.kind).toBe('static');
  });

  it.each(['1.0.0', '1.1.0', '2.0', '3.0', 'v1'])(
    'should map version %s to the single static asset',
    (version) => {
      // Cenário: versões legada, vigente e alias apontam para o mesmo asset.
      // Objetivo: um único GET em checklist-v1.json devolvendo o JSON cru.
      const payload = buildSchema();
      let result: unknown;

      adapter.load({ version, source: 'static' }).subscribe((raw) => {
        result = raw;
      });

      const req = httpMock.expectOne(ASSET_URL);
      expect(req.request.method).toBe('GET');
      req.flush(payload);

      expect(result).toEqual(payload);
    },
  );

  it('should fail without HTTP call for versions the asset does not provide', () => {
    // Cenário: versão desconhecida.
    // Objetivo: erro descritivo e nenhuma chamada de rede.
    let capturedError: Error | undefined;

    adapter.load({ version: '9.9.9', source: 'static' }).subscribe({
      error: (err: Error) => {
        capturedError = err;
      },
    });

    httpMock.expectNone(ASSET_URL);
    expect(capturedError?.message).toContain('9.9.9');
  });
});
