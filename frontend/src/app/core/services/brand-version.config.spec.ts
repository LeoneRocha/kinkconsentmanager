import { readFileSync } from 'fs';
import { join } from 'path';
import { BrandVersionId, resolveBrandVersionId } from './brand-version.config';
import { parseBrandCampaignKey } from './brand-campaign.config';

const at = (month: number, day: number): Date => new Date(2026, month - 1, day);

describe('resolveBrandVersionId', () => {
  // Cenário: datas de borda das temporadas e das campanhas.
  // Objetivo: confirmar a versão em cada limite, inclusive a virada de ano do Ano Novo.
  it.each<[number, number, BrandVersionId]>([
    [12, 19, 'default'],
    [12, 20, 'christmas'],
    [12, 26, 'christmas'],
    [12, 27, 'default'],
    [12, 29, 'default'],
    [12, 30, 'new-year'],
    [12, 31, 'new-year'],
    [1, 1, 'new-year'],
    [1, 2, 'new-year'],
    [1, 3, 'default'],
    [1, 15, 'fetish-day'],
    [1, 29, 'trans'],
    [2, 14, 'valentine'],
    [3, 8, 'women'],
    [3, 31, 'trans'],
    [5, 17, 'pride'],
    [6, 11, 'pride'],
    [6, 12, 'valentine'],
    [6, 13, 'pride'],
    [6, 28, 'pride'],
    [7, 24, 'bdsm-day'],
    [8, 29, 'lesbian'],
    [9, 23, 'bisexual'],
    [10, 28, 'default'],
    [10, 29, 'halloween'],
    [10, 31, 'halloween'],
    [11, 19, 'default'],
    [11, 20, 'black-consciousness'],
    [11, 25, 'violence-women'],
    [12, 1, 'aids'],
    [12, 17, 'sex-workers'],
  ])('should resolve %i/%i to %s', (month, day, expected) => {
    // Arrange
    const date = at(month, day);

    // Act
    const result = resolveBrandVersionId(date);

    // Assert
    expect(result).toBe(expected);
  });

  // Cenário: 29 de fevereiro (ano bissexto). Objetivo: sem campanha, versão padrão.
  it('should resolve 02-29 to default', () => {
    // Arrange
    const date = new Date(2028, 1, 29);

    // Act
    const result = resolveBrandVersionId(date);

    // Assert
    expect(result).toBe('default');
  });

  // Cenário: 11-20 cai em duas campanhas (Consciência Negra e Memória Trans).
  // Objetivo: a Consciência Negra vence por vir primeiro no JSON.
  it('should give black-consciousness priority over trans on 11-20', () => {
    // Arrange
    const date = at(11, 20);

    // Act
    const result = resolveBrandVersionId(date);

    // Assert
    expect(result).toBe('black-consciousness');
  });

  // Cenário: alinhamento com as campanhas do tooltip (pt-BR).
  // Objetivo: toda data `brandCampaignMMDD`/`brandCampaignMM` tem uma versão diferente da padrão.
  it('should map every brandCampaign i18n date to a non-default version', () => {
    // Arrange
    const file = join(__dirname, '../../../assets/i18n/brand-campaigns/pt-BR.json');
    const keys = Object.keys(JSON.parse(readFileSync(file, 'utf-8')).ui as Record<string, string>);

    // Act
    const results = keys.map((key) => {
      const parsed = parseBrandCampaignKey(key);
      const date = new Date(2026, (parsed?.month ?? 1) - 1, parsed?.day ?? 10);
      return { key, parsed, version: resolveBrandVersionId(date) };
    });

    // Assert
    expect(results.length).toBeGreaterThan(0);
    for (const { key, parsed, version } of results) {
      expect(parsed).not.toBeNull();
      expect(`${key}:${version}`).not.toBe(`${key}:default`);
    }
  });
});
