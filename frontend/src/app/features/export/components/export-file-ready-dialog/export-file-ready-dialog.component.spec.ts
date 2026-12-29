import { DOCUMENT } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { I18nService } from '../../../../core/services';
import { ExportFileReadyDialogComponent } from './export-file-ready-dialog.component';

describe('ExportFileReadyDialogComponent', () => {
  let fixture: ComponentFixture<ExportFileReadyDialogComponent>;
  let closeMock: jest.Mock;
  let shareMock: jest.Mock;
  const file = new File(['x'], 'checklist.png', { type: 'image/png' });

  const button = (modifier: string): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      `.file-ready-dialog__${modifier}`,
    )!;

  const errorText = (): Element | null =>
    (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');

  beforeEach(async () => {
    closeMock = jest.fn();
    shareMock = jest.fn().mockResolvedValue(undefined);
    await TestBed.configureTestingModule({
      imports: [ExportFileReadyDialogComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: { file } },
        { provide: MatDialogRef, useValue: { close: closeMock } },
        { provide: I18nService, useValue: { translateUi: (key: string) => key } },
      ],
    }).compileComponents();
    const view = TestBed.inject(DOCUMENT).defaultView!;
    Object.defineProperty(view.navigator, 'share', { configurable: true, value: shareMock });
    fixture = TestBed.createComponent(ExportFileReadyDialogComponent);
    await fixture.whenStable();
  });

  afterEach(() => {
    Reflect.deleteProperty(window.navigator, 'share');
  });

  // Cenário: toque em "Compartilhar ou salvar".
  // Objetivo: chamar share com o arquivo no próprio clique, sem espera, e fechar como entregue.
  it('should call share synchronously with only the file and close as delivered', async () => {
    // Act
    button('share-btn').click();

    // Assert
    expect(shareMock).toHaveBeenCalledWith({ files: [file] });
    await fixture.whenStable();
    expect(closeMock).toHaveBeenCalledWith('delivered');
  });

  // Cenário: o novo toque também falha.
  // Objetivo: manter o diálogo, mostrar o erro e permitir tentar de novo.
  it('should keep the dialog open with an error and allow retrying after a failure', async () => {
    // Arrange
    shareMock.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAllowedError' }));

    // Act
    button('share-btn').click();
    await fixture.whenStable();

    // Assert
    expect(closeMock).not.toHaveBeenCalled();
    expect(errorText()).not.toBeNull();

    button('share-btn').click();
    await fixture.whenStable();
    expect(shareMock).toHaveBeenCalledTimes(2);
    expect(closeMock).toHaveBeenCalledWith('delivered');
  });

  // Cenário: novo toque enquanto a folha de compartilhamento ainda está aberta.
  // Objetivo: não mostrar erro nem fechar o diálogo.
  it('should stay silent on InvalidStateError', async () => {
    // Arrange
    shareMock.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'InvalidStateError' }));

    // Act
    button('share-btn').click();
    await fixture.whenStable();

    // Assert
    expect(errorText()).toBeNull();
    expect(closeMock).not.toHaveBeenCalled();
  });

  // Cenário: a pessoa fecha a folha do sistema e depois cancela o diálogo.
  // Objetivo: não mostrar erro nem anunciar entrega.
  it('should stay silent on AbortError and close as cancelled on cancel', async () => {
    // Arrange
    shareMock.mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' }));

    // Act
    button('share-btn').click();
    await fixture.whenStable();

    // Assert
    expect(errorText()).toBeNull();
    expect(closeMock).not.toHaveBeenCalled();

    button('cancel-btn').click();
    expect(closeMock).toHaveBeenCalledWith('cancelled');
  });
});
