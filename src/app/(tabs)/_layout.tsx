import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { Pressable, View, type ColorValue } from 'react-native';

import { useAuthStore } from '../../store/useAuthStore';
import { useSyncStore } from '../../store/useSyncStore';
import { fontFamily, spacing, useTheme } from '../../theme/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const tabIcon = (active: IconName, inactive: IconName) =>
  function TabBarIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    return <Ionicons name={focused ? active : inactive} size={size} color={color} />;
  };

/** Ajustes y cuenta; el ícono de la cuenta muestra si hay sesión y el estado del sync. */
function HeaderActions() {
  const { colors } = useTheme();
  const isLocal = useAuthStore((s) => s.user?.isLocal ?? true);
  const syncStatus = useSyncStore((s) => s.status);
  const icon: IconName = isLocal ? 'person-circle-outline' : syncStatus === 'error' ? 'cloud-offline-outline' : 'cloud-done-outline';

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginRight: spacing.lg }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" onPress={() => router.push('/settings')} hitSlop={10}>
        <Ionicons name="settings-outline" size={24} color={colors.text} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cuenta y sincronización"
        onPress={() => router.push('/account')}
        hitSlop={10}
      >
        <Ionicons name={icon} size={26} color={syncStatus === 'error' && !isLocal ? colors.danger : colors.text} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fontFamily.semibold, fontSize: 11 },
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: fontFamily.bold, color: colors.text },
        headerTintColor: colors.text,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: tabIcon('barbell', 'barbell-outline'),
          headerRight: () => <HeaderActions />,
        }}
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
