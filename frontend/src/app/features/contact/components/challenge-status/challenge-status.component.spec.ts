import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistCatalogService } from '../../../../core/services/checklist-catalog.service';
import { I18nService } from '../../../../core/services/i18n.service';
import { QuestionTextService } from '../../../../core/services/question-text.service';
import { loadLocaleBundle } from '../../../../core/testing/i18n-bundles.fixtures';
import type { ContactChallengeStatus } from '../../models/contact-challenge.models';
import { ChallengeStatusComponent } from './index';

describe('ChallengeStatusComponent', () => {
  let fixture: ComponentFixture<ChallengeStatusComponent>;
  let component: ChallengeStatusComponent;

  const ptBundle = loadLocaleBundle('pt-BR');

  const i18nServiceStub = {
    currentLang: signal('pt-BR'),
    translateUi: (key: string) => ptBundle.dict.ui[key] ?? key,
    translateProfile: (key: string) => key,
    getScaleLabel: (key: string) => key,
  };

  const questionTextStub = {
    groupTitle: (key: string) => key,
    groupDescription: (key: string) => key,
    questionLabel: (key: string) => key,
    questionHelp: (key: string) => key,
    optionLabel: (key: string) => key,
  };

  const catalogStub = {
    keyIndex: () => null,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChallengeStatusComponent],
      providers: [
        { provide: I18nService, useValue: i18nServiceStub },
        { provide: QuestionTextService, useValue: questionTextStub },
        { provide: ChecklistCatalogService, useValue: catalogStub },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChallengeStatusComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const cases: ReadonlyArray<{
    status: ContactChallengeStatus;
    expectedText: string;
    expectedBusy: string | null;
  }> = [
    {
      status: 'idle',
      expectedText: ptBundle.dict.ui['contactChallengeIdle'],
      expectedBusy: null,
    },
    {
      status: 'loading',
      expectedText: ptBundle.dict.ui['contactChallengeLoading'],
      expectedBusy: 'true',
    },
    {
      status: 'solving',
      expectedText: ptBundle.dict.ui['contactChallengeSolving'],
      expectedBusy: 'true',
    },
    {
      status: 'verified',
      expectedText: ptBundle.dict.ui['contactChallengeVerified'],
      expectedBusy: null,
    },
    {
      status: 'error',
      expectedText: ptBundle.dict.ui['contactChallengeError'],
      expectedBusy: null,
    },
  ];

  it.each(cases)(
    'should render localized message and aria state for status "$status"',
    async ({ status, expectedText, expectedBusy }) => {
      // Cenário: componente recebe o estado "$status" via input.
      // Objetivo: exibir mensagem localizada, aria-live="polite" e aria-busy coerente.
      fixture.componentRef.setInput('status', status);
      await fixture.whenStable();

      const hostEl = fixture.nativeElement as HTMLElement;
      const container = hostEl.querySelector<HTMLElement>('.challenge-status');

      expect(container?.getAttribute('role')).toBe('status');
      expect(container?.getAttribute('aria-live')).toBe('polite');
      expect(container?.getAttribute('aria-busy')).toBe(expectedBusy);
      expect(container?.getAttribute('aria-label')).toBe(ptBundle.dict.ui['contactChallengeLabel']);
      expect(hostEl.textContent).toContain(expectedText);

      const retryButton = hostEl.querySelector<HTMLButtonElement>('.challenge-status__retry');
      if (status === 'error') {
        expect(retryButton).not.toBeNull();
        expect(retryButton?.textContent).toContain(ptBundle.dict.ui['contactChallengeRetry']);
      } else {
        expect(retryButton).toBeNull();
      }
    },
  );

  it('should emit retry when clicking retry button in error state', async () => {
    // Cenário: desafio falhou e usuário aciona o botão de tentar novamente.
    // Objetivo: emitir o output retry uma única vez.
    const emitSpy = jest.spyOn(component.retry, 'emit');
    fixture.componentRef.setInput('status', 'error');
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const retryButton = hostEl.querySelector<HTMLButtonElement>('.challenge-status__retry');
    retryButton?.click();

    expect(emitSpy).toHaveBeenCalledTimes(1);
  });

  it('should not emit retry when disabled is true', async () => {
    // Cenário: estado de erro com o botão de retry desabilitado.
    // Objetivo: manter o botão disabled e não emitir retry.
    const emitSpy = jest.spyOn(component.retry, 'emit');
    fixture.componentRef.setInput('status', 'error');
    fixture.componentRef.setInput('disabled', true);
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    const retryButton = hostEl.querySelector<HTMLButtonElement>('.challenge-status__retry');
    retryButton?.click();

    expect(retryButton?.disabled).toBe(true);
    expect(emitSpy).not.toHaveBeenCalled();
  });
});
