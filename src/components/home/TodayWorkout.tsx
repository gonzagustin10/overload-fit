import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { radius, spacing, useTheme } from '../../theme/theme';
import type { SplitDayWithExercises } from '../../types/types';
import { estimateSessionMinutes } from '../../utils/sessionPreview';
import { formatRelativeDate } from '../../utils/routineSummary';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

interface TodayWorkoutProps {
  day: SplitDayWithExercises;
  /** El día elegido es el que toca según el último entrenamiento. */
  isSuggested: boolean;
  /** Fecha ISO del último entrenamiento de este día (null si nunca lo hizo). */
  lastDoneAt: string | null;
  /** Otros días de la rutina activa (se muestran como selector secundario si hay más de uno). */
  days: readonly SplitDayWithExercises[];
  onSelectDay: (dayId: string) => void;
  warmup: boolean;
  onWarmupChange: (enabled: boolean) => void;
  onStart: () => void;
  loading: boolean;
  disabled: boolean;
  error: string | null;
}

/** Tarjeta "Entrenamiento de hoy" de v0: nombre, resumen, 3 ejercicios + "+N" y el botón Empezar. */
export function TodayWorkout({
  day,
  isSuggested,
  lastDoneAt,
  days,
  onSelectDay,
  warmup,
  onWarmupChange,
  onStart,
  loading,
  disabled,
  error,
}: TodayWorkoutProps) {
  const { colors } = useTheme();
  const count = day.exercises.length;
  const minutes = estimateSessionMinutes(day.exercises, 0);
  const meta = [
    `${count} ${count === 1 ? 'ejercicio' : 'ejercicios'}`,
    count > 0 ? `~${minutes} min` : null,
    `Último: ${lastDoneAt ? formatRelativeDate(lastDoneAt).toLowerCase() : 'nunca'}`,
  ]
    .filter(Boolean)
    .join(' · ');
  const shown = day.exercises.slice(0, 3);
  const extra = count - shown.length;

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {/* Resplandor de la esquina superior derecha (el blur-3xl del diseño). */}
      <View pointerEvents="none" style={styles.glow}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="todayGlow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={colors.primary} stopOpacity={0.22} />
              <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#todayGlow)" />
        </Svg>
      </View>

      <Text style={[styles.overline, { color: colors.primary }]}>
        {isSuggested ? 'Entrenamiento de hoy' : 'Entrenamiento'}
      </Text>
      <Text style={[styles.title, { color: colors.text }]}>{day.name}</Text>
      <Text style={[styles.meta, { color: colors.textMuted }]}>{meta}</Text>

      {count > 0 ? (
        <View style={styles.chips}>
          {shown.map((re) => (
            <View key={re.id} style={[styles.pill, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.pillText, { color: colors.text }]}>{re.exercise.name}</Text>
            </View>
          ))}
          {extra > 0 && (
            <View style={[styles.pill, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.pillText, { color: colors.textMuted }]}>+{extra}</Text>
            </View>
          )}
        </View>
      ) : (
        <Text style={[styles.meta, { color: colors.textMuted, marginTop: spacing.md }]}>
          Este día no tiene ejercicios. Agregalos desde Rutinas.
        </Text>
      )}

      {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}

      <Button
        title="Empezar"
        icon="play"
        size="lg"
        fullWidth
        loading={loading}
        disabled={disabled || count === 0}
        onPress={onStart}
        style={styles.start}
      />

      {/* Funciones de la app que v0 no muestra: otro día de la rutina y calentamiento (secundarios, abajo). */}
      {days.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayChips}
          style={styles.dayScroll}
        >
          {days.map((d) => (
            <Chip key={d.id} label={d.name} selected={d.id === day.id} onPress={() => onSelectDay(d.id)} />
          ))}
        </ScrollView>
      )}
      <View style={styles.warmupRow}>
        <Ionicons name="flame-outline" size={16} color={colors.textMuted} />
        <Text style={[styles.warmupLabel, { color: colors.textMuted }]}>Entrada en calor</Text>
        <Switch
          accessibilityLabel="Entrada en calor"
          value={warmup}
          onValueChange={onWarmupChange}
          trackColor={{ true: colors.primary, false: colors.surfaceMuted }}
          thumbColor="#FFFFFF"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, overflow: 'hidden' },
  glow: { position: 'absolute', top: -64, right: -64, width: 192, height: 192 },
  overline: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  title: { fontSize: 20, fontWeight: '700', marginTop: 4 },
  meta: { fontSize: 14, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.md },
  pill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { fontSize: 12, fontWeight: '500' },
  error: { fontSize: 14, marginTop: spacing.md },
  start: { marginTop: spacing.lg },
  dayScroll: { marginHorizontal: -spacing.lg, marginTop: spacing.md },
  dayChips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  warmupRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  warmupLabel: { flex: 1, fontSize: 13, fontWeight: '500' },
});
