import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { TermsReaderDialogComponent } from './terms-reader-dialog.component';

describe('TermsReaderDialogComponent', () => {
  let fixture: ComponentFixture<TermsReaderDialogComponent>;
  let dialogRefMock: { close: jest.Mock };

  beforeEach(async () => {
    dialogRefMock = { close: jest.fn() };

    await TestBed.configureTestingModule({
      imports: [TermsReaderDialogComponent],
      providers: [
        provideTranslateService({ lang: 'pt-BR', fallbackLang: 'en-US' }),
        { provide: MatDialogRef, useValue: dialogRefMock },
      ],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('pt-BR', {
      ui: {
        termsPageTitle: 'Termos de Uso',
        termsPageSubtitle: 'Regras claras.',
        termsReaderCloseAction: 'Fechar',
        termsSummaryTitle: 'Resumo',
        termsSummaryBody: 'Corpo.',
      },
    });
    translate.use('pt-BR');

    fixture = TestBed.createComponent(TermsReaderDialogComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: Abertura e fechamento do popup de leitura dos Termos de Uso.
  // Objetivo: Renderizar app-terms-content embutido e fechar o dialog ao clicar em Fechar.
  it('should render embedded terms content and close dialog on close button click', () => {
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.querySelector('app-terms-content')).not.toBeNull();
    hostEl.querySelector<HTMLButtonElement>('[data-testid="terms-reader-close-btn"]')?.click();

    expect(dialogRefMock.close).toHaveBeenCalledTimes(1);
  });
});
