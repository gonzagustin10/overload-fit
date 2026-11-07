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
        style={[styles.banner, { backgroundColor: colors.success }]}
      >
        <Ionicons name="trophy" size={28} color="#FFFFFF" />
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={1}>
            ¡Nuevo récord! {celebration.exerciseName}
          </Text>
          <Text style={styles.text} numberOfLines={1}>
            {set}
            {oneRepMax}
          </Text>
          <Text style={styles.detail} numberOfLines={1}>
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
    borderRadius: radius.lg,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  flex: { flex: 1 },
  title: { color: '#FFFFFF', fontSize: fontSize.md, fontWeight: '800' },
  text: { color: '#FFFFFF', fontSize: fontSize.sm, fontWeight: '600' },
  detail: { color: '#FFFFFF', fontSize: fontSize.xs, opacity: 0.9 },
});
