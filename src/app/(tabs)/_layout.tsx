import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { Tabs } from 'expo-router/js-tabs';

import { useTheme } from '../../theme/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const tabIcon =
  (active: IconName, inactive: IconName) =>
  ({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) => (
    <Ionicons name={focused ? active : inactive} size={size} color={color} />
  );

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Entrenar', tabBarIcon: tabIcon('barbell', 'barbell-outline') }}
      />
      {/* Las pestañas con carpeta tienen su propio Stack (y header) para pantallas anidadas. */}
      <Tabs.Screen
        name="routines"
        options={{ title: 'Rutinas', headerShown: false, tabBarIcon: tabIcon('calendar', 'calendar-outline') }}
      />
      <Tabs.Screen
        name="exercises"
        options={{ title: 'Ejercicios', headerShown: false, tabBarIcon: tabIcon('search', 'search-outline') }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'Historial', headerShown: false, tabBarIcon: tabIcon('time', 'time-outline') }}
      />
    </Tabs>
  );
}
