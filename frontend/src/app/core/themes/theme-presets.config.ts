import { ThemeColorTokens, ThemeId, ThemePresetDefinition } from './theme-preset.model';

/**
 * Mapeia cada token semântico de `ThemeColorTokens` para a respectiva CSS custom property (`--kcm-*`).
 */
export const THEME_CSS_VAR_MAP: Readonly<Record<keyof ThemeColorTokens, string>> = {
  surfaceBg: '--kcm-surface-bg',
  surfaceCard: '--kcm-surface-card',
  surfaceElevated: '--kcm-surface-elevated',
  surfaceSubtle: '--kcm-surface-subtle',
  borderColor: '--kcm-border-color',
  borderStrong: '--kcm-border-strong',
  textPrimary: '--kcm-text-primary',
  textSecondary: '--kcm-text-secondary',
  textMuted: '--kcm-text-muted',
  accentPrimary: '--kcm-accent-primary',
  accentPrimaryHover: '--kcm-accent-primary-hover',
  accentSoft: '--kcm-accent-soft',
  accentText: '--kcm-accent-text',
  accentGradient: '--kcm-accent-gradient',
  topbarBg: '--kcm-topbar-bg',
  shadowSm: '--kcm-shadow-sm',
  shadowMd: '--kcm-shadow-md',
  shadowLg: '--kcm-shadow-lg',
  kbdBg: '--kcm-kbd-bg',
  ambientTop: '--kcm-ambient-top',
  ambientBottom: '--kcm-ambient-bottom',
  surfaceGradient: '--kcm-surface-gradient',
};

/**
 * Catálogo fixo atual de temas da aplicação (arquitetado sobre tokens para customização futura).
 * Ordem do menu: Claro B&W → Claro Vermelho → Escuro B&W → Escuro Vermelho.
 */
export const THEME_PRESETS: readonly ThemePresetDefinition[] = [
  {
    id: 'sober',
    colorScheme: 'light',
    icon: 'fa-circle-half-stroke',
    labelKey: 'themeSoberLabel',
    descriptionKey: 'themeSoberDesc',
    activeAnnouncementKey: 'themeSoberActive',
    previewSwatches: ['#ffffff', '#f1f5f9', '#0f172a'],
    tokens: {
      // Tema claro monocromático: só preto, branco e cinzas.
      surfaceBg: '#f8fafc',
      surfaceCard: '#ffffff',
      surfaceElevated: '#ffffff',
      surfaceSubtle: '#f1f5f9',
      borderColor: '#cbd5e1',
      borderStrong: '#94a3b8',
      textPrimary: '#090d16',
      textSecondary: '#1f2937',
      textMuted: '#4b5563',
      accentPrimary: '#0f172a',
      accentPrimaryHover: '#020617',
      accentSoft: 'rgba(15, 23, 42, 0.1)',
      accentText: '#0f172a',
      accentGradient: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
      topbarBg: 'rgba(255, 255, 255, 0.92)',
      shadowSm: '0 2px 10px rgba(9, 13, 22, 0.06)',
      shadowMd: '0 8px 24px rgba(9, 13, 22, 0.09)',
      shadowLg: '0 18px 42px rgba(9, 13, 22, 0.16)',
      kbdBg: 'rgba(15, 23, 42, 0.08)',
      ambientTop: 'rgba(15, 23, 42, 0.06)',
      ambientBottom: 'rgba(15, 23, 42, 0.05)',
      surfaceGradient: 'linear-gradient(180deg, #ffffff 0%, #f1f5f9 100%)',
    },
  },
  {
    id: 'light',
    colorScheme: 'light',
    icon: 'fa-sun',
    labelKey: 'themeLightLabel',
    descriptionKey: 'themeLightDesc',
    activeAnnouncementKey: 'themeLightActive',
    previewSwatches: ['#f8fafc', '#0f172a', '#dc2626'],
    tokens: {
      surfaceBg: '#f1f5f9',
      surfaceCard: '#ffffff',
      surfaceElevated: '#ffffff',
      surfaceSubtle: '#f8fafc',
      borderColor: '#e2e8f0',
      borderStrong: '#cbd5e1',
      textPrimary: '#0f172a',
      textSecondary: '#475569',
      textMuted: '#64748b',
      accentPrimary: '#dc2626',
      accentPrimaryHover: '#b91c1c',
      accentSoft: 'rgba(220, 38, 38, 0.11)',
      accentText: '#dc2626',
      accentGradient: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
      topbarBg: 'rgba(255, 255, 255, 0.88)',
      shadowSm: '0 2px 10px rgba(15, 23, 42, 0.05)',
      shadowMd: '0 8px 24px rgba(15, 23, 42, 0.08)',
      shadowLg: '0 18px 42px rgba(15, 23, 42, 0.14)',
      kbdBg: 'rgba(15, 23, 42, 0.08)',
      ambientTop: 'rgba(220, 38, 38, 0.08)',
      ambientBottom: 'rgba(185, 28, 28, 0.06)',
      surfaceGradient: 'none',
    },
  },
  {
    id: 'dark-mono',
    colorScheme: 'dark',
    icon: 'fa-circle-half-stroke',
    labelKey: 'themeDarkMonoLabel',
    descriptionKey: 'themeDarkMonoDesc',
    activeAnnouncementKey: 'themeDarkMonoActive',
    previewSwatches: ['#000000', '#141414', '#ffffff'],
    tokens: {
      surfaceBg: '#000000',
      surfaceCard: '#0a0a0a',
      surfaceElevated: '#141414',
      surfaceSubtle: '#1a1a1a',
      borderColor: 'rgba(255, 255, 255, 0.18)',
      borderStrong: 'rgba(255, 255, 255, 0.42)',
      textPrimary: '#ffffff',
      textSecondary: '#e5e5e5',
      textMuted: '#a3a3a3',
      accentPrimary: '#ffffff',
      accentPrimaryHover: '#e5e5e5',
      accentSoft: 'rgba(255, 255, 255, 0.14)',
      accentText: '#ffffff',
      accentGradient: 'linear-gradient(135deg, #2f2f2f 0%, #111111 100%)',
      topbarBg: 'rgba(0, 0, 0, 0.92)',
      shadowSm: '0 4px 16px rgba(0, 0, 0, 0.45)',
      shadowMd: '0 12px 28px rgba(0, 0, 0, 0.58)',
      shadowLg: '0 22px 48px rgba(0, 0, 0, 0.72)',
      kbdBg: 'rgba(255, 255, 255, 0.12)',
      ambientTop: 'rgba(255, 255, 255, 0.04)',
      ambientBottom: 'rgba(255, 255, 255, 0.03)',
      surfaceGradient: 'none',
    },
  },
  {
    id: 'dark-red',
    colorScheme: 'dark',
    icon: 'fa-moon',
    labelKey: 'themeDarkRedLabel',
    descriptionKey: 'themeDarkRedDesc',
    activeAnnouncementKey: 'themeDarkRedActive',
    previewSwatches: ['#0b0f16', '#121826', '#dc2626'],
    tokens: {
      surfaceBg: '#0b0f16',
      surfaceCard: '#121826',
      surfaceElevated: '#182033',
      surfaceSubtle: '#1c2536',
      borderColor: 'rgba(220, 38, 38, 0.32)',
      borderStrong: 'rgba(220, 38, 38, 0.55)',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      accentPrimary: '#dc2626',
      accentPrimaryHover: '#ef4444',
      accentSoft: 'rgba(220, 38, 38, 0.24)',
      accentText: '#f87171',
      accentGradient: 'linear-gradient(135deg, #dc2626 0%, #7f1d1d 100%)',
      topbarBg: 'rgba(12, 16, 24, 0.92)',
      shadowSm: '0 4px 16px rgba(0, 0, 0, 0.35)',
      shadowMd: '0 12px 28px rgba(0, 0, 0, 0.48)',
      shadowLg: '0 22px 48px rgba(0, 0, 0, 0.65)',
      kbdBg: 'rgba(241, 245, 249, 0.12)',
      ambientTop: 'rgba(220, 38, 38, 0.18)',
      ambientBottom: 'rgba(127, 29, 29, 0.14)',
      surfaceGradient: 'none',
    },
  },
];

const PRESET_MAP: ReadonlyMap<ThemeId, ThemePresetDefinition> = new Map(
  THEME_PRESETS.map((preset) => [preset.id, preset]),
);

/**
 * Type guard validando identificadores de tema suportados.
 * Aceita o id legado `dark` (Escuro Azul removido) apenas via {@link migrateLegacyThemeId}.
 */
export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && PRESET_MAP.has(value as ThemeId);
}

/**
 * Migra o id legado `dark` (Escuro Azul) para `dark-red`.
 */
export function migrateLegacyThemeId(value: unknown): ThemeId | null {
  if (value === 'dark') {
    return 'dark-red';
  }
  return isThemeId(value) ? value : null;
}

/**
 * Retorna a definição completa de um preset de tema pelo seu identificador.
 */
export function getThemePreset(id: ThemeId): ThemePresetDefinition {
  return PRESET_MAP.get(id) ?? THEME_PRESETS[1];
}
