import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useProfileStore } from '../../store/useProfileStore';
import { useRecordsStore } from '../../store/useRecordsStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { formatWeight } from '../../utils/format';
import { RECORD_LABELS } from '../../utils/personalRecords';
import { Text } from '../ui/Text';

const AUTO_DISMISS_MS = 5000; // v0 lo cierra a los 2,6 s; acá más tiempo porque se lee con las manos ocupadas.

/** Aviso de récord personal arriba de la sesión. Se cierra solo o al tocarlo. */
export function PersonalRecordBanner() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const celebration = useRecordsStore((s) => s.celebration);
  const dismiss = useRecordsStore((s) => s.dismissCelebration);
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const id = celebration?.id;

  useEffect(() => {
    if (id === undefined) return;
    Vibration.vibrate(80);
    const timeout = setTimeout(dismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timeout);
  }, [id, dismiss]);

  if (!celebration) return null;

  const set =
    celebration.weightKg > 0
      ? `${formatWeight(celebration.weightKg, unit)} ${unit} × ${celebration.reps}`
      : `${celebration.reps} reps`;
  const oneRepMax =
    celebration.kinds.includes('one_rep_max') && celebration.oneRepMaxKg !== null
      ? ` · 1RM est. ${formatWeight(celebration.oneRepMaxKg, unit)} ${unit}`
      : '';
  const detail = celebration.kinds.map((k) => RECORD_LABELS[k]).join(' · ');

  return (
    <View style={[styles.wrapper, { top: insets.top + 100 }]} pointerEvents="box-none">
      <Pressable
        accessibilityRole="alert"
        accessibilityLabel={`Nuevo récord en ${celebration.exerciseName}: ${set}${oneRepMax}. ${detail}`}
        accessibilityHint="Tocá para cerrar"
        accessibilityLiveRegion="assertive"
        onPress={dismiss}
        style={[styles.banner, { backgroundColor: colors.surface, borderColor: `${colors.success}66`, shadowColor: colors.success }]}
      >
        <View style={[styles.iconTile, { backgroundColor: colors.success }]}>
          <Ionicons name="trophy" size={20} color={colors.background} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: colors.success }]} numberOfLines={1}>
            ¡Nuevo PR!
          </Text>
          <Text mono style={[styles.text, { color: colors.textMuted }]} numberOfLines={1}>
            {set}
            {oneRepMax}
          </Text>
          <Text style={[styles.detail, { color: colors.textMuted }]} numberOfLines={1}>
            {celebration.exerciseName} · {detail}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', left: spacing.xl, right: spacing.xl, alignItems: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  flex: { flexShrink: 1 },
  iconTile: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: fontSize.md, fontWeight: '900' },
  text: { fontSize: 12, fontWeight: '500' },
  detail: { fontSize: 11 },
});
