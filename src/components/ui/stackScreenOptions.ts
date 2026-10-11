import { useTheme } from '../../theme/theme';

/** Opciones de header compartidas por los Stacks de cada pestaña. */
export function useStackScreenOptions() {
  const { colors } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.surface },
    headerTintColor: colors.text,
    contentStyle: { backgroundColor: colors.background },
  };
}
