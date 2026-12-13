import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import {
  TermsAcceptanceDialogComponent,
  TermsAcceptanceDialogData,
} from './terms-acceptance-dialog.component';

describe('TermsAcceptanceDialogComponent', () => {
  let fixture: ComponentFixture<TermsAcceptanceDialogComponent>;
  let dialogRefMock: { close: jest.Mock };
  let dialogData: TermsAcceptanceDialogData;
  let onAcceptMock: jest.Mock;
  let onReadTermsMock: jest.Mock;

  beforeEach(async () => {
    dialogRefMock = { close: jest.fn() };
    onAcceptMock = jest.fn(() => of({ hasAcceptedCurrentTerms: true }));
    onReadTermsMock = jest.fn();
    dialogData = {
      onAccept: onAcceptMock,
      onReadTerms: onReadTermsMock,
    };

    await TestBed.configureTestingModule({
      imports: [TermsAcceptanceDialogComponent],
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: MatDialogRef, useValue: dialogRefMock },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        termsAcceptanceDialogTitle: 'Aceite dos Termos de Uso',
        termsAcceptanceDialogSubtitle: 'Leia e aceite os termos para continuar.',
        termsReadLinkLabel: 'Ler termos de uso',
        termsAcceptanceCheckboxLabel: 'Li e aceito os Termos de Uso.',
        termsAcceptanceLaterAction: 'Agora não',
        termsAcceptanceConfirmAction: 'Aceitar e continuar',
        termsAcceptanceSubmitting: 'Salvando...',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(TermsAcceptanceDialogComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Usuário marca o checkbox e confirma os termos no popup.
  // Objetivo: Manter botão desabilitado antes do check, abrir leitura no link e fechar com true após onAccept.
  it('should require checkbox before confirming and close with true after onAccept succeeds', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const confirmBtn = hostEl.querySelector<HTMLButtonElement>(
      '[data-testid="terms-acceptance-confirm-btn"]',
    )!;
    const checkbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="terms-acceptance-checkbox"]',
    )!;

    expect(confirmBtn.disabled).toBe(true);

    hostEl.querySelector<HTMLButtonElement>('[data-testid="terms-acceptance-read-btn"]')?.click();
    expect(onReadTermsMock).toHaveBeenCalledTimes(1);

    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(confirmBtn.disabled).toBe(false);
    confirmBtn.click();
    await fixture.whenStable();

    expect(onAcceptMock).toHaveBeenCalledTimes(1);
    expect(dialogRefMock.close).toHaveBeenCalledWith(true);
  });

  // Cenário: Usuário ignora o popup ou ocorre falha ao salvar o aceite.
  // Objetivo: Fechar com false ao clicar em "Agora não" e exibir erro caso onAccept falhe.
  it('should close with false on ignore and display error if onAccept fails', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    onAcceptMock.mockReturnValueOnce(throwError(() => new Error('Falha ao salvar aceite')));

    const checkbox = hostEl.querySelector<HTMLInputElement>(
      '[data-testid="terms-acceptance-checkbox"]',
    )!;
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    hostEl
      .querySelector<HTMLButtonElement>('[data-testid="terms-acceptance-confirm-btn"]')
      ?.click();
    await fixture.whenStable();

    expect(hostEl.querySelector('[role="alert"]')?.textContent).toContain('Falha ao salvar aceite');
    expect(dialogRefMock.close).not.toHaveBeenCalled();

    hostEl.querySelector<HTMLButtonElement>('[data-testid="terms-acceptance-later-btn"]')?.click();
    expect(dialogRefMock.close).toHaveBeenCalledWith(false);
  });
});
