import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { ChecklistSchema, OTHER_OPTION_VALUE } from '../../../../core/models';
import {
  buildGroup,
  buildSchema,
  fixtureUid,
} from '../../../../core/testing/checklist-schema.fixtures';
import { AccessibilityService, ChecklistCatalogService } from '../../../../core/services';
import { DynamicQuestionItemComponent } from '../../../../shared/components';
import { ChecklistDefaultsDraft } from '../../utils';
import {
  flattenSchemaItems,
  loadCompleteSchema,
} from '../../../../core/testing/complete-catalog.fixtures';
import { ChecklistDefaultsPanelComponent } from './checklist-defaults-panel.component';
import { ChecklistQuestionType, ChecklistVersionType } from '../../../../core/models/enums';

const SAFEWORD_UID = fixtureUid('question', 'item_safeword');
const MATERIALS_UID = fixtureUid('question', 'item_materials');
const ALLERGIES_UID = fixtureUid('question', 'item_allergies');
const OPT_RED = fixtureUid('option', 'opt_red');
const OPT_YELLOW = fixtureUid('option', 'opt_yellow');
const OPT_COTTON = fixtureUid('option', 'opt_cotton');
const OPT_HEMP = fixtureUid('option', 'opt_hemp');

function buildTestSchema(): ChecklistSchema {
  return buildSchema({
    groups: [
      buildGroup({
        id: 'grp_safety',
        order: 1,
        items: [
          {
            id: 'item_safeword',
            type: ChecklistQuestionType.SingleChoice,
            profileEligible: true,
            allowOtherOption: true,
            maxLength: 120,
            options: ['opt_red', 'opt_yellow'],
          },
          { id: 'item_not_eligible', type: ChecklistQuestionType.SingleChoice, options: ['opt_x'] },
          {
            id: 'item_allergies',
            type: ChecklistQuestionType.RestrictedText,
            profileEligible: true,
            maxLength: 300,
          },
        ],
      }),
      buildGroup({
        id: 'grp_bondage',
        order: 2,
        items: [
          { id: 'item_scale', type: ChecklistQuestionType.ScaleMatrix },
          {
            id: 'item_materials',
            type: ChecklistQuestionType.MultipleChoice,
            profileEligible: true,
            allowOtherOption: true,
            maxLength: 120,
            options: ['opt_cotton', 'opt_hemp'],
          },
        ],
      }),
    ],
  });
}

describe('ChecklistDefaultsPanelComponent', () => {
  let fixture: ComponentFixture<ChecklistDefaultsPanelComponent>;
  let emitted: ChecklistDefaultsDraft[];
  let speak: jest.Mock;
  let load: jest.Mock;
  let activate: jest.Mock;

  async function setup(schemaFactory: () => ReturnType<ChecklistCatalogService['load']>) {
    speak = jest.fn();
    load = jest.fn(schemaFactory);
    activate = jest.fn();
    await TestBed.configureTestingModule({
      imports: [ChecklistDefaultsPanelComponent],
      providers: [
        provideTranslateService({ lang: 'en-US', fallbackLang: 'en-US' }),
        {
          provide: ChecklistCatalogService,
          useValue: { load, activate, current: () => null },
        },
        { provide: AccessibilityService, useValue: { speak } },
      ],
    }).compileComponents();

    TestBed.inject(TranslateService).setTranslation('en-US', {
      profile: {
        checklistDefaults: {
          title: 'Default checklist answers',
          privacy: 'Part of your checklist; they appear in the shared link.',
          empty: 'Nothing to show.',
          clearButton: 'Clear default answers',
          clearAria: 'Clear all default answers',
        },
      },
    });
    TestBed.inject(TranslateService).use('en-US');

    emitted = [];
    fixture = TestBed.createComponent(ChecklistDefaultsPanelComponent);
    fixture.componentInstance.defaultsChange.subscribe((draft) => emitted.push(draft));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function items() {
    return fixture.debugElement.queryAll(By.directive(DynamicQuestionItemComponent));
  }

  function itemById(id: string) {
    return items().find((el) => el.componentInstance.item().id === id)!;
  }

  function clearButton(): HTMLButtonElement {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '[data-testid="checklist-defaults-clear"]',
    )!;
  }

  afterEach(() => {
    fixture?.destroy();
    TestBed.resetTestingModule();
    jest.restoreAllMocks();
  });

  // Cenário: catálogo com perguntas elegíveis e não elegíveis ao perfil, em dois grupos.
  // Objetivo: renderizar só as 3 elegíveis, na ordem do catálogo, e mostrar o aviso de privacidade.
  it('should render only profile eligible questions in catalog order', async () => {
    await setup(() => of(buildTestSchema()));

    const ids = items().map((el) => el.componentInstance.item().id);
    expect(ids).toEqual(['item_safeword', 'item_allergies', 'item_materials']);

    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[data-testid="checklist-defaults-privacy"]')?.textContent).toContain(
      'Part of your checklist; they appear in the shared link.',
    );
    expect(host.querySelector('[data-testid="checklist-defaults-empty"]')).toBeNull();
  });

  // Cenário: o painel abre com a edição Mínima ativa e a Completa traz uma pergunta elegível a mais.
  // Objetivo: carregar a Completa sem ativá-la, listar as 7 perguntas e converter a resposta da nova pelo catálogo carregado.
  it('should list the complete edition questions without touching the active catalog', async () => {
    const eligibleIds = [
      'item_a',
      'item_b',
      'item_c',
      'item_d',
      'item_e',
      'item_f',
      'item_safer_sex_barriers',
    ];
    const completeSchema = buildSchema({
      groups: [
        buildGroup({
          id: 'grp_complete',
          order: 1,
          items: eligibleIds.map((id) => ({
            id,
            type: ChecklistQuestionType.SingleChoice,
            profileEligible: true,
            options: ['opt_x', 'opt_y'],
          })),
        }),
      ],
    });
    await setup(() => of(completeSchema));
    fixture.componentRef.setInput('defaults', {
      [fixtureUid('question', 'item_safer_sex_barriers')]: {
        selectedOptionUid: fixtureUid('option', 'opt_y'),
      },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(items().map((el) => el.componentInstance.item().id)).toEqual(eligibleIds);
    expect(itemById('item_safer_sex_barriers').componentInstance.answer()).toEqual({
      selectedOption: 'opt_y',
    });
    expect(load).toHaveBeenCalledTimes(1);
    expect(load.mock.calls[0][0].versionType).toBe(ChecklistVersionType.Complete);
    expect(activate).not.toHaveBeenCalled();
  });

  // Cenário: catálogo real da Completa no painel de respostas padrão.
  // Objetivo: as perguntas convertidas aparecem como escolha única e a escolha vai ao perfil pelo UID da opção.
  it('should offer the converted questions of the real complete catalog', async () => {
    const schema = loadCompleteSchema();
    const photos = flattenSchemaItems(schema).find((item) => item.id === 'item_photos_videos')!;
    await setup(() => of(schema));

    const ids = items().map((el) => el.componentInstance.item().id);
    const chosen = photos.options![2];
    itemById(photos.id).triggerEventHandler('answerChange', { selectedOption: chosen.id });
    fixture.detectChanges();

    expect(ids).toHaveLength(
      flattenSchemaItems(schema).filter((item) => item.profileEligible).length,
    );
    expect(ids).toEqual(
      expect.arrayContaining([
        'item_photos_videos',
        'item_visible_marks',
        'item_real_names',
        'item_fantasy_vore',
      ]),
    );
    expect(emitted.at(-1)?.defaults[photos.questionUid]).toEqual({
      selectedOptionUid: chosen.optionUid,
    });
  });

  // Cenário: perfil salvo com defaults em UID (single, multiple com "Outro" e texto).
  // Objetivo: converter UID para o ID legado que o componente de pergunta usa.
  it('should convert saved option UIDs to legacy IDs for the question items', async () => {
    await setup(() => of(buildTestSchema()));

    fixture.componentRef.setInput('defaults', {
      [SAFEWORD_UID]: { selectedOptionUid: OPT_YELLOW },
      [MATERIALS_UID]: { selectedOptionUids: [OPT_HEMP, OTHER_OPTION_VALUE], otherText: 'Jute' },
      [ALLERGIES_UID]: { customText: 'Latex' },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(itemById('item_safeword').componentInstance.answer()).toEqual({
      selectedOption: 'opt_yellow',
    });
    expect(itemById('item_materials').componentInstance.answer()).toEqual({
      selectedOptions: ['opt_hemp', OTHER_OPTION_VALUE],
      otherText: 'Jute',
    });
    expect(itemById('item_allergies').componentInstance.answer()).toEqual({ customText: 'Latex' });
    expect(emitted).toEqual([]);
  });

  // Cenário: usuário escolhe opções e digita texto.
  // Objetivo: emitir o payload com UIDs de opção (nunca o ID legado) e `__other__` com texto.
  it('should emit the payload with option UIDs when the user answers', async () => {
    await setup(() => of(buildTestSchema()));

    itemById('item_safeword').triggerEventHandler('answerChange', { selectedOption: 'opt_red' });
    fixture.detectChanges();
    expect(emitted.at(-1)).toEqual({
      defaults: { [SAFEWORD_UID]: { selectedOptionUid: OPT_RED } },
      hasIncompleteOther: false,
    });

    itemById('item_materials').triggerEventHandler('answerChange', {
      selectedOptions: [OTHER_OPTION_VALUE, 'opt_hemp', 'opt_cotton'],
      otherText: '  Jute  ',
    });
    itemById('item_allergies').triggerEventHandler('answerChange', { customText: ' Latex ' });
    fixture.detectChanges();

    expect(emitted.at(-1)).toEqual({
      defaults: {
        [SAFEWORD_UID]: { selectedOptionUid: OPT_RED },
        [MATERIALS_UID]: {
          selectedOptionUids: [OPT_COTTON, OPT_HEMP, OTHER_OPTION_VALUE],
          otherText: 'Jute',
        },
        [ALLERGIES_UID]: { customText: 'Latex' },
      },
      hasIncompleteOther: false,
    });
    expect(JSON.stringify(emitted.at(-1))).not.toContain('opt_cotton');
  });

  // Cenário: "Outro" marcado sem texto e texto acima do limite do catálogo (120 e 300).
  // Objetivo: sinalizar "Outro" incompleto sem enviar a opção e truncar nos limites.
  it('should flag an incomplete other option and clamp texts to the catalog max length', async () => {
    await setup(() => of(buildTestSchema()));

    itemById('item_safeword').triggerEventHandler('answerChange', {
      selectedOption: OTHER_OPTION_VALUE,
      otherText: '',
    });
    fixture.detectChanges();
    expect(emitted.at(-1)).toEqual({ defaults: {}, hasIncompleteOther: true });

    itemById('item_safeword').triggerEventHandler('answerChange', {
      selectedOption: OTHER_OPTION_VALUE,
      otherText: 'x'.repeat(150),
    });
    itemById('item_allergies').triggerEventHandler('answerChange', {
      customText: 'y'.repeat(400),
    });
    fixture.detectChanges();

    const { defaults } = emitted.at(-1)!;
    expect(defaults[SAFEWORD_UID].otherText).toHaveLength(120);
    expect(defaults[SAFEWORD_UID].selectedOptionUid).toBe(OTHER_OPTION_VALUE);
    expect(defaults[ALLERGIES_UID].customText).toHaveLength(300);
  });

  // Cenário: perfil com defaults e clique em "Limpar respostas padrão".
  // Objetivo: emitir `{}` (limpa no PUT), esvaziar as respostas e desabilitar o botão.
  it('should emit an empty object when clearing default answers', async () => {
    await setup(() => of(buildTestSchema()));
    fixture.componentRef.setInput('defaults', {
      [SAFEWORD_UID]: { selectedOptionUid: OPT_RED },
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(clearButton().disabled).toBe(false);
    expect(clearButton().getAttribute('aria-label')).toBe('Clear all default answers');
    expect(clearButton().getAttribute('title')).toBe('Clear default answers');

    clearButton().click();
    fixture.detectChanges();

    expect(emitted).toEqual([{ defaults: {}, hasIncompleteOther: false }]);
    expect(itemById('item_safeword').componentInstance.answer()).toBeUndefined();
    expect(clearButton().disabled).toBe(true);
  });

  // Cenário: leitura em voz alta de uma pergunta do painel.
  // Objetivo: falar apenas o rótulo e a ajuda, nunca a resposta (dado sensível).
  it('should read only the question text aloud', async () => {
    await setup(() => of(buildTestSchema()));
    fixture.componentRef.setInput('defaults', { [ALLERGIES_UID]: { customText: 'Latex' } });
    await fixture.whenStable();

    itemById('item_allergies').triggerEventHandler('readAloud');

    expect(speak).toHaveBeenCalledTimes(1);
    expect(speak.mock.calls[0][0]).toBe('item_allergies');
    expect(speak.mock.calls[0][0]).not.toContain('Latex');
  });

  // Cenário: catálogo indisponível.
  // Objetivo: mostrar o estado vazio sem perguntas nem botão de limpar.
  it('should show the empty state when the catalog fails to load', async () => {
    await setup(() => throwError(() => new Error('catalog down')));

    const host = fixture.nativeElement as HTMLElement;
    expect(items()).toHaveLength(0);
    expect(host.querySelector('[data-testid="checklist-defaults-empty"]')?.textContent).toContain(
      'Nothing to show.',
    );
    expect(clearButton()).toBeNull();
  });

  // Cenário: privacidade (LGPD) durante a edição.
  // Objetivo: editar defaults não escreve em localStorage/sessionStorage nem no console.
  it('should not persist or log default answers while editing', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    const consoleSpies = [
      jest.spyOn(console, 'log').mockImplementation(() => undefined),
      jest.spyOn(console, 'warn').mockImplementation(() => undefined),
      jest.spyOn(console, 'error').mockImplementation(() => undefined),
    ];
    await setup(() => of(buildTestSchema()));

    itemById('item_allergies').triggerEventHandler('answerChange', { customText: 'Latex' });
    fixture.detectChanges();

    expect(setItem).not.toHaveBeenCalled();
    for (const spy of consoleSpies) {
      expect(spy).not.toHaveBeenCalled();
    }
  });

  // Cenário: rótulos em ordem inversa à do catálogo, depois trocados por outro idioma.
  // Objetivo: só as perguntas de cada grupo entram em ordem alfabética; os grupos ficam na ordem do catálogo.
  it('should order only the questions inside each group by label', async () => {
    // Arrange
    await setup(() => of(buildTestSchema()));
    const translate = TestBed.inject(TranslateService);
    const labels = (safeword: string, allergies: string) => ({
      items: {
        item_safeword: { label: safeword },
        item_allergies: { label: allergies },
        item_materials: { label: 'Aaa' },
      },
    });
    const rendered = (): string[] =>
      items().map(
        (element) => (element.componentInstance as DynamicQuestionItemComponent).item().id,
      );

    // Act
    translate.setTranslation('en-US', labels('Zulu', 'Alpha'), true);
    await fixture.whenStable();
    const reordered = rendered();
    translate.setTranslation('en-US', labels('Alpha', 'Zulu'), true);
    await fixture.whenStable();

    // Assert
    expect(reordered).toEqual(['item_allergies', 'item_safeword', 'item_materials']);
    expect(rendered()).toEqual(['item_safeword', 'item_allergies', 'item_materials']);
  });
});
