import { useColorScheme } from 'react-native';

import { useSettingsStore } from '../store/useSettingsStore';

/**
 * Tokens del diseño "Overload Fit" (v0). Oscuro por defecto en el diseño, pero la app sigue el
 * esquema del sistema. Los nombres antiguos (surface, primaryMuted, etc.) se conservan para no
 * romper pantallas; los nuevos se suman abajo.
 */
export interface ThemeColors {
  background: string;
  /** Fondo de tarjetas (card). */
  surface: string;
  /** Fondo apagado (muted): tiles, inputs, pistas de barras. */
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  /** Texto sobre `primary`. */
  primaryText: string;
  /** Fondo suave de acento (accent). */
  primaryMuted: string;
  /** Texto/ícono sobre `primaryMuted` (accent-foreground). */
  primaryStrong: string;
  danger: string;
  dangerText: string;
  dangerMuted: string;
  success: string;
  successMuted: string;
  warning: string;
  warningMuted: string;
}

const light: ThemeColors = {
  background: '#F4F4F5',
  surface: '#FFFFFF',
  surfaceMuted: '#ECECEE',
  border: '#0A0A0B17',
  text: '#0A0A0B',
  textMuted: '#55555D',
  primary: '#FF6B1A',
  primaryText: '#0A0A0B',
  primaryMuted: '#FFF1E8',
  primaryStrong: '#B2440A',
  danger: '#D93A3A',
  dangerText: '#FFFFFF',
  dangerMuted: '#FBE7E7',
  success: '#0F9D6B',
  successMuted: '#DDF3EA',
  warning: '#C27C00',
  warningMuted: '#FBF0D6',
};

const dark: ThemeColors = {
  background: '#0A0A0B',
  surface: '#161618',
  surfaceMuted: '#1F1F22',
  border: '#FFFFFF12',
  text: '#F4F4F5',
  textMuted: '#A1A1AA',
  primary: '#FF6B1A',
  primaryText: '#0A0A0B',
  primaryMuted: '#2A1A10',
  primaryStrong: '#FFA66E',
  danger: '#F87171',
  dangerText: '#0A0A0B',
  dangerMuted: '#2D1717',
  success: '#34D399',
  successMuted: '#10261F',
  warning: '#FBBF24',
  warningMuted: '#2B2210',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;

/** Familias cargadas en el layout raíz (ver `appFonts`). En RN hay una familia por peso. */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  black: 'Inter_900Black',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

export interface Theme {
  colors: ThemeColors;
  isDark: boolean;
}

export function useTheme(): Theme {
  const system = useColorScheme();
  const preference = useSettingsStore((s) => s.themePreference);
  const isDark = preference === 'system' ? system === 'dark' : preference === 'dark';
  return { colors: isDark ? dark : light, isDark };
}
