import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistProgressBarComponent } from './checklist-progress-bar.component';

describe('ChecklistProgressBarComponent', () => {
  let fixture: ComponentFixture<ChecklistProgressBarComponent>;
  let component: ChecklistProgressBarComponent;

  const setBaseInputs = async (overrides?: {
    answeredCount?: number;
    totalCount?: number;
    progressPercentage?: number;
    autosaveText?: string;
    isAutosaving?: boolean;
    hasUnsavedChanges?: boolean;
    autosaveEnabled?: boolean;
    isOnlineAutosave?: boolean;
  }): Promise<void> => {
    fixture.componentRef.setInput('answeredCount', overrides?.answeredCount ?? 0);
    fixture.componentRef.setInput('totalCount', overrides?.totalCount ?? 10);
    fixture.componentRef.setInput('progressPercentage', overrides?.progressPercentage ?? 0);
    if (overrides?.autosaveText !== undefined) {
      fixture.componentRef.setInput('autosaveText', overrides.autosaveText);
    }
    if (overrides?.isAutosaving !== undefined) {
      fixture.componentRef.setInput('isAutosaving', overrides.isAutosaving);
    }
    if (overrides?.hasUnsavedChanges !== undefined) {
      fixture.componentRef.setInput('hasUnsavedChanges', overrides.hasUnsavedChanges);
    }
    if (overrides?.autosaveEnabled !== undefined) {
      fixture.componentRef.setInput('autosaveEnabled', overrides.autosaveEnabled);
    }
    if (overrides?.isOnlineAutosave !== undefined) {
      fixture.componentRef.setInput('isOnlineAutosave', overrides.isOnlineAutosave);
    }
    await fixture.whenStable();
  };

  const expandProgress = async (): Promise<void> => {
    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__expand-hint')?.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistProgressBarComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistProgressBarComponent);
    component = fixture.componentInstance;
    await setBaseInputs();
  });

  it('should render progress indicator with answeredCount, totalCount, percentage, and label', async () => {
    await setBaseInputs({ answeredCount: 5, totalCount: 20, progressPercentage: 25 });

    const hostEl = fixture.nativeElement as HTMLElement;
    const progress = hostEl.querySelector('app-progress-indicator');
    expect(progress).not.toBeNull();
    expect(progress?.textContent).toContain('Progresso');
    expect(progress?.textContent).toContain('5 / 20 (25%)');
  });

  it('should render the clear button after Export, disable it without answers, and emit clearAll', async () => {
    // Arrange
    await expandProgress();
    const clearSpy = jest.fn<void, []>();
    component.clearAll.subscribe(clearSpy);
    const hostEl = fixture.nativeElement as HTMLElement;
    const clearBtn = hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__clear-btn')!;
    const exportBtn = hostEl.querySelector('.checklist-progress-bar__export-btn')!;

    // Assert
    expect(clearBtn.textContent).toContain('Apagar preenchimento');
    expect(clearBtn.previousElementSibling).toBe(exportBtn);
    expect(clearBtn.disabled).toBe(true);

    // Act
    fixture.componentRef.setInput('hasAnswers', true);
    await fixture.whenStable();
    clearBtn.click();

    // Assert
    expect(clearBtn.disabled).toBe(false);
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });

  it('should disable Save button when clean, enable green button when dirty, show spinner while saving, and emit saveNow', async () => {
    await expandProgress();
    await setBaseInputs({
      autosaveText: 'Salvo às 21:28',
      hasUnsavedChanges: false,
      isAutosaving: false,
    });
    const saveSpy = jest.fn<void, []>();
    component.saveNow.subscribe(saveSpy);

    const hostEl = fixture.nativeElement as HTMLElement;
    const saveBtn = hostEl.querySelector<HTMLButtonElement>('.checklist-progress-bar__save-btn')!;
    expect(saveBtn.textContent).toContain('Salvar');
    expect(saveBtn.disabled).toBe(true);
    expect(saveBtn.classList.contains('checklist-progress-bar__save-btn--dirty')).toBe(false);

    await setBaseInputs({
      autosaveText: 'Salvo às 21:28',
      hasUnsavedChanges: true,
      isAutosaving: false,
    });
    expect(saveBtn.disabled).toBe(false);
    expect(saveBtn.classList.contains('checklist-progress-bar__save-btn--dirty')).toBe(true);

    saveBtn.click();
    await fixture.whenStable();
    expect(saveSpy).toHaveBeenCalledTimes(1);

    await setBaseInputs({
      hasUnsavedChanges: true,
      isAutosaving: true,
    });
    expect(saveBtn.disabled).toBe(true);
    expect(saveBtn.querySelector('i.fa-spinner.fa-spin')).not.toBeNull();
  });

  it('should gate Export button until checklist is complete, turn green when ready, and emit goToExport', async () => {
    await expandProgress();
    await setBaseInputs({ answeredCount: 1, totalCount: 2 });
    const exportSpy = jest.fn<void, []>();
    component.goToExport.subscribe(exportSpy);

    const hostEl = fixture.nativeElement as HTMLElement;
    const exportBtn = hostEl.querySelector<HTMLButtonElement>(
      '.checklist-progress-bar__export-btn',
    )!;
    expect(exportBtn.disabled).toBe(true);
    expect(exportBtn.classList.contains('checklist-progress-bar__export-btn--ready')).toBe(false);

    await setBaseInputs({ answeredCount: 2, totalCount: 2 });
    expect(exportBtn.disabled).toBe(false);
    expect(exportBtn.classList.contains('checklist-progress-bar__export-btn--ready')).toBe(true);

    exportBtn.click();
    await fixture.whenStable();
    expect(exportSpy).toHaveBeenCalledTimes(1);
  });

  it('should emit autosaveEnabledChange on toggle and display autosaveText in status pill', async () => {
    await expandProgress();
    await setBaseInputs({ autosaveText: 'Salvo às 13:05', autosaveEnabled: true });
    const toggleSpy = jest.fn<void, [boolean]>();
    component.autosaveEnabledChange.subscribe(toggleSpy);

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelector('.checklist-progress-bar__save-meta')?.textContent).toContain(
      'Salvo às 13:05',
    );

    const toggleBtn = hostEl.querySelector<HTMLButtonElement>(
      '.checklist-progress-bar__autosave-toggle button[role="switch"]',
    );
    expect(toggleBtn).not.toBeNull();

    toggleBtn!.click();
    await fixture.whenStable();
    expect(toggleSpy).toHaveBeenCalledWith(false);
  });

  it('should start collapsed and expand details via right-aligned expand hint', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const sectionEl = hostEl.querySelector('section.checklist-progress-bar')!;
    const expandHint = hostEl.querySelector<HTMLButtonElement>(
      '.checklist-progress-bar__expand-hint',
    )!;
    const details = hostEl.querySelector<HTMLElement>('.checklist-progress-bar__details')!;

    expect(expandHint).not.toBeNull();
    expect(expandHint.textContent).toContain('Expandir detalhes do progresso');
    expect(expandHint.getAttribute('aria-pressed')).toBe('true');
    expect(expandHint.getAttribute('aria-expanded')).toBe('false');
    expect(expandHint.querySelector('i.fa-angles-down')).not.toBeNull();
    expect(sectionEl.classList.contains('checklist-progress-bar--compact')).toBe(true);
    expect(details.hidden).toBe(true);

    expandHint.click();
    await fixture.whenStable();

    expect(expandHint.textContent).toContain('Ocultar detalhes do progresso');
    expect(expandHint.getAttribute('aria-pressed')).toBe('false');
    expect(expandHint.getAttribute('aria-expanded')).toBe('true');
    expect(expandHint.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(sectionEl.classList.contains('checklist-progress-bar--compact')).toBe(false);
    expect(details.hidden).toBe(false);
    expect(hostEl.querySelector('.checklist-progress-bar__save-btn')).not.toBeNull();

    expandHint.click();
    await fixture.whenStable();

    expect(expandHint.getAttribute('aria-pressed')).toBe('true');
    expect(expandHint.querySelector('i.fa-angles-down')).not.toBeNull();
    expect(details.hidden).toBe(true);
  });

  it('should keep exactly one toggle switch and one Save button and show fa-cloud icon in online autosave mode', async () => {
    await expandProgress();
    await setBaseInputs({
      isOnlineAutosave: true,
      autosaveText: 'Salvo on-line às 20:15',
    });
    fixture.componentRef.setInput('labels', {
      progressLabel: 'Progresso',
      saveButton: 'Salvar',
      saveNowTooltip: 'Salvar agora (on-line)',
      exportButton: 'Exportar',
      autosaveToggleLabel: 'Salvamento automático (on-line)',
    });
    await fixture.whenStable();

    const hostEl = fixture.nativeElement as HTMLElement;
    expect(hostEl.querySelectorAll('mat-slide-toggle')).toHaveLength(1);
    expect(hostEl.querySelectorAll('.checklist-progress-bar__save-btn')).toHaveLength(1);
    expect(hostEl.querySelector('.checklist-progress-bar__autosave-toggle')?.textContent).toContain(
      'Salvamento automático (on-line)',
    );
    expect(hostEl.querySelector('.checklist-progress-bar__save-meta i.fa-cloud')).not.toBeNull();
    expect(hostEl.querySelector('.checklist-progress-bar__save-meta i.fa-lock')).toBeNull();
  });

  it('should toggle once when the header area is clicked and once when the button is clicked', async () => {
    // Cenário: clique na área do título e depois no botão de expandir/ocultar.
    // Objetivo: cada clique alterna exatamente uma vez (sem duplo toggle) e aria-expanded acompanha.
    const header = fixture.nativeElement.querySelector(
      '.checklist-progress-bar__progress',
    ) as HTMLElement;
    const toggle = fixture.nativeElement.querySelector(
      '.checklist-progress-bar__expand-hint',
    ) as HTMLButtonElement;
    const body = fixture.nativeElement.querySelector(
      '.checklist-progress-bar__details',
    ) as HTMLElement;
    const initiallyHidden = body.hidden;

    header.click();
    await fixture.whenStable();
    expect(body.hidden).toBe(!initiallyHidden);
    expect(toggle.getAttribute('aria-expanded')).toBe(String(initiallyHidden));

    toggle.click();
    await fixture.whenStable();
    expect(body.hidden).toBe(initiallyHidden);
    expect(toggle.getAttribute('aria-expanded')).toBe(String(!initiallyHidden));
  });

  it('should reflect the header toggle in compact mode state', async () => {
    // Cenário: clique na área do cabeçalho de progresso.
    // Objetivo: o modo compacto é desligado e aria-pressed/aria-expanded acompanham.
    const header = fixture.nativeElement.querySelector(
      '.checklist-progress-bar__progress',
    ) as HTMLElement;
    const toggle = fixture.nativeElement.querySelector(
      '.checklist-progress-bar__expand-hint',
    ) as HTMLElement;
    const root = fixture.nativeElement.querySelector('.checklist-progress-bar') as HTMLElement;
    expect(root.classList.contains('checklist-progress-bar--compact')).toBe(true);

    header.click();
    await fixture.whenStable();

    expect(root.classList.contains('checklist-progress-bar--compact')).toBe(false);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
  });

  // Cenário: salvamento automático ligado e depois desligado, com um próximo salvamento agendado.
  // Objetivo: a contagem fica junto do botão, fora da região viva, e some ao desligar; "Salvo às" não muda.
  it('should show the countdown beside the toggle only while autosave is enabled', async () => {
    // Arrange
    await expandProgress();
    const hostEl = fixture.nativeElement as HTMLElement;
    const countdownSelector =
      '.checklist-progress-bar__autosave-switch app-autosave-countdown .autosave-countdown';

    // Act
    fixture.componentRef.setInput('nextAutosaveAt', Date.now() + 42_000);
    await setBaseInputs({ autosaveEnabled: true, autosaveText: 'Salvo às 13:05' });

    // Assert
    expect(hostEl.querySelector(countdownSelector)?.textContent?.trim()).toMatch(/^0:4[12]$/);
    expect(hostEl.querySelector('[role="status"] app-autosave-countdown')).toBeNull();
    expect(hostEl.querySelector('.checklist-progress-bar__save-meta')?.textContent?.trim()).toBe(
      'Salvo às 13:05',
    );

    // Act
    await setBaseInputs({ autosaveEnabled: false });

    // Assert
    expect(hostEl.querySelector('app-autosave-countdown')).toBeNull();
  });
});
