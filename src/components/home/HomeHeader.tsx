import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import { formatGreetingDate, getInitials } from '../../utils/greeting';
import { Text } from '../ui/Text';

/** Saludo con la fecha de hoy y avatar (iniciales, o un ícono si todavía no hay nombre). */
export function HomeHeader({ displayName }: { displayName: string }) {
  const { colors } = useTheme();
  const name = displayName.trim();
  const initials = getInitials(name);

  return (
    <View style={styles.header}>
      <View style={styles.flex}>
        <Text style={[styles.date, { color: colors.textMuted }]}>{formatGreetingDate()}</Text>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
          {name ? `¡Hola, ${name}!` : '¡Hola!'}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir perfil"
        onPress={() => router.push('/profile' as Href)}
        style={({ pressed }) => [styles.avatar, { backgroundColor: colors.primaryMuted }, pressed && styles.pressed]}
      >
        {initials ? (
          <Text style={[styles.initials, { color: colors.primary }]}>{initials}</Text>
        ) : (
          <Ionicons name="person" size={20} color={colors.primary} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  date: { fontSize: fontSize.sm },
  title: { fontSize: fontSize.xxl, fontWeight: '700', letterSpacing: -0.4 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: fontSize.sm, fontWeight: '700' },
  pressed: { opacity: 0.8 },
});
