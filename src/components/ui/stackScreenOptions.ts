import { fontFamily, useTheme } from '../../theme/theme';

/** Opciones de header compartidas por los Stacks de cada pestaña. */
export function useStackScreenOptions() {
  const { colors } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.background },
    headerShadowVisible: false,
    headerTitleStyle: { fontFamily: fontFamily.bold, color: colors.text },
    headerTintColor: colors.text,
    contentStyle: { backgroundColor: colors.background },
  };
}
