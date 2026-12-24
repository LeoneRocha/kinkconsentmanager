import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExportBackupComponent } from './export-backup.component';

describe('ExportBackupComponent', () => {
  let fixture: ComponentFixture<ExportBackupComponent>;
  let component: ExportBackupComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExportBackupComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ExportBackupComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('hasSchema', true);
    fixture.componentRef.setInput('busyFormat', null);
    await fixture.whenStable();
  });

  // Cenário: cartão de backup com o checklist pronto.
  // Objetivo: só existe o botão de baixar; a restauração fica na tela inicial do checklist.
  it('should render only the backup download action, without file input', () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;

    // Act
    const buttons = hostEl.querySelectorAll<HTMLButtonElement>('button');

    // Assert
    expect(buttons).toHaveLength(1);
    expect(buttons[0].dataset['action']).toBe('json');
    expect(buttons[0].disabled).toBe(false);
    expect(buttons[0].classList.contains('export-backup__btn--ready')).toBe(true);
    expect(hostEl.querySelector('input[type="file"]')).toBeNull();
  });

  // Cenário: sem schema ou com uma exportação em andamento.
  // Objetivo: o botão fica desativado e mostra o andamento do próprio formato.
  it('should disable the action when hasSchema is false or busyFormat is set', async () => {
    // Arrange
    const hostEl = fixture.nativeElement as HTMLElement;
    const jsonBtn = hostEl.querySelector<HTMLButtonElement>('button[data-action="json"]')!;

    // Act
    fixture.componentRef.setInput('hasSchema', false);
    await fixture.whenStable();
    const disabledWithoutSchema = jsonBtn.disabled;
    fixture.componentRef.setInput('hasSchema', true);
    fixture.componentRef.setInput('busyFormat', 'json');
    await fixture.whenStable();

    // Assert
    expect(disabledWithoutSchema).toBe(true);
    expect(jsonBtn.disabled).toBe(true);
    expect(jsonBtn.getAttribute('aria-busy')).toBe('true');
    expect(jsonBtn.querySelector('i')?.className).toContain('fa-spinner');
  });

  // Cenário: clique no botão de baixar.
  // Objetivo: emite o pedido de exportação JSON.
  it('should emit exportJson on click', () => {
    // Arrange
    const jsonSpy = jest.fn<void, []>();
    component.exportJson.subscribe(jsonSpy);

    // Act
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[data-action="json"]')
      ?.click();

    // Assert
    expect(jsonSpy).toHaveBeenCalledTimes(1);
  });
});
