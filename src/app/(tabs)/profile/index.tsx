import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ProfileHeader } from '../../../components/profile/ProfileHeader';
import { SettingsSections } from '../../../components/profile/SettingsSections';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { useAuthStore } from '../../../store/useAuthStore';
import { useSyncStore } from '../../../store/useSyncStore';
import { useTheme } from '../../../theme/theme';

/** Cuenta y sincronización: el ícono refleja si hay sesión y el estado del sync. */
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
      hitSlop={8}
      style={styles.action}
    >
      <Ionicons name={icon} size={26} color={syncStatus === 'error' && !isLocal ? colors.danger : colors.text} />
    </Pressable>
  );
}

export default function ProfileScreen() {
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      stickyHeaderIndices={[0]}
    >
      <ScreenHeader title="Perfil" action={<AccountAction />} />
      {/* space-y-5 px-4 pb-6 */}
      <View style={styles.body}>
        <ProfileHeader />
        <SettingsSections />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24 },
  body: { paddingHorizontal: 16, gap: 20 },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -8 },
});
