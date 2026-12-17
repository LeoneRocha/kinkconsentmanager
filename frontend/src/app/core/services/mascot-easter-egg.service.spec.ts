import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';
import { resolveLoadingTaglineKeys } from './loading-taglines.config';
import { StorageService } from './storage.service';
import { MASCOT_MESSAGE_BAG_STORAGE_KEY, TaglineBagState } from './loading-taglines.config';
import {
  MASCOT_FIGURE_LAST_STORAGE_KEY,
  MASCOT_FIGURE_RANDOM,
  MASCOT_MESSAGE_KEYS,
  MASCOT_MESSAGE_RANDOM,
  MascotEasterEggService,
  resolveMascotMessageKeys,
} from './mascot-easter-egg.service';

const FIXED_NOW = new Date(2026, 4, 12);

describe('MascotEasterEggService', () => {
  let random: number;
  let figureRandom: number;
  let dateKeys: string[];
  let service: MascotEasterEggService;

  const createService = (): MascotEasterEggService => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: MASCOT_MESSAGE_RANDOM, useValue: () => random },
        { provide: MASCOT_FIGURE_RANDOM, useValue: () => figureRandom },
        { provide: I18nService, useValue: { uiKeysMatching: () => dateKeys } },
        { provide: LOADING_TAGLINE_CLOCK, useValue: () => FIXED_NOW },
      ],
    });
    return TestBed.inject(MascotEasterEggService);
  };

  beforeEach(() => {
    localStorage.clear();
    random = 0;
    figureRandom = 0;
    dateKeys = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: MASCOT_MESSAGE_RANDOM, useValue: () => random },
        { provide: MASCOT_FIGURE_RANDOM, useValue: () => figureRandom },
        { provide: I18nService, useValue: { uiKeysMatching: () => dateKeys } },
        { provide: LOADING_TAGLINE_CLOCK, useValue: () => FIXED_NOW },
      ],
    });
    service = TestBed.inject(MascotEasterEggService);
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
  });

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

    // Último sorteado = keys[last]; com random 1 sobra o penúltimo (a última é excluída).
    random = 1;
    service.open();
    expect(service.messageKey()).toBe(keys[keys.length - 2]);
  });

  // Cenário: duas aberturas seguidas com random fixo em 0.
  // Objetivo: a segunda mensagem difere da primeira.
  it('should not repeat the last message on consecutive opens', () => {
    service.open();
    const first = service.messageKey();
    service.open();
    expect(service.messageKey()).not.toBe(first);
  });

  // Cenário: abertura concluída.
  // Objetivo: gravar o estado do ciclo (mostradas e última) no storage.
  it('should persist the bag state in storage', () => {
    service.open();
    expect(
      TestBed.inject(StorageService).getLocal<TaglineBagState>(MASCOT_MESSAGE_BAG_STORAGE_KEY),
    ).toEqual({ shown: [service.messageKey()], last: service.messageKey() });
  });

  // Cenário: abrir o mascote tantas vezes quanto o tamanho do pool.
  // Objetivo: mostrar todas as mensagens uma vez antes de repetir.
  it('should show every message once before repeating', () => {
    const poolSize = resolveMascotMessageKeys(FIXED_NOW).length;
    const seen = new Set<string>();
    for (let i = 0; i < poolSize; i++) {
      service.open();
      seen.add(service.messageKey());
    }
    expect(seen.size).toBe(poolSize);
  });

  // Cenário: "recarregamento" (nova instância) com valor gravado.
  // Objetivo: a nova instância não repete a última mensagem.
  it('should read the stored message after a reload', () => {
    service.open();
    const first = service.messageKey();
    const reloaded = createService();
    reloaded.open();
    expect(reloaded.messageKey()).not.toBe(first);
  });

  // Cenário: storage que lança erro.
  // Objetivo: abrir normalmente sem filtro.
  it('should not break when storage throws', () => {
    const storage = TestBed.inject(StorageService);
    jest.spyOn(storage, 'getLocal').mockImplementation(() => {
      throw new Error('blocked');
    });
    jest.spyOn(storage, 'setLocal').mockImplementation(() => {
      throw new Error('blocked');
    });
    service.open();
    expect(service.messageKey()).toBe(MASCOT_MESSAGE_KEYS[0]);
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
  // Cenário: sorteio da arma com random abaixo de 0,5.
  // Objetivo: o mascote abre com o chicote.
  it('should open with the whip when the figure draw is below one half', () => {
    // Arrange
    figureRandom = 0.49;

    // Act
    service.open();

    // Assert
    expect(service.figureVariant()).toBe('whip');
  });

  // Cenário: sorteio da arma com random a partir de 0,5.
  // Objetivo: o mascote abre com o tridente.
  it('should open with the trident when the figure draw is one half or more', () => {
    // Arrange
    figureRandom = 0.5;

    // Act
    service.open();

    // Assert
    expect(service.figureVariant()).toBe('trident');
  });

  // Cenário: duas aberturas seguidas com o mesmo sorteio.
  // Objetivo: a segunda abertura mostra a outra arma, nunca a mesma da anterior.
  it('should show the other figure on the next open even with the same draw', () => {
    // Arrange
    figureRandom = 0.9;
    service.open();
    service.close();
    const first = service.figureVariant();

    // Act
    service.open();

    // Assert
    expect(first).toBe('trident');
    expect(service.figureVariant()).toBe('whip');
  });

  // Cenário: reload da página depois de ver o tridente (última arma no localStorage).
  // Objetivo: a primeira abertura após o reload mostra o chicote, sem sortear.
  it('should remember the last figure across reloads', () => {
    // Arrange
    localStorage.clear();
    TestBed.inject(StorageService).setLocal(MASCOT_FIGURE_LAST_STORAGE_KEY, 'trident');
    figureRandom = 0.9;

    // Act
    service.open();

    // Assert
    expect(service.figureVariant()).toBe('whip');
    expect(TestBed.inject(StorageService).getLocal(MASCOT_FIGURE_LAST_STORAGE_KEY)).toBe('whip');
  });

  // Cenário: storage indisponível ao ler e gravar a última arma.
  // Objetivo: sortear na primeira abertura e alternar em memória nas seguintes, sem erro.
  it('should alternate in memory when the storage fails', () => {
    // Arrange
    const storage = TestBed.inject(StorageService);
    jest.spyOn(storage, 'getLocal').mockImplementation(() => {
      throw new Error('blocked');
    });
    jest.spyOn(storage, 'setLocal').mockImplementation(() => {
      throw new Error('blocked');
    });
    figureRandom = 0.1;

    // Act
    service.open();
    const first = service.figureVariant();
    service.close();
    service.open();

    // Assert
    expect(first).toBe('whip');
    expect(service.figureVariant()).toBe('trident');
  });
});
