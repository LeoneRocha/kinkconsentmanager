import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ChecklistOptOutType } from '../../../core/models/enums';
import { TEST_OPT_OUT_LABELS } from '../../../core/testing/opt-out-labels.fixtures';
import { OptOutChoicesComponent } from './opt-out-choices.component';

describe('OptOutChoicesComponent', () => {
  let fixture: ComponentFixture<OptOutChoicesComponent>;
  let emitted: (ChecklistOptOutType | undefined)[];

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const boxes = (): HTMLInputElement[] =>
    Array.from(host().querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [OptOutChoicesComponent] }).compileComponents();
    fixture = TestBed.createComponent(OptOutChoicesComponent);
    fixture.componentRef.setInput('labels', TEST_OPT_OUT_LABELS);
    emitted = [];
    fixture.componentInstance.selectedChange.subscribe((value) => emitted.push(value));
    await fixture.whenStable();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    fixture.destroy();
  });

  // Cenário: bloco renderizado sem marcação.
  // Objetivo: grupo nomeado e descrito, com as duas opções com title.
  it('should expose an accessible group with both options', () => {
    // Act
    const group = host().querySelector('[role="group"]')!;
    const byId = (attribute: string): string =>
      host()
        .querySelector(`#${group.getAttribute(attribute)}`)!
        .textContent!.trim();

    // Assert
    expect(byId('aria-labelledby')).toBe(TEST_OPT_OUT_LABELS.groupLabel);
    expect(byId('aria-describedby')).toBe(TEST_OPT_OUT_LABELS.exclusiveHint);
    expect(
      Array.from(host().querySelectorAll('mat-checkbox')).map((box) => box.getAttribute('title')),
    ).toEqual([TEST_OPT_OUT_LABELS.notApplicable, TEST_OPT_OUT_LABELS.preferNot]);
  });

  // Cenário: "Não se aplica" (0) marcada.
  // Objetivo: o 0 marca a caixa; marcar a outra emite 1 e desmarcar emite undefined.
  it('should treat value 0 as selected and keep the options exclusive', async () => {
    // Arrange
    fixture.componentRef.setInput('selected', ChecklistOptOutType.NotApplicable);
    await fixture.whenStable();

    // Act
    const initiallyChecked = boxes().map((box) => box.checked);
    boxes()[1].click();
    boxes()[0].click();

    // Assert
    expect(initiallyChecked).toEqual([true, false]);
    expect(emitted).toEqual([ChecklistOptOutType.PreferNotToAnswer, undefined]);
  });
});
