import { TEST_OPT_OUT_LABELS } from '../../../../core/testing/opt-out-labels.fixtures';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  GroupDefinition,
  ItemResponseValue,
  ResolvedPreviewTexts,
  ScaleOption,
} from '../../../../core/models';
import { buildGroup } from '../../../../core/testing/checklist-schema.fixtures';
import { ChecklistStepRailComponent } from './checklist-step-rail.component';
import { DEFAULT_CHECKLIST_STEPPER_LABELS } from './checklist-stepper.component';
import {
  ChecklistQuestionType,
  ChecklistReviewStatusType,
  ChecklistRolePairType,
  ChecklistScaleLevelType,
} from '../../../../core/models/enums';

const MOCK_SCALES: readonly ScaleOption[] = [
  {
    id: ChecklistScaleLevelType.Enjoy,
    order: 1,
    color: '#388E3C',
    contrastColor: '#FFFFFF',
    icon: 'pi pi-thumbs-up',
  },
];

const MOCK_GROUPS: readonly GroupDefinition[] = [
  buildGroup({
    id: 'grp_safety',
    order: 1,
    defaultDualRole: false,
    rolePairId: ChecklistRolePairType.General,
    items: [
      { id: 'item_safeword', type: ChecklistQuestionType.SingleChoice, options: ['opt_traffic'] },
    ],
  }),
  buildGroup({
    id: 'grp_bondage',
    order: 2,
    defaultDualRole: true,
    rolePairId: ChecklistRolePairType.GivingReceiving,
    items: [{ id: 'item_rope', type: ChecklistQuestionType.ScaleMatrix, dualRole: true }],
  }),
];

const MOCK_TEXTS: ResolvedPreviewTexts = {
  title: 'Kink Consent Manager',
  schemaVersionLabel: 'Schema Version',
  generatedAtLabel: 'Generated at',
  generatedAtValue: '2026-11-22',
  notAnsweredLabel: 'Not answered',
  otherLabel: 'Other',
  optOutLabels: TEST_OPT_OUT_LABELS,
  scales: { enjoy: 'Enjoy' },
  roles: {
    general: { primary: 'General' },
    giving_receiving: { primary: 'Giving', secondary: 'Receiving' },
  },
  groups: {
    grp_safety: { title: 'Safety & Health', description: 'Safewords and care.' },
    grp_bondage: { title: 'Bondage', description: 'Restraints and ropes.' },
  },
  items: {
    item_safeword: { label: 'Safeword System' },
    item_rope: { label: 'Rope Bondage' },
  },
  options: { opt_traffic: 'Traffic Light' },
};

describe('ChecklistStepRailComponent', () => {
  let fixture: ComponentFixture<ChecklistStepRailComponent>;

  const setInputs = async (answers: Readonly<Record<string, ItemResponseValue>>): Promise<void> => {
    fixture.componentRef.setInput('groups', MOCK_GROUPS);
    fixture.componentRef.setInput('scales', MOCK_SCALES);
    fixture.componentRef.setInput('answers', answers);
    fixture.componentRef.setInput('activeStep', 0);
    fixture.componentRef.setInput('texts', MOCK_TEXTS);
    fixture.componentRef.setInput('labels', DEFAULT_CHECKLIST_STEPPER_LABELS);
    await fixture.whenStable();
  };

  const stepButtons = (): HTMLButtonElement[] =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.stepper__step-btn',
      ),
    );

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChecklistStepRailComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ChecklistStepRailComponent);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Cenário: o grupo atual só tem resposta pré-preenchida do perfil.
  // Objetivo: o próximo passo fica sem cadeado, mas o contador do grupo não sobe.
  it('should unlock the next step and keep the counter at zero when the current group is only prefilled', async () => {
    await setInputs({
      item_safeword: {
        selectedOption: 'opt_traffic',
        reviewStatus: ChecklistReviewStatusType.Prefilled,
      },
    });

    const buttons = stepButtons();

    expect(buttons[1].classList).not.toContain('stepper__step-btn--locked');
    expect(buttons[0].querySelector('.stepper__step-count')?.textContent?.trim()).toBe('0/1');
  });

  // Cenário: o grupo atual não tem nenhuma resposta.
  // Objetivo: o próximo passo continua bloqueado com cadeado.
  it('should keep the next step locked when the current group is empty', async () => {
    await setInputs({});

    expect(stepButtons()[1].classList).toContain('stepper__step-btn--locked');
  });

  // Cenário: o grupo atual tem resposta realmente dada pelo usuário.
  // Objetivo: o próximo passo é liberado e o contador sobe.
  it('should unlock the next step and count the item when the current group is answered', async () => {
    await setInputs({ item_safeword: { selectedOption: 'opt_traffic' } });

    const buttons = stepButtons();

    expect(buttons[1].classList).not.toContain('stepper__step-btn--locked');
    expect(buttons[0].querySelector('.stepper__step-count')?.textContent?.trim()).toBe('1/1');
  });
});
