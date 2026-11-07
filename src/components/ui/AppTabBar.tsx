import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStartTraining } from '../../hooks/useStartTraining';
import { radius, useTheme } from '../../theme/theme';
import { Text } from './Text';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Orden y estilo de v0: Inicio, Rutinas, Entrenar (central, elevado), Historial, Perfil. */
const TABS: { route: string | null; label: string; icon: IconName }[] = [
  { route: 'index', label: 'Inicio', icon: 'home-outline' },
  { route: 'routines', label: 'Rutinas', icon: 'list-outline' },
  { route: null, label: 'Entrenar', icon: 'play' },
  { route: 'history', label: 'Historial', icon: 'calendar-outline' },
  { route: 'profile', label: 'Perfil', icon: 'person-outline' },
];

/** Barra de pestañas de v0. El botón central empieza el entrenamiento que toca (o abre la sesión en curso). */
export function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { startSuggested } = useStartTraining();
  const activeName = state.routes[state.index]?.name;

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {TABS.map((tab) => {
        if (tab.route === null) {
          return (
            <View key="train" style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Entrenar"
                onPress={() => void startSuggested()}
                style={({ pressed }) => [styles.trainWrap, pressed && { transform: [{ scale: 0.92 }] }]}
              >
                <View style={[styles.trainButton, { backgroundColor: colors.primary, shadowColor: colors.primary }]}>
                  <Ionicons name={tab.icon} size={24} color={colors.primaryText} />
                </View>
                <Text style={[styles.label, { color: colors.textMuted }]}>{tab.label}</Text>
              </Pressable>
            </View>
          );
        }

        const route = state.routes.find((r) => r.name === tab.route);
        if (!route) return null;
        const focused = activeName === tab.route;
        const color = focused ? colors.primary : colors.textMuted;
        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        };

        return (
          <View key={tab.route} style={styles.cell}>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label}
              onPress={onPress}
              style={({ pressed }) => [styles.tab, pressed && { transform: [{ scale: 0.9 }] }]}
            >
              <Ionicons name={tab.icon} size={20} color={color} />
              <Text style={[styles.label, { color }]}>{tab.label}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6, paddingHorizontal: 8 },
  cell: { flex: 1, alignItems: 'center' },
  tab: { height: 48, width: '100%', alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '600' },
  trainWrap: { marginTop: -20, alignItems: 'center', gap: 4 },
  trainButton: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
});
