import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { parseBrandCampaignKey, resolveBrandCampaignKeys } from './brand-campaign.config';
import { BrandCampaignService } from './brand-campaign.service';
import { I18nService } from './i18n.service';
import { LOADING_TAGLINE_CLOCK } from './loading-tagline.service';

const TEXTS: Record<string, Record<string, string>> = {
  'pt-BR': {
    brandCampaign0308: 'Dia da Mulher',
    brandCampaign06: 'Mês do Orgulho',
    brandCampaign0612: 'Dia dos Namorados',
    brandCampaign0628: 'Dia do Orgulho',
    brandCampaign1120: 'Consciência Negra',
    brandCampaign1120_2: 'Memória Trans',
    brandCampaign13: 'Mês inválido',
    brandCampaignabc: 'Malformada',
  },
  'en-US': { brandCampaign0308: "Women's Day" },
};

function setup(date: Date) {
  const lang = signal('pt-BR');
  TestBed.configureTestingModule({
    providers: [
      { provide: LOADING_TAGLINE_CLOCK, useValue: () => date },
      {
        provide: I18nService,
        useValue: {
          uiKeysMatching: (prefix: string) =>
            Object.keys(TEXTS[lang()]).filter((key) => key.startsWith(prefix)),
          translateUi: (key: string) => TEXTS[lang()][key] ?? key,
        },
      },
    ],
  });
  return { service: TestBed.inject(BrandCampaignService), lang };
}

describe('BrandCampaignService', () => {
  afterEach(() => jest.restoreAllMocks());

  // Cenário: data de um dia fixo com campanha. Objetivo: devolver o texto do dia, em qualquer ano.
  it('should return the fixed-day campaign text', () => {
    const { service } = setup(new Date(2031, 2, 8));

    expect(service.campaignText()).toBe('Dia da Mulher');
  });

  // Cenário: data dentro de um mês com campanha mensal, sem campanha do dia. Objetivo: usar a do mês.
  it('should return the month campaign when there is no day campaign', () => {
    const { service } = setup(new Date(2026, 5, 10));

    expect(service.campaignText()).toBe('Mês do Orgulho');
  });

  // Cenário: dia com campanha dentro de mês com campanha. Objetivo: o dia tem prioridade sobre o mês.
  it('should give the day campaign priority over the month campaign', () => {
    const { service } = setup(new Date(2026, 5, 28));

    expect(service.campaignText()).toBe('Dia do Orgulho');
  });

  // Cenário: 12/06 cai no mês do Orgulho e tem campanha própria.
  // Objetivo: o tooltip mostra só o Dia dos Namorados, sem o mês.
  it('should show only the Valentine campaign on June 12th', () => {
    // Arrange
    const { service } = setup(new Date(2026, 5, 12));

    // Act
    const text = service.campaignText();

    // Assert
    expect(text).toBe('Dia dos Namorados');
  });

  // Cenário: duas campanhas no mesmo dia. Objetivo: juntar os textos com quebra de linha.
  it('should join two campaigns of the same day with a line break', () => {
    const { service } = setup(new Date(2026, 10, 20));

    expect(service.campaignText()).toBe('Consciência Negra\nMemória Trans');
  });

  // Cenário: data sem campanha. Objetivo: devolver null.
  it('should return null when there is no campaign', () => {
    const { service } = setup(new Date(2026, 3, 2));

    expect(service.campaignText()).toBeNull();
  });

  // Cenário: troca de idioma. Objetivo: texto acompanha o idioma; idioma sem a chave volta a null.
  it('should update the text when the language changes', () => {
    const { service, lang } = setup(new Date(2026, 2, 8));

    lang.set('en-US');
    TestBed.tick();

    expect(service.campaignText()).toBe("Women's Day");
  });
});

describe('brand campaign key helpers', () => {
  // Cenário: chaves malformadas e datas inexistentes. Objetivo: parse devolve null.
  it('should ignore malformed keys', () => {
    expect(parseBrandCampaignKey('brandCampaignabc')).toBeNull();
    expect(parseBrandCampaignKey('brandCampaign13')).toBeNull();
    expect(parseBrandCampaignKey('brandCampaign0230')).toBeNull();
    expect(parseBrandCampaignKey('brandCampaign123')).toBeNull();
    expect(parseBrandCampaignKey('loadingTaglineDefault1')).toBeNull();
  });

  // Cenário: chaves válidas com e sem sufixo. Objetivo: extrair mês e dia.
  it('should parse day, month and suffixed keys', () => {
    expect(parseBrandCampaignKey('brandCampaign0628')).toEqual({ month: 6, day: 28 });
    expect(parseBrandCampaignKey('brandCampaign06')).toEqual({ month: 6, day: null });
    expect(parseBrandCampaignKey('brandCampaign1120_2')).toEqual({ month: 11, day: 20 });
  });

  // Cenário: chaves de outras datas e inválidas. Objetivo: resolução só devolve as da data.
  it('should resolve only the keys of the given date', () => {
    const keys = ['brandCampaign0308', 'brandCampaign0309', 'brandCampaignxx', 'brandCampaign03'];

    expect(resolveBrandCampaignKeys(new Date(2026, 2, 8), keys)).toEqual(['brandCampaign0308']);
    expect(resolveBrandCampaignKeys(new Date(2026, 2, 20), keys)).toEqual(['brandCampaign03']);
  });
});
