import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistViewMode, ScaleOption } from '../../../../core/models';
import { ChecklistHeaderComponent } from './checklist-header.component';

const MOCK_SCALES: readonly ScaleOption[] = [
  {
    id: 'hard_limit',
    order: 1,
    color: '#D32F2F',
    contrastColor: '#FFFFFF',
    icon: 'fa-solid fa-ban',
  },
  {
    id: 'soft_limit',
    order: 2,
    color: '#F57C00',
    contrastColor: '#111827',
    icon: 'fa-solid fa-triangle-exclamation',
  },
  {
    id: 'curious',
    order: 3,
    color: '#FBC02D',
    contrastColor: '#111827',
    icon: 'fa-solid fa-circle-question',
  },
  {
    id: 'enjoy',
    order: 4,
    color: '#388E3C',
    contrastColor: '#FFFFFF',
    icon: 'fa-solid fa-circle-check',
  },
  {
    id: 'favorite',
    order: 5,
    color: '#7B1FA2',
    contrastColor: '#FFFFFF',
    icon: 'fa-solid fa-heart',
  },
];

const MOCK_SCALE_LABELS: Readonly<Record<string, string>> = {
  hard_limit: 'Hard Limit',
  soft_limit: 'Soft Limit',
  curious: 'Curious',
  enjoy: 'Enjoy',
  favorite: 'Favorite',
};

describe('ChecklistHeaderComponent', () => {
  let fixture: ComponentFixture<ChecklistHeaderComponent>;
  let component: ChecklistHeaderComponent;

  const setBaseInputs = async (overrides?: {
    viewMode?: ChecklistViewMode;
    onlyUnanswered?: boolean;
    hasAnswers?: boolean;
  }): Promise<void> => {
    fixture.componentRef.setInput('viewMode', overrides?.viewMode ?? 'stepper');
    fixture.componentRef.setInput('onlyUnanswered', overrides?.onlyUnanswered ?? false);
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('scaleLabels', MOCK_SCALE_LABELS);
    fixture.componentRef.setInput('hasAnswers', overrides?.hasAnswers ?? true);
    await fixture.whenStable();
  };

  const expandHeader = async (): Promise<void> => {
    const hostEl = fixture.nativeElement as HTMLElement;
    hostEl.querySelector<HTMLButtonElement>('.checklist-header__subtitle-toggle')?.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistHeaderComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistHeaderComponent);
    component = fixture.componentInstance;
    await setBaseInputs();
  });

  it('should start collapsed with subtitle visible and expand via the subtitle title click', async () => {
    const hostEl = fixture.nativeElement as HTMLElement;
    const headerEl = hostEl.querySelector('.checklist-header');
    const subtitleToggle = hostEl.querySelector<HTMLButtonElement>(
      '.checklist-header__subtitle-toggle',
    )!;

    expect(headerEl).not.toBeNull();
    expect(subtitleToggle).not.toBeNull();
    expect(subtitleToggle.getAttribute('aria-expanded')).toBe('false');
    expect(subtitleToggle.textContent).toContain(
      'Checklist de Limites, Práticas e Consentimento Consensual',
    );
    expect(subtitleToggle.textContent).toContain('Expandir detalhes e opções');
    expect(subtitleToggle.querySelector('i.fa-angles-down')).not.toBeNull();
    expect(headerEl?.classList.contains('checklist-header--collapsed')).toBe(true);
    expect(hostEl.querySelector('#checklist-header-body')).toBeNull();
    expect(hostEl.querySelector('.checklist-header__toggle-btn')).toBeNull();
    expect(hostEl.querySelector('mat-expansion-panel')).toBeNull();
    expect(hostEl.querySelector('app-legend-bar')).toBeNull();
    expect(hostEl.querySelector('.checklist-header__search-input')).toBeNull();
    expect(hostEl.querySelector('.checklist-header__lang-select')).toBeNull();
    expect(hostEl.querySelector('.checklist-header__save-btn')).toBeNull();
    expect(hostEl.querySelector('.checklist-header__export-btn')).toBeNull();
    expect(hostEl.querySelector('.checklist-header__autosave-toggle')).toBeNull();

    subtitleToggle.click();
    await fixture.whenStable();

    expect(subtitleToggle.getAttribute('aria-expanded')).toBe('true');
    expect(subtitleToggle.textContent).toContain('Ocultar detalhes');
    expect(subtitleToggle.querySelector('i.fa-angles-up')).not.toBeNull();
    expect(headerEl?.classList.contains('checklist-header--collapsed')).toBe(false);
    expect(hostEl.querySelector('#checklist-header-body')).not.toBeNull();
    expect(hostEl.querySelector('.checklist-header__subtitle')?.textContent).toContain(
      'Checklist de Limites, Práticas e Consentimento Consensual',
    );

    subtitleToggle.click();
    await fixture.whenStable();

    expect(subtitleToggle.getAttribute('aria-expanded')).toBe('false');
    expect(subtitleToggle.querySelector('i.fa-angles-down')).not.toBeNull();
    expect(headerEl?.classList.contains('checklist-header--collapsed')).toBe(true);
    expect(hostEl.querySelector('#checklist-header-body')).toBeNull();
    expect(hostEl.querySelector('.checklist-header__subtitle')).not.toBeNull();
  });

  it('should emit viewModeChange when switching across quick_fill, stepper, classic, and full modes', async () => {
    await expandHeader();
    const emitted: ChecklistViewMode[] = [];
    component.viewModeChange.subscribe((mode) => emitted.push(mode));

    const hostEl = fixture.nativeElement as HTMLElement;
    const modeButtons = hostEl.querySelectorAll<HTMLElement>(
      '.checklist-header__mode-select mat-button-toggle button',
    );
    expect(modeButtons).toHaveLength(4);

    modeButtons[0].click();
    modeButtons[1].click();
    modeButtons[2].click();
    modeButtons[3].click();
    await fixture.whenStable();

    expect(emitted).toEqual(['quick_fill', 'stepper', 'classic', 'full']);
  });

  it('should emit onlyUnansweredChange when toggling the filter switch', async () => {
    await expandHeader();
    const emitted: boolean[] = [];
    component.onlyUnansweredChange.subscribe((enabled) => emitted.push(enabled));

    const hostEl = fixture.nativeElement as HTMLElement;
    const toggleBtn = hostEl.querySelector<HTMLButtonElement>(
      '#only-unanswered-toggle button[role="switch"]',
    );
    expect(toggleBtn).not.toBeNull();

    toggleBtn!.click();
    await fixture.whenStable();

    expect(emitted).toEqual([true]);
  });

  it('should emit clearAll when clear button is clicked and disable it when hasAnswers is false', async () => {
    await expandHeader();
    const clearAllSpy = jest.fn<void, []>();
    component.clearAll.subscribe(clearAllSpy);

    const hostEl = fixture.nativeElement as HTMLElement;
    const clearBtn = hostEl.querySelector<HTMLButtonElement>('.checklist-header__clear-btn')!;
    expect(clearBtn.disabled).toBe(false);

    clearBtn.click();
    await fixture.whenStable();
    expect(clearAllSpy).toHaveBeenCalledTimes(1);

    await setBaseInputs({ hasAnswers: false });
    expect(clearBtn.disabled).toBe(true);
  });
});
