import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { ProfileHeader } from '../../../components/profile/ProfileHeader';
import { SettingsSections } from '../../../components/profile/SettingsSections';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSyncStore } from '../../../store/useSyncStore';
import { spacing, useTheme } from '../../../theme/theme';

function AccountAction() {
  const { colors } = useTheme();
  const isLocal = useAuthStore((s) => s.user?.isLocal ?? true);
  const syncStatus = useSyncStore((s) => s.status);
  const icon = isLocal ? 'person-circle-outline' : syncStatus === 'error' ? 'cloud-offline-outline' : 'cloud-done-outline';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Cuenta y sincronización"
      onPress={() => router.push('/account')}
      style={styles.action}
    >
      <Ionicons name={icon} size={26} color={syncStatus === 'error' && !isLocal ? colors.danger : colors.text} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  return (
    <>
      <Stack.Screen options={{ headerRight: () => <AccountAction /> }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ProfileHeader />
        <SettingsSections />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg },
  action: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
