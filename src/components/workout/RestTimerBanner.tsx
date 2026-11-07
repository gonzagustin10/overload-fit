import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useWorkoutStore } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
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
      <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
        <View style={[styles.fill, { backgroundColor: colors.primary, width: `${Math.round(progress * 100)}%` }]} />
      </View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            {isPaused ? 'Descanso en pausa' : 'Descanso'}
            {exerciseName ? ` · ${exerciseName}` : ''}
          </Text>
          <Text
            style={[styles.time, { color: colors.text }]}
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
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -2 },
    elevation: 12,
  },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  label: { fontSize: fontSize.sm },
  time: { fontSize: 36, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
