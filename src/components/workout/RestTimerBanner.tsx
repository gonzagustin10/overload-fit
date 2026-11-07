import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWorkoutStore } from '../../store/useWorkoutStore';
import { radius, spacing, useTheme } from '../../theme/theme';
import { formatDuration } from '../../utils/format';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

const EXTRA_SECONDS = 30;

/** Banner flotante inferior del descanso. No se muestra si no hay descanso en curso. */
export function RestTimerBanner() {
  const { colors } = useTheme();
  const restTimer = useWorkoutStore((s) => s.restTimer);
  const exerciseName = useWorkoutStore(
    (s) => s.activeWorkout?.exercises.find((e) => e.exercise.id === s.restTimer.exerciseId)?.exercise.name,
  );
  const { pauseRestTimer, resumeRestTimer, addRestTime, skipRestTimer } = useWorkoutStore.getState();

  if (restTimer.status === 'idle') return null;

  const isPaused = restTimer.status === 'paused';
  const progress = restTimer.totalSeconds > 0 ? restTimer.remainingSeconds / restTimer.totalSeconds : 0;

  return (
    <SafeAreaView
      edges={['bottom']}
      style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessibilityLiveRegion="polite"
      testID="rest-timer"
    >
      <View style={styles.handle}>
        <View style={[styles.handleBar, { backgroundColor: colors.surfaceMuted }]} />
      </View>
      <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.fill, { backgroundColor: colors.primary, width: `${Math.round(progress * 100)}%` }]} />
      </View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <View style={styles.labelRow}>
            <Ionicons name="timer-outline" size={16} color={colors.primary} />
            <Text style={[styles.label, { color: colors.textMuted }]} numberOfLines={1}>
              {isPaused ? 'Descanso en pausa' : 'Descanso'}
              {exerciseName ? ` · ${exerciseName}` : ''}
            </Text>
          </View>
          <Text
            mono
            style={[styles.time, { color: isPaused ? colors.textMuted : colors.text }]}
            accessibilityLabel={`${restTimer.remainingSeconds} segundos de descanso restantes`}
          >
            {formatDuration(restTimer.remainingSeconds)}
          </Text>
        </View>
        <Button
          title={isPaused ? 'Reanudar' : 'Pausar'}
          icon={isPaused ? 'play' : 'pause'}
          variant="secondary"
          onPress={isPaused ? resumeRestTimer : pauseRestTimer}
        />
      </View>
      <View style={styles.row}>
        <Button title={`+${EXTRA_SECONDS} s`} variant="secondary" onPress={() => addRestTime(EXTRA_SECONDS)} style={styles.flex} />
        <Button title="Omitir descanso" icon="play-skip-forward" onPress={skipRestTimer} style={styles.flex} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    gap: spacing.md,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  handle: { alignItems: 'center' },
  handleBar: { width: 40, height: 5, borderRadius: radius.pill },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  label: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
  time: { fontSize: 44, lineHeight: 52, fontWeight: '700' },
});
