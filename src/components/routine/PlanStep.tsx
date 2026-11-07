import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PLAN_TEMPLATES, type PlanLevel, type PlanTemplate } from '../../data/planTemplates';
import { useExerciseStore } from '../../store/useExerciseStore';
import { useProfileStore } from '../../store/useProfileStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import { TRAINING_LOCATION_LABELS } from '../../utils/labels';
import { buildPlan } from '../../utils/planBuilder';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

const LEVEL_LABELS: Readonly<Record<PlanLevel, string>> = { beginner: 'Principiante', intermediate: 'Intermedio' };

interface PlanStepProps {
  /** Arma el borrador desde el plan. Si falla, el error se muestra acá. */
  onSelect: (planId: string) => Promise<void>;
  onBack: () => void;
}

/** Elegir un plan predefinido como punto de partida de la rutina. */
export function PlanStep({ onSelect, onBack }: PlanStepProps) {
  const { colors } = useTheme();
  const catalog = useExerciseStore((s) => s.catalog);
  const { trainingLocation, injuries } = useProfileStore((s) => s.profile);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const catalogList = useMemo(() => Object.values(catalog), [catalog]);
  // Cada plan ya armado para este usuario: así la lista muestra lo que realmente va a recibir.
  const built = useMemo(
    () =>
      new Map(
        PLAN_TEMPLATES.map((plan) => [plan.id, buildPlan(plan, catalogList, { trainingLocation, injuries })] as const),
      ),
    [catalogList, trainingLocation, injuries],
  );

  const choose = async (plan: PlanTemplate) => {
    setBusyId(plan.id);
    setError(null);
    try {
      await onSelect(plan.id);
    } catch (e) {
      setError(getFriendlyErrorMessage(e));
      setBusyId(null);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.text }]}>Elegí un plan</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Se crea la rutina con sus días y ejercicios, y después podés cambiar lo que quieras.
        {trainingLocation
          ? ` Lo adaptamos a tu equipamiento (${TRAINING_LOCATION_LABELS[trainingLocation].title.toLowerCase()}).`
          : ' Si indicás dónde entrenás en Ajustes, lo adaptamos a tu equipamiento.'}
      </Text>

      {catalogList.length === 0 && <Text style={[styles.caption, { color: colors.textMuted }]}>Cargando ejercicios…</Text>}

      {PLAN_TEMPLATES.map((plan) => {
        const result = built.get(plan.id);
        const expanded = expandedId === plan.id;
        const changes = result?.adaptations.length ?? 0;
        return (
          <Card key={plan.id}>
            <View style={styles.row}>
              <View style={[styles.daysTile, { backgroundColor: colors.primaryMuted }]}>
                <Text mono style={[styles.daysTileText, { color: colors.primaryStrong }]}>
                  {plan.daysPerWeek}d
                </Text>
              </View>
              <View style={styles.planInfo}>
                <Text style={[styles.name, { color: colors.text }]}>{plan.name}</Text>
                <View style={styles.metaRow}>
                  <Badge label={LEVEL_LABELS[plan.level]} tone={plan.level === 'beginner' ? 'success' : 'neutral'} />
                  <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
                  <Text style={[styles.caption, { color: colors.textMuted }]}>
                    {plan.daysPerWeek} días por semana · {plan.days.length} {plan.days.length === 1 ? 'sesión' : 'sesiones'} distintas
                  </Text>
                </View>
              </View>
            </View>
            <Text style={[styles.caption, { color: colors.textMuted }]}>{plan.description}</Text>
            {changes > 0 && (
              <Text style={[styles.caption, { color: colors.primary }]}>
                Se adapta a tu equipamiento: {changes} {changes === 1 ? 'ejercicio cambia' : 'ejercicios cambian'}.
              </Text>
            )}

            <Button
              title={expanded ? 'Ocultar ejercicios' : 'Ver ejercicios'}
              icon={expanded ? 'chevron-up' : 'chevron-down'}
              variant="secondary"
              onPress={() => setExpandedId(expanded ? null : plan.id)}
            />
            {expanded &&
              result?.days.map((day) => (
                <View key={day.name} style={[styles.day, { backgroundColor: colors.surfaceMuted }]}>
                  <Text style={[styles.dayName, { color: colors.text }]}>{day.name}</Text>
                  {day.exercises.map((e, index) => (
                    <View key={e.exerciseId} style={styles.exerciseRow}>
                      {e.supersetGroup !== null && <Ionicons name="link" size={12} color={colors.primary} />}
                      <Text style={[styles.exercise, { color: colors.text }]} numberOfLines={1}>
                        {index + 1}. {catalog[e.exerciseId]?.name ?? 'Ejercicio'}
                      </Text>
                      <Text mono style={[styles.caption, { color: colors.textMuted }]}>
                        {e.targetSets} × {e.repRangeMin === e.repRangeMax ? e.repRangeMin : `${e.repRangeMin}-${e.repRangeMax}`}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}

            <Button
              title="Usar este plan"
              icon="checkmark"
              loading={busyId === plan.id}
              disabled={busyId !== null || catalogList.length === 0}
              onPress={() => void choose(plan)}
            />
          </Card>
        );
      })}

      {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}
      <Button title="Volver" icon="arrow-back" variant="secondary" disabled={busyId !== null} onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  heading: { fontSize: fontSize.xl, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  daysTile: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  daysTileText: { fontSize: fontSize.sm, fontWeight: '700' },
  planInfo: { flex: 1, gap: spacing.xs },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  name: { fontSize: fontSize.lg, fontWeight: '700' },
  day: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.md },
  dayName: { fontSize: fontSize.sm, fontWeight: '800', textTransform: 'uppercase' },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  exercise: { flex: 1, fontSize: fontSize.sm },
});
