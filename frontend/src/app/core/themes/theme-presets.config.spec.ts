import { ThemeColorTokens } from './theme-preset.model';
import {
  getThemePreset,
  isThemeId,
  THEME_CSS_VAR_MAP,
  THEME_PRESETS,
} from './theme-presets.config';

describe('THEME_PRESETS', () => {
  // Cenário: Catálogo fixo de presets de tema e mapa de variáveis CSS.
  // Objetivo: Garantir os 5 temas esperados com tokens completos e acentos distintos.
  it('should expose five theme presets with complete CSS token coverage', () => {
    expect(THEME_PRESETS.map((preset) => preset.id)).toEqual([
      'sober',
      'light',
      'dark',
      'dark-red',
      'dark-mono',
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

    const dark = getThemePreset('dark');
    expect(dark.tokens.accentPrimary).toBe('#4a6d8c');
    expect(dark.tokens.accentGradient).toContain('#4a6d8c');

    expect(getThemePreset('dark-red').tokens.accentPrimary).toBe('#dc2626');
    expect(getThemePreset('dark-mono').colorScheme).toBe('dark');
    expect(getThemePreset('dark-mono').tokens.accentPrimary).toBe('#ffffff');
  });

  // Cenário: Validação de identificador de tema via isThemeId e resolução via getThemePreset.
  // Objetivo: Aceitar apenas ids válidos e retornar fallback seguro para valor desconhecido em runtime.
  it('should validate theme ids and resolve presets safely', () => {
    expect(isThemeId('sober')).toBe(true);
    expect(isThemeId('light')).toBe(true);
    expect(isThemeId('dark')).toBe(true);
    expect(isThemeId('dark-red')).toBe(true);
    expect(isThemeId('dark-mono')).toBe(true);
    expect(isThemeId('neon')).toBe(false);
    expect(isThemeId(null)).toBe(false);

    expect(getThemePreset('dark').colorScheme).toBe('dark');
    expect(getThemePreset('unknown' as never).id).toBe('light');
  });
});
