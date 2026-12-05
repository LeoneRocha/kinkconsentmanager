import { ThemeColorTokens } from './theme-preset.model';
import {
  getThemePreset,
  isThemeId,
  migrateLegacyThemeId,
  THEME_CSS_VAR_MAP,
  THEME_PRESETS,
} from './theme-presets.config';

describe('THEME_PRESETS', () => {
  // Cenário: Catálogo fixo de presets de tema e mapa de variáveis CSS.
  // Objetivo: Garantir os 4 temas na ordem do menu, com tokens completos e acentos distintos.
  it('should expose four theme presets in menu order with complete CSS token coverage', () => {
    expect(THEME_PRESETS.map((preset) => preset.id)).toEqual([
      'sober',
      'light',
      'dark-mono',
      'dark-red',
    ]);

    const expectedKeys = Object.keys(THEME_CSS_VAR_MAP) as Array<keyof ThemeColorTokens>;
    for (const preset of THEME_PRESETS) {
      expect(preset.previewSwatches).toHaveLength(3);
      for (const tokenKey of expectedKeys) {
        expect(preset.tokens[tokenKey].trim().length).toBeGreaterThan(0);
      }
    }

    const sober = getThemePreset('sober');
    expect(sober.colorScheme).toBe('light');
    expect(sober.tokens.accentPrimary).toBe('#0f172a');
    expect(sober.tokens.accentText).toBe('#0f172a');
    expect(sober.tokens.accentGradient).toContain('linear-gradient');
    expect(sober.tokens.accentGradient).not.toMatch(/#1d4ed8|#0284c7|#dc2626/i);

    const light = getThemePreset('light');
    expect(light.tokens.accentPrimary).toBe('#dc2626');

    expect(getThemePreset('dark-red').tokens.accentPrimary).toBe('#dc2626');
    expect(getThemePreset('dark-mono').colorScheme).toBe('dark');
    expect(getThemePreset('dark-mono').tokens.accentPrimary).toBe('#ffffff');
  });

  // Cenário: Validação de identificador de tema via isThemeId e resolução via getThemePreset.
  // Objetivo: Aceitar apenas ids válidos, migrar legado `dark` e retornar fallback seguro.
  it('should validate theme ids, migrate legacy dark, and resolve presets safely', () => {
    expect(isThemeId('sober')).toBe(true);
    expect(isThemeId('light')).toBe(true);
    expect(isThemeId('dark')).toBe(false);
    expect(isThemeId('dark-red')).toBe(true);
    expect(isThemeId('dark-mono')).toBe(true);
    expect(isThemeId('neon')).toBe(false);
    expect(isThemeId(null)).toBe(false);

    expect(migrateLegacyThemeId('dark')).toBe('dark-red');
    expect(migrateLegacyThemeId('sober')).toBe('sober');
    expect(migrateLegacyThemeId('neon')).toBeNull();

    expect(getThemePreset('dark-red').colorScheme).toBe('dark');
    expect(getThemePreset('unknown' as never).id).toBe('light');
  });
});
