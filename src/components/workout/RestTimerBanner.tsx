import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { useWorkoutStore } from '../../store/useWorkoutStore';
import { radius, spacing, useTheme } from '../../theme/theme';
import { formatDuration } from '../../utils/format';
import { nextSetLabel } from '../../utils/nextSet';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

const ADJUST_SECONDS = 15;
const RING_SIZE = 200;
const RING_STROKE = 12;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * Descanso flotante: panel con anillo que se vacía y botones -15 / +15 / Saltar, que se puede
 * minimizar a una píldora con el tiempo restante. No se muestra si no hay descanso en curso.
 */
export function RestTimerBanner() {
  const { colors } = useTheme();
  const restTimer = useWorkoutStore((s) => s.restTimer);
  const exerciseName = useWorkoutStore(
    (s) => s.activeWorkout?.exercises.find((e) => e.exercise.id === s.restTimer.exerciseId)?.exercise.name,
  );
  const next = useWorkoutStore((s) => nextSetLabel(s.activeWorkout?.exercises ?? [], s.restTimer.exerciseId));
  const { pauseRestTimer, resumeRestTimer, addRestTime, skipRestTimer } = useWorkoutStore.getState();
  const [expanded, setExpanded] = useState(true);

  const idle = restTimer.status === 'idle';
  // Cada descanso nuevo arranca expandido (se ajusta durante el render, sin efecto).
  const [wasIdle, setWasIdle] = useState(idle);
  if (idle !== wasIdle) {
    setWasIdle(idle);
    if (idle) setExpanded(true);
  }

  if (idle) return null;

  const isPaused = restTimer.status === 'paused';
  const progress = restTimer.totalSeconds > 0 ? Math.min(1, Math.max(0, restTimer.remainingSeconds / restTimer.totalSeconds)) : 0;
  const remaining = formatDuration(restTimer.remainingSeconds);

  if (!expanded) {
    return (
      <View style={styles.pillWrap} pointerEvents="box-none">
        <Pressable
          testID="rest-timer-pill"
          accessibilityRole="button"
          accessibilityLabel={`Descanso: ${restTimer.remainingSeconds} segundos restantes. Tocá para expandir`}
          onPress={() => setExpanded(true)}
          style={[styles.pill, { backgroundColor: colors.primary }]}
        >
          <View style={[styles.pillProgress, { width: `${Math.round((1 - progress) * 100)}%` }]} />
          <Ionicons name="timer-outline" size={20} color={colors.primaryText} />
          <Text style={[styles.pillLabel, { color: colors.primaryText }]}>{isPaused ? 'En pausa' : 'Descanso'}</Text>
          <Text mono style={[styles.pillTime, { color: colors.primaryText }]}>
            {remaining}
          </Text>
        </Pressable>
      </View>
    );
  }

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
      <View style={styles.topRow}>
        <Text style={[styles.label, { color: colors.textMuted }]} numberOfLines={1}>
          {isPaused ? 'Descanso en pausa' : 'Descanso'}
          {exerciseName ? ` · ${exerciseName}` : ''}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Minimizar temporizador"
          onPress={() => setExpanded(false)}
          style={styles.minimize}
        >
          <Ionicons name="chevron-down" size={22} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.ringWrap}>
        <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ring} testID="rest-ring">
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={colors.surfaceMuted}
            strokeWidth={RING_STROKE}
            fill="none"
          />
          <Circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            stroke={isPaused ? colors.textMuted : colors.primary}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - progress)}
            fill="none"
          />
        </Svg>
        <Text
          mono
          style={[styles.time, { color: isPaused ? colors.textMuted : colors.text }]}
          accessibilityLabel={`${restTimer.remainingSeconds} segundos de descanso restantes`}
        >
          {remaining}
        </Text>
        <Text mono style={[styles.total, { color: colors.textMuted }]}>
          de {formatDuration(restTimer.totalSeconds)}
        </Text>
      </View>

      {next && (
        <Text style={[styles.next, { color: colors.textMuted }]} numberOfLines={1}>
          Siguiente: <Text style={{ color: colors.text, fontWeight: '700' }}>{next}</Text>
        </Text>
      )}

      <View style={styles.row}>
        <Button title={`−${ADJUST_SECONDS} s`} variant="secondary" onPress={() => addRestTime(-ADJUST_SECONDS)} style={styles.flex} />
        <Button title={`+${ADJUST_SECONDS} s`} variant="secondary" onPress={() => addRestTime(ADJUST_SECONDS)} style={styles.flex} />
        <Button title="Saltar" icon="play-skip-forward" onPress={skipRestTimer} style={styles.flex} />
      </View>
      <Button
        title={isPaused ? 'Reanudar' : 'Pausar'}
        icon={isPaused ? 'play' : 'pause'}
        variant="secondary"
        fullWidth
        onPress={isPaused ? resumeRestTimer : pauseRestTimer}
      />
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
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  minimize: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
  ringWrap: { alignSelf: 'center', width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  time: { fontSize: 48, lineHeight: 56, fontWeight: '700' },
  total: { fontSize: 12 },
  next: { textAlign: 'center', fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  label: { flexShrink: 1, fontSize: 13, fontWeight: '600' },
  pillWrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg },
  pill: {
    minHeight: 56,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    overflow: 'hidden',
    elevation: 8,
  },
  pillProgress: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: '#00000026' },
  pillLabel: { fontSize: 14, fontWeight: '600' },
  pillTime: { marginLeft: 'auto', fontSize: 24, fontWeight: '800' },
});
