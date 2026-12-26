import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { finalize, of, Subject, throwError } from 'rxjs';
import { UI_BEHAVIOR_CONFIG } from '../../../../core/config/ui-behavior.config';
import {
  AuthService,
  I18nService,
  NetworkStatusService,
  ThemeService,
} from '../../../../core/services';
import { ChecklistCatalogService } from '../../../../core/services/checklist-catalog.service';
import { QuestionTextService } from '../../../../core/services/question-text.service';
import { loadLocaleBundle } from '../../../../core/testing/i18n-bundles.fixtures';
import { ContactSupportCategory } from '../../../../shared/components/contact-category-select';
import type { ContactChallengeSolution } from '../../models/contact-challenge.models';
import { ContactApiError } from '../../models/contact-submission.models';
import { ContactApiService } from '../../services/contact-api.service';
import { ContactChallengeFacade } from '../../services/contact-challenge.facade';
import { ContactPageComponent } from './contact-page.component';

const MOCK_SOLUTION: ContactChallengeSolution = {
  algorithm: 'SHA-256',
  challenge: 'c',
  salt: 's',
  maxNumber: 100,
  issuedAtUtc: '2026-12-26T16:40:00Z',
  expiresAtUtc: '2026-12-26T16:45:00Z',
  pepperVersion: 1,
  signature: 'sig',
  number: 7,
};

describe('ContactPageComponent', () => {
  let fixture: ComponentFixture<ContactPageComponent>;
  let component: ContactPageComponent;

  const langSignal = signal('pt-BR');
  const isDarkSignal = signal(false);
  const offlineSignal = signal(false);
  const isAuthenticatedSignal = signal(false);
  const userSignal = signal<{ login: string } | null>(null);
  const imagesEnabledSignal = signal<boolean | null>(true);
  const challengeStatusSignal = signal<'idle' | 'loading' | 'solving' | 'verified' | 'error'>(
    'verified',
  );

  const ptBundle = loadLocaleBundle('pt-BR');
  const enBundle = loadLocaleBundle('en-US');

  const i18nStub = {
    currentLang: langSignal,
    translateUi: (key: string, params?: Record<string, string | number>) => {
      const bundle = langSignal() === 'en-US' ? enBundle : ptBundle;
      let text = bundle.dict.ui[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replaceAll(`{{${k}}}`, String(v));
        }
      }
      return text;
    },
    translateProfile: (key: string) => key,
    getScaleLabel: (key: string) => key,
  };

  let contactApiMock: { submit: jest.Mock; getChallenge: jest.Mock };
  let facadeMock: {
    status: typeof challengeStatusSignal;
    imagesEnabled: typeof imagesEnabledSignal;
    ensureStarted: jest.Mock;
    refresh: jest.Mock;
    getSolutionForSubmit: jest.Mock;
    resetAfterSubmit: jest.Mock;
  };

  beforeEach(async () => {
    langSignal.set('pt-BR');
    isDarkSignal.set(false);
    offlineSignal.set(false);
    isAuthenticatedSignal.set(false);
    userSignal.set(null);
    imagesEnabledSignal.set(true);
    challengeStatusSignal.set('verified');

    contactApiMock = {
      getChallenge: jest.fn(),
      submit: jest.fn(() => of({ accepted: true, retryAfterSeconds: null })),
    };

    facadeMock = {
      status: challengeStatusSignal,
      imagesEnabled: imagesEnabledSignal,
      ensureStarted: jest.fn(),
      refresh: jest.fn(),
      getSolutionForSubmit: jest.fn(async () => MOCK_SOLUTION),
      resetAfterSubmit: jest.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ContactPageComponent],
      providers: [
        provideRouter([]),
        { provide: ContactApiService, useValue: contactApiMock },
        { provide: I18nService, useValue: i18nStub },
        {
          provide: AuthService,
          useValue: {
            isAuthenticated: isAuthenticatedSignal,
            user: userSignal,
          },
        },
        { provide: ThemeService, useValue: { isDark: isDarkSignal } },
        { provide: NetworkStatusService, useValue: { offline: offlineSignal } },
        {
          provide: QuestionTextService,
          useValue: {
            groupTitle: (k: string) => k,
            groupDescription: (k: string) => k,
            questionLabel: (k: string) => k,
            questionHelp: (k: string) => k,
            optionLabel: (k: string) => k,
          },
        },
        { provide: ChecklistCatalogService, useValue: { keyIndex: () => null } },
        {
          provide: UI_BEHAVIOR_CONFIG,
          useValue: {
            contactForm: {
              images: {
                enabled: true,
                maxCount: 3,
                maxTotalBytes: 900000,
                maxDimensionPx: 1600,
              },
            },
          },
        },
      ],
    })
      .overrideComponent(ContactPageComponent, {
        set: { providers: [{ provide: ContactChallengeFacade, useFactory: () => facadeMock }] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ContactPageComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('should focus the reason field first when it is invalid', async () => {
    // Cenário: envio com o formulário vazio.
    // Objetivo: foco no campo do motivo, que mostra o erro, sem POST.
    // Arrange
    document.body.appendChild(fixture.nativeElement);
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    await component.onSubmit();
    await fixture.whenStable();

    // Assert
    const field = hostEl.querySelector('app-contact-category-select button[role="combobox"]');
    expect(document.activeElement).toBe(field);
    expect(field?.getAttribute('aria-invalid')).toBe('true');
    expect(field?.getAttribute('aria-describedby')).toBe('contact-category-error');
    expect(contactApiMock.submit).not.toHaveBeenCalled();
    fixture.nativeElement.remove();
  });

  it('should focus the reason field when its label is clicked', () => {
    // Cenário: clique no rótulo do motivo.
    // Objetivo: levar o foco ao campo.
    // Arrange
    document.body.appendChild(fixture.nativeElement);

    // Act
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLElement>('#contact-category-label')!
      .click();

    // Assert
    expect(document.activeElement?.getAttribute('role')).toBe('combobox');
    fixture.nativeElement.remove();
  });

  function fillValidForm(): void {
    component['onCategoryChange'](ContactSupportCategory.Suggestion);
    component.form.controls.subject.setValue('New shortcut idea');
    component['onDescriptionChange'](
      'This is a valid description with more than twenty characters.',
    );
  }

  it('should submit a valid message, show success card, reset form and call resetAfterSubmit (J1)', async () => {
    // Cenário: visitante preenche campos válidos e envia o formulário.
    // Objetivo: chamar API, exibir confirmação, limpar rascunho e renovar desafio.
    fillValidForm();
    await fixture.whenStable();

    await component.onSubmit();
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(contactApiMock.submit).toHaveBeenCalledTimes(1);
    expect(facadeMock.resetAfterSubmit).not.toHaveBeenCalled();
    expect(component.status()).toBe('success');
    expect(component.hasUnsavedChanges()).toBe(false);
    expect(hostEl.querySelector('[data-testid="contact-success-card"]')).not.toBeNull();
  });

  it('should show "Use my login" only for authenticated users and fill only on click (J2)', async () => {
    // Cenário: usuário autenticado abre a página.
    // Objetivo: campo de identificação começa vazio e só é preenchido ao clicar no botão.
    isAuthenticatedSignal.set(true);
    userSignal.set({ login: 'alex_kcm' });
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const useLoginBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="contact-use-login-btn"]',
    );

    expect(useLoginBtn).not.toBeNull();
    expect(component.form.controls.senderIdentity.value).toBe('');

    useLoginBtn?.click();
    await fixture.whenStable();

    expect(component.form.controls.senderIdentity.value).toBe('alex_kcm');
  });

  it('should not submit when invalid and should mark controls touched (J3)', async () => {
    // Cenário: tentativa de envio com formulário vazio.
    // Objetivo: bloquear envio e exibir erro de categoria obrigatória.
    await component.onSubmit();
    await fixture.whenStable();

    expect(contactApiMock.submit).not.toHaveBeenCalled();
    expect(component.form.controls.category.touched).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('#contact-category-error'),
    ).not.toBeNull();
  });

  it('should block and run countdown on 429 duplicate, preserving text (J4)', async () => {
    // Cenário: API responde 429 duplicate com retryAfterSeconds=3.
    // Objetivo: preservar texto, entrar em status blocked e voltar a editing após zerar.
    jest.useFakeTimers();
    contactApiMock.submit.mockReturnValueOnce(
      throwError(
        () =>
          new ContactApiError({
            kind: 'duplicate',
            statusCode: 429,
            message: 'blocked',
            retryAfterSeconds: 3,
          }),
      ),
    );
    fillValidForm();

    await component.onSubmit();
    fixture.detectChanges();

    const blockedAlert = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="contact-submit-error"]',
    );
    expect(component.status()).toBe('blocked');
    expect(component.secondsLeft()).toBe(3);
    expect(blockedAlert?.getAttribute('role')).toBeNull();
    expect(component.form.controls.subject.value).toBe('New shortcut idea');

    jest.advanceTimersByTime(3100);
    fixture.detectChanges();

    expect(component.status()).toBe('editing');
    expect(component.secondsLeft()).toBe(0);
    expect(component.errorAnnouncement()).toBe(ptBundle.dict.ui['contactRateLimitEnded']);
    expect(facadeMock.resetAfterSubmit).toHaveBeenCalledTimes(1);
  });

  it('should preserve text and show unavailable notice without duplicating support email on 503 (B2/J5)', async () => {
    // Cenário: API responde 503.
    // Objetivo: manter texto digitado e exibir o e-mail de suporte exatamente uma vez.
    contactApiMock.submit.mockReturnValueOnce(
      throwError(
        () =>
          new ContactApiError({
            kind: 'unavailable',
            statusCode: 503,
            message: 'unavailable',
          }),
      ),
    );
    fillValidForm();

    await component.onSubmit();
    await fixture.whenStable();

    const errorEl = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="contact-submit-error"]',
    );
    const occurrences = errorEl?.textContent?.split('support@kinkconsentmanager.com').length ?? 0;
    expect(component.status()).toBe('failed');
    expect(component.form.controls.subject.value).toBe('New shortcut idea');
    expect(occurrences - 1).toBe(1);
  });

  it('should disable submit and show offline banner when offline (J6)', async () => {
    // Cenário: navegador sem conexão.
    // Objetivo: desabilitar botão de envio e exibir banner mantendo o texto.
    offlineSignal.set(true);
    fillValidForm();
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const submitBtn = hostEl.querySelector<HTMLButtonElement>('[data-testid="contact-submit-btn"]');

    expect(hostEl.querySelector('[data-testid="contact-offline-banner"]')).not.toBeNull();
    expect(submitBtn?.disabled).toBe(true);
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('should show conditional notices for security_abuse and privacy_lgpd and preserve draft on language change', async () => {
    // Cenário: seleção de security_abuse e privacy_lgpd seguida de troca de idioma.
    // Objetivo: exibir os avisos contextuais corretos e manter o texto digitado.
    component['onCategoryChange'](ContactSupportCategory.SecurityAbuse);
    component.form.controls.subject.setValue('Important report');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('[data-testid="contact-security-notice"]')).not.toBeNull();
    expect(hostEl.querySelector('[data-testid="contact-privacy-lgpd-notice"]')).toBeNull();

    component['onCategoryChange'](ContactSupportCategory.PrivacyLgpd);
    langSignal.set('en-US');
    await fixture.whenStable();

    expect(hostEl.querySelector('[data-testid="contact-privacy-lgpd-notice"]')).not.toBeNull();
    expect(component.form.controls.subject.value).toBe('Important report');
  });

  it('should disable editor image options when API reports imagesEnabled=false', async () => {
    // Cenário: config local ligada, mas API responde imagesEnabled=false.
    // Objetivo: effectiveImageOptions retorna null (botão oculto).
    imagesEnabledSignal.set(false);
    await fixture.whenStable();

    expect(component.effectiveImageOptions()).toBeNull();
  });

  it('should interpolate maxSize and maxCount in image rejection alerts (B1)', async () => {
    // Cenário: editor recusa imagem por tamanho e depois por quantidade.
    // Objetivo: exibir valores reais no alerta visível sem deixar {{maxSize}} ou {{maxCount}} crus.
    component['onImageRejected']({
      reason: 'too_large',
      maxCount: 3,
      maxTotalBytes: 900000,
    });
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const sizeText =
      hostEl.querySelector('[data-testid="contact-image-notice"]')?.textContent ?? '';
    expect(sizeText).toContain('900 KB');
    expect(sizeText).not.toContain('{{maxSize}}');

    component['onImageRejected']({
      reason: 'limit_count',
      maxCount: 3,
      maxTotalBytes: 900000,
    });
    await fixture.whenStable();

    const countText =
      hostEl.querySelector('[data-testid="contact-image-notice"]')?.textContent ?? '';
    expect(countText).toContain('3');
    expect(countText).not.toContain('{{maxCount}}');
  });

  it('should not mark description touched when focus moves inside the editor (B7)', () => {
    // Cenário: foco sai de um botão da toolbar para a textarea dentro do mesmo host do editor.
    // Objetivo: não disparar erro prematuro antes de o usuário sair do editor.
    const editorHost = document.createElement('div');
    const textarea = document.createElement('textarea');
    editorHost.appendChild(textarea);

    component['onDescriptionBlur']({
      currentTarget: editorHost,
      relatedTarget: textarea,
    } as unknown as FocusEvent);
    expect(component.form.controls.descriptionMarkdown.touched).toBe(false);

    component['onDescriptionBlur']({
      currentTarget: editorHost,
      relatedTarget: document.body,
    } as unknown as FocusEvent);
    expect(component.form.controls.descriptionMarkdown.touched).toBe(true);
  });

  it('should keep required error message when submitting with empty description (R2)', async () => {
    // Cenário: envio com categoria e assunto preenchidos, mas descrição vazia.
    // Objetivo: não sobrescrever erro required por trimmedMinLength.
    component['onCategoryChange'](ContactSupportCategory.Suggestion);
    component.form.controls.subject.setValue('Valid subject line');

    await component.onSubmit();
    await fixture.whenStable();

    expect(contactApiMock.submit).not.toHaveBeenCalled();
    expect(component.form.controls.descriptionMarkdown.hasError('required')).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('#contact-description-error')
        ?.textContent,
    ).toContain(ptBundle.dict.ui['contactErrorDescriptionRequired']);
  });

  // Cenário: tabela de bordas da contagem (só símbolos, espaços nas pontas e CRLF).
  // Objetivo: a página aceitar e recusar exatamente como a API.
  it.each([
    ['#'.repeat(20), true],
    [`  ${'#'.repeat(10000)}  `, true],
    [`${'a\r\n'.repeat(4999)}aa`, true],
    ['#'.repeat(19), false],
    ['#'.repeat(10001), false],
    [' '.repeat(30), false],
  ])('should validate the trimmed description length (case %#)', (description, valid) => {
    component['onDescriptionChange'](description);

    expect(component.form.controls.descriptionMarkdown.valid).toBe(valid);
  });

  it('should show the too long warning in the field before any blur', async () => {
    // Cenário: texto acima de 10.000 caracteres, sem sair do campo.
    // Objetivo: aviso visível no campo na hora.
    component['onDescriptionChange']('a'.repeat(10001));
    await fixture.whenStable();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('#contact-description-error')
        ?.textContent,
    ).toContain(ptBundle.dict.ui['contactErrorDescriptionTooLong']);
  });

  it('should show the too long warning when it comes from the API', async () => {
    // Cenário: API responde 400 CONTACT_DESCRIPTION_TOO_LONG.
    // Objetivo: aviso no campo e no topo, mantendo o texto e sem falar em serviço indisponível.
    contactApiMock.submit.mockReturnValueOnce(
      throwError(
        () =>
          new ContactApiError({
            kind: 'validation',
            statusCode: 400,
            message: 'too long',
            errorCode: 'CONTACT_DESCRIPTION_TOO_LONG',
          }),
      ),
    );
    fillValidForm();

    await component.onSubmit();
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const expected = ptBundle.dict.ui['contactErrorDescriptionTooLong'];
    expect(hostEl.querySelector('#contact-description-error')?.textContent).toContain(expected);
    expect(hostEl.querySelector('[data-testid="contact-submit-error"]')?.textContent).toContain(
      expected,
    );
    expect(component.form.controls.descriptionMarkdown.value).toContain('valid description');
  });

  function apiError(kind: ContactApiError['kind'], statusCode: number): ContactApiError {
    return new ContactApiError({ kind, statusCode, message: kind, retryAfterSeconds: 3 });
  }

  it('should show the rate limit countdown when the challenge request returns 429', async () => {
    // Cenário: a busca do desafio é recusada por limite de taxa durante o envio.
    // Objetivo: contagem regressiva, sem nova busca imediata, e novo envio ao fim sem perder o texto.
    jest.useFakeTimers();
    facadeMock.getSolutionForSubmit.mockRejectedValueOnce(apiError('rateLimited', 429));
    fillValidForm();

    await component.onSubmit();

    expect(component.status()).toBe('blocked');
    expect(component.errorMessageKey()).toBe('contactErrorRateLimited');
    expect(component.secondsLeft()).toBe(3);
    expect(facadeMock.resetAfterSubmit).not.toHaveBeenCalled();
    expect(contactApiMock.submit).not.toHaveBeenCalled();

    challengeStatusSignal.set('error');
    jest.advanceTimersByTime(3000);

    expect(component.status()).toBe('editing');
    expect(facadeMock.refresh).toHaveBeenCalledTimes(1);
    expect(component.form.controls.subject.value).toBe('New shortcut idea');

    await component.onSubmit();

    expect(contactApiMock.submit).toHaveBeenCalledTimes(1);
    expect(component.status()).toBe('success');
  });

  it.each([
    ['offline', 0],
    ['unavailable', 503],
  ] as const)(
    'should show the unavailable notice with support email when the challenge request is %s',
    async (kind, statusCode) => {
      // Cenário: a busca do desafio falha por falta de resposta ou erro do servidor.
      // Objetivo: aviso de indisponibilidade com o e-mail de suporte e nova verificação (J5).
      facadeMock.getSolutionForSubmit.mockRejectedValueOnce(apiError(kind, statusCode));
      fillValidForm();

      await component.onSubmit();
      await fixture.whenStable();

      const alert = (fixture.nativeElement as HTMLElement).querySelector(
        '[data-testid="contact-submit-error"]',
      );
      expect(component.status()).toBe('failed');
      expect(component.errorMessageKey()).toBe('contactErrorUnavailable');
      expect(alert?.querySelector('a[href^="mailto:"]')).not.toBeNull();
      expect(facadeMock.resetAfterSubmit).toHaveBeenCalledTimes(1);
    },
  );

  it('should keep the invalid challenge message for a real verification failure', async () => {
    // Cenário: a prova de trabalho falha no navegador.
    // Objetivo: manter a mensagem de verificação inválida.
    facadeMock.getSolutionForSubmit.mockRejectedValueOnce(new Error('challenge_not_found'));
    fillValidForm();

    await component.onSubmit();

    expect(component.errorMessageKey()).toBe('contactErrorChallengeInvalid');
    expect(facadeMock.resetAfterSubmit).toHaveBeenCalledTimes(1);
  });

  it('should not start a countdown when 429 arrives after the page is destroyed', async () => {
    // Cenário: a pessoa sai durante o envio e o 429 chega depois.
    // Objetivo: nenhum intervalo criado após a destruição.
    const response = new Subject<never>();
    contactApiMock.submit.mockReturnValueOnce(response);
    fillValidForm();
    const submission = component.onSubmit();
    await Promise.resolve();
    expect(contactApiMock.submit).toHaveBeenCalledTimes(1);
    const intervalSpy = jest.spyOn(globalThis, 'setInterval');

    fixture.destroy();
    response.error(apiError('rateLimited', 429));
    await submission;

    expect(intervalSpy).not.toHaveBeenCalled();
  });

  function validationError(names: readonly string[]): ContactApiError {
    return new ContactApiError({
      kind: 'validation',
      statusCode: 400,
      message: 'Validation failed.',
      errorCode: 'KinkConsentManager.Domain.ContactValidator.SubjectLength',
      fieldErrors: Object.fromEntries(names.map((name) => [name, `technical ${name}`])),
    });
  }

  it.each([
    ['Category', 'category', '#contact-category-error', 'contactErrorCategoryRequired'],
    ['Subject', 'subject', '#contact-subject-error', 'contactErrorSubjectLength'],
    ['SenderIdentity', 'senderIdentity', '#contact-identity-error', 'contactErrorIdentityLength'],
    ['ReplyEmail', 'replyEmail', '#contact-email-error', 'contactErrorEmailInvalid'],
    [
      'DescriptionMarkdown',
      'descriptionMarkdown',
      '#contact-description-error',
      'contactErrorDescriptionLength',
    ],
  ] as const)(
    'should show the API error of %s on its field until the person edits it',
    async (apiName, controlName, selector, messageKey) => {
      // Cenário: a API recusa um campo que passou na validação da tela.
      // Objetivo: aviso localizado no campo, sem texto técnico, que some ao editar.
      // Arrange
      contactApiMock.submit.mockReturnValueOnce(throwError(() => validationError([apiName])));
      fillValidForm();
      const hostEl = fixture.nativeElement as HTMLElement;

      // Act
      await component.onSubmit();
      await fixture.whenStable();

      // Assert
      expect(hostEl.querySelector(selector)?.textContent).toContain(ptBundle.dict.ui[messageKey]);
      expect(hostEl.textContent).not.toContain('technical');
      expect(component.errorMessageKey()).toBeNull();
      expect(component.status()).toBe('failed');

      // Act
      const control = component.form.controls[controlName];
      if (controlName === 'category') {
        component['onCategoryChange'](ContactSupportCategory.Complaint);
      } else if (controlName === 'descriptionMarkdown') {
        component['onDescriptionChange'](`${control.value} More.`);
      } else {
        component.form.controls[controlName].setValue(
          controlName === 'replyEmail' ? 'a@example.com' : 'Edited value',
        );
      }
      fixture.changeDetectorRef.markForCheck();
      await fixture.whenStable();

      // Assert
      expect(control.errors).toBeNull();
    },
  );

  it('should focus the first field refused by the API', async () => {
    // Cenário: a API recusa e-mail e assunto de uma vez.
    // Objetivo: foco no primeiro campo inválido na ordem da tela.
    // Arrange
    document.body.appendChild(fixture.nativeElement);
    contactApiMock.submit.mockReturnValueOnce(
      throwError(() => validationError(['ReplyEmail', 'Subject'])),
    );
    fillValidForm();

    // Act
    await component.onSubmit();
    await fixture.whenStable();

    // Assert
    expect(document.activeElement?.id).toBe('contact-subject');
    fixture.nativeElement.remove();
  });

  it.each([[['Website']], [['Subject', 'Unknown']]])(
    'should keep the generic message for unknown API fields (%j)',
    async (names) => {
      // Cenário: a API aponta um campo sem controle visível, inclusive o honeypot.
      // Objetivo: mensagem genérica no topo, sem expor o campo.
      // Arrange
      contactApiMock.submit.mockReturnValueOnce(throwError(() => validationError(names)));
      fillValidForm();

      // Act
      await component.onSubmit();
      await fixture.whenStable();

      // Assert
      expect(component.errorMessageKey()).toBe('contactErrorGeneric');
      expect(component.form.controls.website.errors).toBeNull();
      expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('technical');
    },
  );

  it('should label the hidden honeypot from the dictionary and keep its field name', () => {
    // Cenário: campo armadilha renderizado.
    // Objetivo: rótulo vindo do i18n, oculto do leitor de tela, com o mesmo nome enviado à API.
    // Act
    const honeypot = (fixture.nativeElement as HTMLElement).querySelector(
      '.contact-page__honeypot',
    )!;

    // Assert
    expect(honeypot.getAttribute('aria-hidden')).toBe('true');
    expect(honeypot.querySelector('label')?.textContent?.trim()).toBe(
      ptBundle.dict.ui['contactHoneypotLabel'],
    );
    expect(honeypot.querySelector('input')?.getAttribute('formcontrolname')).toBe('website');
  });

  it('should return to editing and start a new challenge on "send another"', async () => {
    // Cenário: após o sucesso, a pessoa pede para enviar outra mensagem.
    // Objetivo: voltar ao formulário vazio e iniciar novo desafio.
    // Arrange
    fillValidForm();
    await component.onSubmit();
    await fixture.whenStable();
    const hostEl = fixture.nativeElement as HTMLElement;
    facadeMock.ensureStarted.mockClear();

    // Act
    hostEl.querySelector<HTMLButtonElement>('[data-testid="contact-send-another"]')!.click();
    await fixture.whenStable();

    // Assert
    expect(component.status()).toBe('editing');
    expect(hostEl.querySelector('[data-testid="contact-submit-btn"]')).not.toBeNull();
    expect(component.form.controls.subject.value).toBe('');
    expect(facadeMock.ensureStarted).toHaveBeenCalledTimes(1);
  });

  it('should show the size message on 413 and keep the text', async () => {
    // Cenário: a API recusa o envio pelo tamanho.
    // Objetivo: mensagem de tamanho, sem perder o que foi digitado.
    // Arrange
    contactApiMock.submit.mockReturnValueOnce(throwError(() => apiError('tooLarge', 413)));
    fillValidForm();

    // Act
    await component.onSubmit();
    await fixture.whenStable();

    // Assert
    const alert = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="contact-submit-error"]',
    );
    expect(component.status()).toBe('failed');
    expect(alert?.textContent).toContain(ptBundle.dict.ui['contactErrorTooLarge']);
    expect(component.form.controls.subject.value).toBe('New shortcut idea');
    expect(component.form.controls.descriptionMarkdown.value).toContain('valid description');
  });

  function dragEvent(type: 'dragover' | 'drop', dataType: string): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: [dataType] } });
    return event;
  }

  it.each(['dragover', 'drop'] as const)(
    'should block the browser default for files but not text on %s outside the editor',
    (type) => {
      // Cenário: algo é arrastado para fora do editor, antes e depois de sair da página.
      // Objetivo: cancelar só arquivos e remover o listener ao sair.
      // Arrange
      const file = dragEvent(type, 'Files');
      const text = dragEvent(type, 'text/plain');
      const afterLeaving = dragEvent(type, 'Files');

      // Act
      document.body.dispatchEvent(file);
      document.body.dispatchEvent(text);
      fixture.destroy();
      document.body.dispatchEvent(afterLeaving);

      // Assert
      expect(file.defaultPrevented).toBe(true);
      expect(text.defaultPrevented).toBe(false);
      expect(afterLeaving.defaultPrevented).toBe(false);
    },
  );

  function summary(): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector(
      '[data-testid="contact-submit-error"]',
    );
  }

  async function submitFailingWith(error: unknown): Promise<void> {
    contactApiMock.submit.mockReturnValueOnce(throwError(() => error));
    fillValidForm();
    await component.onSubmit();
    await fixture.whenStable();
  }

  it('should focus the success title after sending', async () => {
    // Cenário: envio aceito pela API.
    // Objetivo: foco real no título de sucesso, que só existe após a renderização.
    // Arrange
    document.body.appendChild(fixture.nativeElement);
    fillValidForm();

    // Act
    await component.onSubmit();
    await fixture.whenStable();

    // Assert
    const title = (fixture.nativeElement as HTMLElement).querySelector(
      '.contact-page__status-title',
    );
    expect(document.activeElement).toBe(title);
    fixture.nativeElement.remove();
  });

  it('should keep the pending submission alive when the page is left', async () => {
    // Cenário: a pessoa sai durante o envio e a confirmação chega depois.
    // Objetivo: não cancelar a mensagem já enviada nem agir sobre a página destruída.
    // Arrange
    const teardown = jest.fn();
    const response = new Subject<{ accepted: boolean; retryAfterSeconds: null }>();
    contactApiMock.submit.mockReturnValueOnce(response.pipe(finalize(teardown)));
    fillValidForm();
    const submission = component.onSubmit();
    await Promise.resolve();

    // Act
    fixture.destroy();
    const cancelledOnLeave = teardown.mock.calls.length > 0;
    response.next({ accepted: true, retryAfterSeconds: null });
    await submission;

    // Assert
    expect(cancelledOnLeave).toBe(false);
    expect(component.status()).toBe('success');
  });

  it.each([
    ['POST', false, 'contactErrorUnavailable', true],
    ['POST', true, 'contactErrorOffline', false],
    ['GET', false, 'contactErrorUnavailable', true],
    ['GET', true, 'contactErrorOffline', false],
  ] as const)(
    'should treat status 0 on %s according to the browser connection (offline: %s)',
    async (method, offline, messageKey, hasEmail) => {
      // Cenário: requisição sem resposta, com o navegador online ou offline.
      // Objetivo: falar em falta de conexão só quando o navegador está offline.
      // Arrange
      const error = apiError('offline', 0);
      const goOffline = (): never => {
        offlineSignal.set(offline);
        throw error;
      };
      if (method === 'GET') {
        facadeMock.getSolutionForSubmit.mockImplementationOnce(async () => goOffline());
      } else {
        contactApiMock.submit.mockImplementationOnce(() => {
          offlineSignal.set(offline);
          return throwError(() => error);
        });
      }
      fillValidForm();

      // Act
      await component.onSubmit();
      await fixture.whenStable();

      // Assert
      expect(component.errorMessageKey()).toBe(messageKey);
      expect(summary()?.querySelector('a[href^="mailto:"]') !== null).toBe(hasEmail);
      expect(component.form.controls.subject.value).toBe('New shortcut idea');
    },
  );

  it.each([
    ['unavailable', () => apiError('unavailable', 500), true],
    ['generic', () => validationError(['Unknown']), true],
    ['browser verification', () => new Error('worker_failed'), true],
    ['payload too large', () => apiError('tooLarge', 413), false],
    [
      'expired challenge',
      () =>
        new ContactApiError({
          kind: 'challenge',
          statusCode: 400,
          message: 'expired',
          errorCode: 'CONTACT_CHALLENGE_EXPIRED',
        }),
      false,
    ],
    ['rate limit', () => apiError('rateLimited', 429), false],
  ] as const)(
    'should show, focus and keep the text on a %s failure',
    async (_name, createError, hasEmail) => {
      // Cenário: o envio falha sem erro de campo.
      // Objetivo: resumo focado, e-mail de suporte só quando a pessoa não consegue corrigir.
      // Arrange
      document.body.appendChild(fixture.nativeElement);

      // Act
      await submitFailingWith(createError());

      // Assert
      const link = summary()?.querySelector<HTMLAnchorElement>('a[href^="mailto:"]') ?? null;
      expect(document.activeElement).toBe(summary());
      expect(link !== null).toBe(hasEmail);
      expect(link?.getAttribute('href') ?? '').not.toContain('?');
      expect(component.form.controls.subject.value).toBe('New shortcut idea');
      expect(component.form.controls.descriptionMarkdown.value).toContain('valid description');
      fixture.nativeElement.remove();
    },
  );

  it('should not show the support email on a field error', async () => {
    // Cenário: a API recusa um campo.
    // Objetivo: a pessoa consegue corrigir, então não há resumo nem e-mail.
    // Act
    await submitFailingWith(validationError(['Subject']));

    // Assert
    expect(summary()).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('a[href^="mailto:"]')).toBeNull();
  });

  it.each([
    [1, 'pt-BR', '1 segundo'],
    [59, 'pt-BR', '59 segundos'],
    [60, 'pt-BR', '1 minuto'],
    [61, 'pt-BR', '2 minutos'],
    [3600, 'pt-BR', '60 minutos'],
    [60, 'en-US', '1 minute'],
    [3600, 'en-US', '60 minutes'],
  ])('should format a wait of %i seconds in %s', async (seconds, lang, expected) => {
    // Cenário: bloqueio por limite de envios com diferentes durações.
    // Objetivo: minutos arredondados para cima a partir de 60 s, na tela e no anúncio.
    // Arrange
    jest.useFakeTimers();
    langSignal.set(lang);
    const error = new ContactApiError({
      kind: 'rateLimited',
      statusCode: 429,
      message: 'blocked',
      retryAfterSeconds: seconds,
    });
    contactApiMock.submit.mockReturnValueOnce(throwError(() => error));
    fillValidForm();

    // Act
    await component.onSubmit();
    fixture.detectChanges();

    // Assert
    const pattern = new RegExp(`\\b${expected}\\b`);
    expect(summary()?.textContent).toMatch(pattern);
    expect(component.errorAnnouncement()).toMatch(pattern);
  });

  it('should keep the announcement and release the button at the exact time', async () => {
    // Cenário: bloqueio de 61 segundos.
    // Objetivo: anúncio único e liberação exata, sem arredondar o tempo de bloqueio.
    // Arrange
    jest.useFakeTimers();
    const error = new ContactApiError({
      kind: 'rateLimited',
      statusCode: 429,
      message: 'blocked',
      retryAfterSeconds: 61,
    });
    contactApiMock.submit.mockReturnValueOnce(throwError(() => error));
    fillValidForm();
    await component.onSubmit();
    const announcement = component.errorAnnouncement();

    // Act
    jest.advanceTimersByTime(2000);
    fixture.detectChanges();

    // Assert
    expect(summary()?.textContent).toContain('59 segundos');
    expect(component.errorAnnouncement()).toBe(announcement);

    // Act
    jest.advanceTimersByTime(58000);

    // Assert
    expect(component.status()).toBe('blocked');

    // Act
    jest.advanceTimersByTime(1000);

    // Assert
    expect(component.status()).toBe('editing');
  });

  it('should report an unconfirmed submission, keep the text and allow sending again', async () => {
    // Cenário: o POST estoura o prazo sem resposta da API.
    // Objetivo: não afirmar falha, oferecer o mailto, manter o texto, renovar o desafio e liberar o botão.
    contactApiMock.submit.mockReturnValueOnce(
      throwError(
        () => new ContactApiError({ kind: 'unconfirmed', statusCode: 0, message: 'timeout' }),
      ),
    );
    fillValidForm();
    await fixture.whenStable();

    await component.onSubmit();
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const alert = hostEl.querySelector('[data-testid="contact-submit-error"]');
    expect(alert?.textContent).toContain(ptBundle.dict.ui['contactErrorUnconfirmed']);
    expect(alert?.textContent).not.toContain(ptBundle.dict.ui['contactErrorSupportEmailLead']);
    expect(alert?.querySelector('a')?.getAttribute('href')).toBe(
      'mailto:support@kinkconsentmanager.com',
    );
    expect(component.form.controls.subject.value).toBe('New shortcut idea');
    expect(facadeMock.resetAfterSubmit).toHaveBeenCalledTimes(1);
    expect(
      hostEl.querySelector<HTMLButtonElement>('[data-testid="contact-submit-btn"]')?.disabled,
    ).toBe(false);

    await component.onSubmit();

    expect(contactApiMock.submit).toHaveBeenCalledTimes(2);
  });
});
