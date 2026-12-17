import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';
import { resolveLoadingTaglineKeys } from './loading-taglines.config';
import {
  MASCOT_MESSAGE_KEYS,
  MASCOT_MESSAGE_RANDOM,
  MascotEasterEggService,
  resolveMascotMessageKeys,
} from './mascot-easter-egg.service';

const FIXED_NOW = new Date(2026, 4, 12);

describe('MascotEasterEggService', () => {
  let random: number;
  let dateKeys: string[];
  let service: MascotEasterEggService;

  beforeEach(() => {
    random = 0;
    dateKeys = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: MASCOT_MESSAGE_RANDOM, useValue: () => random },
        { provide: I18nService, useValue: { uiKeysMatching: () => dateKeys } },
        { provide: LOADING_TAGLINE_CLOCK, useValue: () => FIXED_NOW },
      ],
    });
    service = TestBed.inject(MascotEasterEggService);
  });

  afterEach(() => jest.restoreAllMocks());

  // Cenário: serviço recém-criado.
  // Objetivo: overlay começa fechado.
  it('should start hidden', () => {
    expect(service.visible()).toBe(false);
  });

  // Cenário: abrir e fechar.
  // Objetivo: visible acompanha open/close.
  it('should toggle visibility on open and close', () => {
    service.open();
    expect(service.visible()).toBe(true);

    service.close();
    expect(service.visible()).toBe(false);
  });

  // Cenário: pool do mascote numa data fixa.
  // Objetivo: mensagens próprias seguidas das frases do loading da temporada, sem chave de título.
  it('should combine mascot messages with the loading taglines of the current season', () => {
    const keys = resolveMascotMessageKeys(FIXED_NOW);

    expect(keys).toEqual([...MASCOT_MESSAGE_KEYS, ...resolveLoadingTaglineKeys(FIXED_NOW)]);
    expect(keys.length).toBeGreaterThan(MASCOT_MESSAGE_KEYS.length);
    expect(keys).not.toContain('loadingGeneric');
  });

  // Cenário: token de random determinístico.
  // Objetivo: cada valor sorteia a chave esperada do pool combinado, inclusive o limite superior.
  it('should pick the message deterministically from the random token', () => {
    const keys = resolveMascotMessageKeys(FIXED_NOW);

    random = 0;
    service.open();
    expect(service.messageKey()).toBe(keys[0]);

    random = 0.99;
    service.open();
    expect(service.messageKey()).toBe(keys[keys.length - 1]);

    random = 1;
    service.open();
    expect(service.messageKey()).toBe(keys[keys.length - 1]);
  });

  // Cenário: gatilho informado na abertura.
  // Objetivo: o foco volta para ele ao fechar.
  it('should return focus to the trigger on close', () => {
    const trigger = document.createElement('button');
    document.body.appendChild(trigger);

    service.open(trigger);
    service.close();

    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  // Cenário: chave de data do dia disponível no i18n.
  // Objetivo: o pool do mascote soma as mensagens próprias às frases da data.
  it('should include date keys in the mascot pool', () => {
    dateKeys = ['loadingTaglineDate20260512'];
    service.open();

    expect(resolveMascotMessageKeys(FIXED_NOW, dateKeys)).toEqual([
      ...MASCOT_MESSAGE_KEYS,
      'loadingTaglineDate20260512',
    ]);
    random = 0.99;
    service.open();
    expect(service.messageKey()).toBe('loadingTaglineDate20260512');
  });
});
