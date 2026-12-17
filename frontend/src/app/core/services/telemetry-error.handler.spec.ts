import { TestBed } from '@angular/core/testing';
import { ResilienceService } from './resilience.service';
import { TelemetryErrorHandler } from './telemetry-error.handler';
import { TelemetryService } from './telemetry.service';

describe('TelemetryErrorHandler', () => {
  const telemetryMock = { trackException: jest.fn() };
  const resilienceMock = { registerUnhandledError: jest.fn() };

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        TelemetryErrorHandler,
        { provide: TelemetryService, useValue: telemetryMock },
        { provide: ResilienceService, useValue: resilienceMock },
      ],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    telemetryMock.trackException.mockReset();
    resilienceMock.registerUnhandledError.mockReset();
  });

  // Cenário: exceção não tratada comum.
  // Objetivo: encaminha à telemetria, loga no console e registra no serviço de resiliência.
  it('should forward unhandled exceptions to telemetry, console and resilience', () => {
    const handler = TestBed.inject(TelemetryErrorHandler);
    const err = new Error('Runtime failure');

    handler.handleError(err);

    expect(telemetryMock.trackException).toHaveBeenCalledWith(err);
    expect(console.error).toHaveBeenCalledWith(err);
    expect(resilienceMock.registerUnhandledError).toHaveBeenCalledWith(err);
  });

  // Cenário: falha de carregamento de chunk.
  // Objetivo: o fluxo próprio de reload é mantido e o erro não conta como falha grave.
  it('should not register chunk load errors in the resilience service', () => {
    const handler = TestBed.inject(TelemetryErrorHandler);
    const err = new Error('Failed to fetch dynamically imported module: /chunk-ABC.js');

    handler.handleError(err);

    expect(telemetryMock.trackException).toHaveBeenCalledWith(err);
    expect(resilienceMock.registerUnhandledError).not.toHaveBeenCalled();
  });
});
