import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, Observable } from 'rxjs';
import { SKIP_GLOBAL_RESILIENCE_HANDLING } from '../../../core/interceptors/resilience.interceptor';
import { API_BASE_URL, I18nService } from '../../../core/services';
import { ContactSupportCategory } from '../../../shared/components/contact-category-select';
import type { RichTextAttachedImage } from '../../../shared/components/rich-text-editor';
import {
  CONTACT_ERROR_CODES,
  ContactApiError,
  type ContactSubmissionPayload,
} from '../models/contact-submission.models';
import { CONTACT_REQUEST_TIMEOUT_MS, ContactApiService } from './contact-api.service';

const API = 'https://api.example.test';

const SAMPLE_PAYLOAD: ContactSubmissionPayload = {
  category: ContactSupportCategory.Suggestion,
  subject: 'Keyboard shortcut idea',
  senderIdentity: 'tester',
  replyEmail: 'tester@example.com',
  descriptionMarkdown: 'A detailed description with more than twenty characters.',
  website: '',
  challenge: {
    algorithm: 'SHA-256',
    challenge: 'abc',
    salt: 'def',
    maxNumber: 1000,
    number: 42,
    issuedAtUtc: '2026-12-26T16:40:00Z',
    expiresAtUtc: '2026-12-26T16:45:00Z',
    pepperVersion: 1,
    signature: 'sig',
  },
};

describe('ContactApiService', () => {
  let service: ContactApiService;
  let httpMock: HttpTestingController;
  const langSignal = signal('pt-BR');

  beforeEach(() => {
    langSignal.set('pt-BR');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
        { provide: I18nService, useValue: { currentLang: langSignal } },
      ],
    });
    service = TestBed.inject(ContactApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    jest.restoreAllMocks();
  });

  it('should fetch challenge with Accept-Language and SKIP_GLOBAL_RESILIENCE_HANDLING', async () => {
    // Cenário: busca inicial de desafio PoW.
    // Objetivo: enviar Accept-Language e marcar contexto para não acionar avisos globais.
    const promise = firstValueFrom(service.getChallenge());
    const req = httpMock.expectOne(`${API}/api/v1/contact/challenge`);

    expect(req.request.method).toBe('GET');
    expect(req.request.headers.get('Accept-Language')).toBe('pt-BR');
    expect(req.request.context.get(SKIP_GLOBAL_RESILIENCE_HANDLING)).toBe(true);

    req.flush({
      success: true,
      statusCode: 200,
      data: {
        algorithm: 'SHA-256',
        challenge: 'c',
        salt: 's',
        maxNumber: 200000,
        issuedAtUtc: '2026-12-26T16:40:00Z',
        expiresAtUtc: '2026-12-26T16:45:00Z',
        pepperVersion: 1,
        signature: 'sig',
        imagesEnabled: true,
      },
    });

    const result = await promise;
    expect(result.imagesEnabled).toBe(true);
  });

  it('should submit FormData with payload JSON and ordered images without manual Content-Type', async () => {
    // Cenário: envio com uma imagem anexada.
    // Objetivo: usar FormData, não definir Content-Type manualmente e retornar accepted=true em 202.
    const image: RichTextAttachedImage = {
      id: 'kcm-img-1',
      fileName: 'shot.webp',
      altText: 'Screenshot',
      blobUrl: 'blob:http://localhost/1',
      blob: new Blob(['img'], { type: 'image/webp' }),
      contentType: 'image/webp',
      sizeBytes: 3,
    };

    const promise = firstValueFrom(service.submit(SAMPLE_PAYLOAD, [image]));
    const req = httpMock.expectOne(`${API}/api/v1/contact`);

    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    expect(req.request.headers.has('Content-Type')).toBe(false);
    expect(req.request.headers.get('Accept-Language')).toBe('pt-BR');
    expect(req.request.context.get(SKIP_GLOBAL_RESILIENCE_HANDLING)).toBe(true);

    const formData = req.request.body as FormData;
    expect(formData.get('payload')).toBe(JSON.stringify(SAMPLE_PAYLOAD));
    expect(formData.getAll('images')).toHaveLength(1);

    req.flush({
      success: true,
      statusCode: 202,
      data: { accepted: true, retryAfterSeconds: null },
    });

    const result = await promise;
    expect(result).toEqual({ accepted: true, retryAfterSeconds: null });
  });

  it('should map 429 duplicate error using body retryAfterSeconds first', async () => {
    // Cenário: 429 CONTACT_DUPLICATE_BLOCKED com retryAfterSeconds no corpo.
    // Objetivo: classificar como duplicate e priorizar o valor do corpo.
    const promise = firstValueFrom(service.submit(SAMPLE_PAYLOAD));
    const req = httpMock.expectOne(`${API}/api/v1/contact`);

    req.flush(
      {
        success: false,
        statusCode: 429,
        data: { accepted: false, retryAfterSeconds: 47 },
        errors: [{ errorCode: CONTACT_ERROR_CODES.duplicateBlocked }],
      },
      { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '12' } },
    );

    await expect(promise).rejects.toMatchObject({
      kind: 'duplicate',
      statusCode: 429,
      errorCode: CONTACT_ERROR_CODES.duplicateBlocked,
      retryAfterSeconds: 47,
    });
  });

  it('should map 429 from the challenge request with its Retry-After header', async () => {
    // Cenário: o GET do desafio é recusado por limite de taxa.
    // Objetivo: devolver o mesmo erro tipado do envio, com o tempo de espera.
    const promise = firstValueFrom(service.getChallenge());
    httpMock
      .expectOne(`${API}/api/v1/contact/challenge`)
      .flush('', { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '25' } });

    await expect(promise).rejects.toMatchObject({ kind: 'rateLimited', retryAfterSeconds: 25 });
  });

  it('should map 429 without body using Retry-After header and fallback to 60s', async () => {
    // Cenário: dois erros 429 sem corpo, o primeiro com Retry-After e o segundo sem.
    // Objetivo: usar o header quando presente e cair para 60 s quando ausente.
    const first = firstValueFrom(service.submit(SAMPLE_PAYLOAD));
    httpMock
      .expectOne(`${API}/api/v1/contact`)
      .flush('', { status: 429, statusText: 'Too Many', headers: { 'Retry-After': '18' } });
    await expect(first).rejects.toMatchObject({ kind: 'rateLimited', retryAfterSeconds: 18 });

    const second = firstValueFrom(service.submit(SAMPLE_PAYLOAD));
    httpMock.expectOne(`${API}/api/v1/contact`).flush('', { status: 429, statusText: 'Too Many' });
    await expect(second).rejects.toMatchObject({ kind: 'rateLimited', retryAfterSeconds: 60 });
  });

  it.each([
    [CONTACT_ERROR_CODES.challengeInvalid, 'challenge'],
    [CONTACT_ERROR_CODES.challengeExpired, 'challenge'],
    [CONTACT_ERROR_CODES.challengeTooFast, 'challenge'],
    [CONTACT_ERROR_CODES.challengeAlreadyUsed, 'challenge'],
    [CONTACT_ERROR_CODES.imagesDisabled, 'validation'],
    [CONTACT_ERROR_CODES.imageInvalid, 'validation'],
    [CONTACT_ERROR_CODES.imageLimit, 'validation'],
  ])('should map HTTP 400 errorCode %s to kind %s', async (errorCode, expectedKind) => {
    // Cenário: resposta 400 com errorCode específico da §8.3.
    // Objetivo: mapear corretamente para challenge ou validation.
    const promise = firstValueFrom(service.submit(SAMPLE_PAYLOAD));
    httpMock
      .expectOne(`${API}/api/v1/contact`)
      .flush({ errors: [{ errorCode }] }, { status: 400, statusText: 'Bad Request' });

    await expect(promise).rejects.toMatchObject({ kind: expectedKind, errorCode, statusCode: 400 });
  });

  it('should map 413, 503 and status 0 to tooLarge, unavailable and offline', async () => {
    // Cenário: respostas 413, 503 e falha de rede (status 0).
    // Objetivo: devolver ContactApiError com o kind correspondente.
    const tooLarge = firstValueFrom(service.submit(SAMPLE_PAYLOAD));
    httpMock.expectOne(`${API}/api/v1/contact`).flush('', { status: 413, statusText: 'Too Large' });
    await expect(tooLarge).rejects.toMatchObject({ kind: 'tooLarge', statusCode: 413 });

    const unavailable = firstValueFrom(service.submit(SAMPLE_PAYLOAD));
    httpMock
      .expectOne(`${API}/api/v1/contact`)
      .flush(
        { errors: [{ errorCode: CONTACT_ERROR_CODES.dispatchFailed }] },
        { status: 503, statusText: 'Unavailable' },
      );
    await expect(unavailable).rejects.toMatchObject({
      kind: 'unavailable',
      statusCode: 503,
      errorCode: CONTACT_ERROR_CODES.dispatchFailed,
    });

    const offline = firstValueFrom(service.submit(SAMPLE_PAYLOAD));
    httpMock
      .expectOne(`${API}/api/v1/contact`)
      .error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown' });
    const caught = await offline.catch((err: unknown) => err);
    expect(caught).toBeInstanceOf(ContactApiError);
    expect((caught as ContactApiError).kind).toBe('offline');
  });

  it('should read field errors from the name property of the API envelope', async () => {
    // Cenário: 400 do validador da API, com o campo em `errors[].name`.
    // Objetivo: expor os campos para a página marcar os controles.
    // Arrange
    const promise = firstValueFrom(service.submit(SAMPLE_PAYLOAD));

    // Act
    httpMock.expectOne(`${API}/api/v1/contact`).flush(
      {
        errors: [
          { errorCode: 'SubjectLength', name: 'Subject', description: 'Subject length' },
          { errorCode: 'ReplyEmailInvalid', name: 'ReplyEmail', description: 'Email' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );

    // Assert
    await expect(promise).rejects.toMatchObject({
      kind: 'validation',
      fieldErrors: { Subject: 'Subject length', ReplyEmail: 'Email' },
    });
  });

  describe('request time limit', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it.each([
      ['challenge', 'unavailable', () => service.getChallenge(), `${API}/api/v1/contact/challenge`],
      ['submission', 'unconfirmed', () => service.submit(SAMPLE_PAYLOAD), `${API}/api/v1/contact`],
    ])('should cancel a silent %s request at 30 s as %s, not before', (_name, kind, call, url) => {
      // Cenário: a API aceita a conexão e nunca responde.
      // Objetivo: aos 29,9 s nada acontece; aos 30 s há erro tipado e a requisição é cancelada.
      const error = jest.fn();
      (call() as Observable<unknown>).subscribe({ error });
      const req = httpMock.expectOne(url);

      jest.advanceTimersByTime(CONTACT_REQUEST_TIMEOUT_MS - 100);
      const earlyCalls = error.mock.calls.length;
      const earlyCancelled = req.cancelled;
      jest.advanceTimersByTime(100);

      expect(CONTACT_REQUEST_TIMEOUT_MS).toBe(30_000);
      expect(earlyCalls).toBe(0);
      expect(earlyCancelled).toBe(false);
      expect(req.cancelled).toBe(true);
      expect((error.mock.calls[0][0] as ContactApiError).kind).toBe(kind);
      expect(jest.getTimerCount()).toBe(0);
    });

    it('should deliver a response received within the limit and leave no timer', () => {
      // Cenário: a API responde aos 29,9 s.
      // Objetivo: resultado normal, sem erro nem temporizador pendente.
      const next = jest.fn();
      const error = jest.fn();
      service.submit(SAMPLE_PAYLOAD).subscribe({ next, error });
      const req = httpMock.expectOne(`${API}/api/v1/contact`);

      jest.advanceTimersByTime(CONTACT_REQUEST_TIMEOUT_MS - 100);
      req.flush({ success: true, statusCode: 202, data: { accepted: true } });
      jest.advanceTimersByTime(CONTACT_REQUEST_TIMEOUT_MS);

      expect(next).toHaveBeenCalledWith({ accepted: true, retryAfterSeconds: null });
      expect(error).not.toHaveBeenCalled();
      expect(jest.getTimerCount()).toBe(0);
    });
  });
});
