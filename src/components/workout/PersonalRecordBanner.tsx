import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Vibration, View } from 'react-native';

import { useProfileStore } from '../../store/useProfileStore';
import { useRecordsStore } from '../../store/useRecordsStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { formatWeight } from '../../utils/format';
import { RECORD_LABELS } from '../../utils/personalRecords';
import { Text } from '../ui/Text';

const AUTO_DISMISS_MS = 5000;

/** Aviso de récord personal arriba de la sesión. Se cierra solo o al tocarlo. */
export function PersonalRecordBanner() {
  const { colors } = useTheme();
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
    <View style={styles.wrapper} pointerEvents="box-none">
      <Pressable
        accessibilityRole="alert"
        accessibilityLabel={`Nuevo récord en ${celebration.exerciseName}: ${set}${oneRepMax}. ${detail}`}
        accessibilityHint="Tocá para cerrar"
        accessibilityLiveRegion="assertive"
        onPress={dismiss}
        style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.success }]}
      >
        <View style={[styles.iconTile, { backgroundColor: colors.success }]}>
          <Ionicons name="trophy" size={22} color={colors.background} />
        </View>
        <View style={styles.flex}>
          <Text style={[styles.title, { color: colors.success }]} numberOfLines={1}>
            ¡Nuevo récord! {celebration.exerciseName}
          </Text>
          <Text mono style={[styles.text, { color: colors.text }]} numberOfLines={1}>
            {set}
            {oneRepMax}
          </Text>
          <Text style={[styles.detail, { color: colors.textMuted }]} numberOfLines={1}>
            {detail}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { position: 'absolute', top: spacing.sm, left: spacing.lg, right: spacing.lg },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  flex: { flex: 1 },
  iconTile: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: fontSize.md, fontWeight: '800' },
  text: { fontSize: fontSize.xs, fontWeight: '500' },
  detail: { fontSize: fontSize.xs },
});
