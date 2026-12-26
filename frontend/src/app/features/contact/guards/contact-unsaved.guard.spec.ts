import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { of } from 'rxjs';
import { I18nService, UiFeedbackHostService } from '../../../core/services';
import { contactUnsavedGuard, type HasUnsavedContactDraft } from './contact-unsaved.guard';

describe('contactUnsavedGuard', () => {
  let feedback: { open: jest.Mock };

  beforeEach(() => {
    feedback = { open: jest.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: UiFeedbackHostService, useValue: feedback },
        { provide: I18nService, useValue: { translateUi: (key: string) => key } },
      ],
    });
  });

  afterEach(() => jest.restoreAllMocks());

  function runGuard(hasDraft: boolean): Promise<unknown> {
    const component: HasUnsavedContactDraft = { hasUnsavedChanges: () => hasDraft };
    const snapshot = {} as ActivatedRouteSnapshot;
    const state = {} as RouterStateSnapshot;
    return TestBed.runInInjectionContext(
      () => contactUnsavedGuard(component, snapshot, state, state) as Promise<unknown>,
    );
  }

  it('should leave without asking when there is no draft', async () => {
    // Cenário: formulário vazio.
    // Objetivo: navegar sem diálogo.
    // Act
    const result = await runGuard(false);

    // Assert
    expect(result).toBe(true);
    expect(feedback.open).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'should ask before leaving a draft and follow the answer (%s)',
    async (answer) => {
      // Cenário: há texto não enviado; a pessoa confirma ou cancela a saída.
      // Objetivo: perguntar com textos do dicionário e respeitar a resposta.
      // Arrange
      feedback.open.mockReturnValue(of(answer));

      // Act
      const result = await runGuard(true);

      // Assert
      expect(result).toBe(answer);
      expect(feedback.open).toHaveBeenCalledWith({
        kind: 'modal',
        modalType: 'confirm',
        title: 'contactLeaveConfirmTitle',
        message: 'contactLeaveConfirmMessage',
        confirmLabel: 'contactLeaveConfirmYes',
        cancelLabel: 'contactLeaveConfirmNo',
      });
    },
  );
});
