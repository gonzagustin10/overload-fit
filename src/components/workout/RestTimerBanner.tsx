import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { useProfileStore } from '../../store/useProfileStore';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { radius, spacing, useTheme } from '../../theme/theme';
import { formatDuration } from '../../utils/format';
import { nextSetDetail } from '../../utils/nextSet';
import { Text } from '../ui/Text';

const ADJUST_SECONDS = 15;
const RING_SIZE = 224;
const RING_STROKE = 12;
// viewBox 220 con r=96 como en v0: el SVG se escala a 224 px (size-56).
const RING_RADIUS = 96;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/**
 * Descanso flotante: panel con anillo que se vacía y botones -15 / +15 / Saltar, que se puede
 * minimizar a una píldora con el tiempo restante. No se muestra si no hay descanso en curso.
 */
export function RestTimerBanner() {
  const { colors } = useTheme();
  const restTimer = useWorkoutStore((s) => s.restTimer);
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const next = useWorkoutStore((s) => nextSetDetail(s.activeWorkout?.exercises ?? [], s.restTimer.exerciseId, unit));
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
    <View style={styles.overlay} pointerEvents="box-none">
      <View style={styles.backdrop} pointerEvents="none" />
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
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Minimizar temporizador"
            onPress={() => setExpanded(false)}
            style={styles.minimize}
          >
            <Ionicons name="chevron-down" size={20} color={colors.textMuted} />
          </Pressable>
        </View>

        <View style={styles.ringWrap}>
          <Svg width={RING_SIZE} height={RING_SIZE} viewBox="0 0 220 220" style={styles.ring} testID="rest-ring">
            <Circle cx={110} cy={110} r={RING_RADIUS} stroke={colors.surfaceMuted} strokeWidth={RING_STROKE} fill="none" />
            <Circle
              cx={110}
              cy={110}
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

        <Text style={[styles.next, { color: colors.textMuted }]} numberOfLines={1}>
          Siguiente: <Text style={{ color: colors.text, fontWeight: '600' }}>{next ?? 'Finalizar sesión'}</Text>
        </Text>

        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => addRestTime(-ADJUST_SECONDS)}
            style={({ pressed }) => [styles.bigButton, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
          >
            <Text mono style={[styles.adjustText, { color: colors.text }]}>{`−${ADJUST_SECONDS}s`}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => addRestTime(ADJUST_SECONDS)}
            style={({ pressed }) => [styles.bigButton, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
          >
            <Text mono style={[styles.adjustText, { color: colors.text }]}>{`+${ADJUST_SECONDS}s`}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={skipRestTimer}
            style={({ pressed }) => [styles.bigButton, styles.skip, { backgroundColor: colors.primary }, pressed && styles.pressed]}
          >
            <Ionicons name="play-skip-forward" size={16} color={colors.primaryText} />
            <Text style={[styles.skipText, { color: colors.primaryText }]}>Saltar</Text>
          </Pressable>
        </View>
        {/* Pausar/Reanudar: función propia de la app, discreta bajo los botones de v0. */}
        <Pressable accessibilityRole="button" onPress={isPaused ? resumeRestTimer : pauseRestTimer} style={styles.pause}>
          <Ionicons name={isPaused ? 'play' : 'pause'} size={16} color={colors.textMuted} />
          <Text style={[styles.pauseText, { color: colors.textMuted }]}>{isPaused ? 'Reanudar' : 'Pausar'}</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)' },
  container: {
    borderTopWidth: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  handle: { alignItems: 'center', marginBottom: spacing.sm },
  handleBar: { width: 40, height: 6, borderRadius: radius.pill },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  minimize: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
  ringWrap: { alignSelf: 'center', width: RING_SIZE, height: RING_SIZE, alignItems: 'center', justifyContent: 'center', marginVertical: spacing.sm },
  ring: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  time: { fontSize: 60, lineHeight: 64, fontWeight: '900', letterSpacing: -1.5 },
  total: { fontSize: 12, fontWeight: '500', marginTop: 4 },
  next: { textAlign: 'center', fontSize: 14, marginBottom: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bigButton: { flex: 1, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  skip: { flexDirection: 'row', gap: 6 },
  adjustText: { fontSize: 18, fontWeight: '700' },
  skipText: { fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
  pause: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: spacing.xs },
  pauseText: { fontSize: 14, fontWeight: '600' },
  label: { flexShrink: 1, fontSize: 14, fontWeight: '600' },
  pillWrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg },
  pill: {
    height: 56,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#FF6B1A',
    shadowOpacity: 0.3,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  pillProgress: { position: 'absolute', top: 0, bottom: 0, left: 0, backgroundColor: '#00000026' },
  pillLabel: { fontSize: 14, fontWeight: '600' },
  pillTime: { marginLeft: 'auto', fontSize: 24, fontWeight: '900' },
});
