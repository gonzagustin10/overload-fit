import { useColorScheme } from 'react-native';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  primaryMuted: string;
  danger: string;
  dangerText: string;
  success: string;
  successMuted: string;
}

const light: ThemeColors = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF0F3',
  border: '#DDE1E6',
  text: '#14171C',
  textMuted: '#5F6773',
  primary: '#2F5BEA',
  primaryText: '#FFFFFF',
  primaryMuted: '#E3EAFD',
  danger: '#D93636',
  dangerText: '#FFFFFF',
  success: '#1E8E4F',
  successMuted: '#DDF3E6',
};

const dark: ThemeColors = {
  background: '#0E1014',
  surface: '#181B21',
  surfaceMuted: '#22262E',
  border: '#2D323B',
  text: '#F2F4F7',
  textMuted: '#9AA3AF',
  primary: '#5B82FF',
  primaryText: '#FFFFFF',
  primaryMuted: '#1D2A4D',
  danger: '#F05252',
  dangerText: '#FFFFFF',
  success: '#3DBE77',
  successMuted: '#15301F',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const fontSize = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;

export interface Theme {
  colors: ThemeColors;
  isDark: boolean;
}

export function useTheme(): Theme {
  const isDark = useColorScheme() === 'dark';
  return { colors: isDark ? dark : light, isDark };
}
