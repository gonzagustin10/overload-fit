import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { ImportProgress, ImportSummary } from '../../services/importService';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

/** Mientras se guardan las sesiones. */
export function ProgressStep({ progress, onCancel }: { progress: ImportProgress | null; onCancel: () => void }) {
  const { colors } = useTheme();
  const done = progress?.workoutsDone ?? 0;
  const total = progress?.workoutsTotal ?? 0;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <View style={styles.container}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={[styles.heading, { color: colors.text }]}>Guardando tu historial…</Text>
      <View
        style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
        accessible
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        accessibilityLabel={`${done} de ${total} entrenamientos`}
      >
        <View style={[styles.bar, { backgroundColor: colors.primary, width: `${percent}%` }]} />
      </View>
      <Text mono style={[styles.caption, { color: colors.textMuted }]}>
        {done} de {total} entrenamientos. Un historial grande puede tardar unos minutos: no cierres la app.
      </Text>
      <Button title="Cancelar" variant="secondary" onPress={onCancel} />
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Si cancelás, lo que ya se guardó queda y podés importar de nuevo el mismo archivo: no se duplica nada.
      </Text>
    </View>
  );
}

/** Resultado de la importación. */
export function DoneStep({ summary, onViewHistory, onRestart }: { summary: ImportSummary; onViewHistory: () => void; onRestart: () => void }) {
  const { colors } = useTheme();
  const hasProblems = summary.failedWorkouts > 0 || summary.cancelled;

  const details = (
    <Card>
      <Text style={[styles.label, { color: colors.text }]}>
        {summary.importedWorkouts} {summary.importedWorkouts === 1 ? 'entrenamiento importado' : 'entrenamientos importados'} ({summary.importedSets} series)
      </Text>
      {summary.createdExercises > 0 && (
        <Text style={[styles.caption, { color: colors.text }]}>
          {summary.createdExercises} {summary.createdExercises === 1 ? 'ejercicio propio creado' : 'ejercicios propios creados'}.
        </Text>
      )}
      {summary.skippedExercises.length > 0 && (
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Omitidos ({summary.skippedSets > 0 ? `${summary.skippedSets} series` : 'sin series'}): {summary.skippedExercises.join(', ')}.
        </Text>
      )}
      {summary.emptyWorkouts > 0 && (
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          {summary.emptyWorkouts} {summary.emptyWorkouts === 1 ? 'entrenamiento no se guardó' : 'entrenamientos no se guardaron'} porque no quedó ninguna serie.
        </Text>
      )}
      {summary.failedWorkouts > 0 && (
        <Text style={[styles.caption, { color: colors.danger }]}>
          {summary.failedWorkouts} no se pudieron guardar{summary.firstError ? ` (${summary.firstError})` : ''}. Volvé a importar el mismo archivo para reintentar: lo ya guardado no se duplica.
        </Text>
      )}
    </Card>
  );

  return (
    <View style={styles.done}>
      <View style={[styles.badge, { backgroundColor: hasProblems ? colors.danger : colors.success }]}>
        <Ionicons name={hasProblems ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={32} color={colors.background} />
      </View>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.text }]}>
        {summary.cancelled ? 'Importación cancelada' : summary.failedWorkouts > 0 ? 'Importación incompleta' : '¡Importación completa!'}
      </Text>
      {summary.importedWorkouts > 0 && (
        <Text style={[styles.doneText, { color: colors.textMuted }]}>
          Sumamos {summary.importedWorkouts} {summary.importedWorkouts === 1 ? 'sesión' : 'sesiones'} a tu historial y recalculamos tus PRs y rangos.
        </Text>
      )}
      {/* Si algo falló, el detalle va antes del botón para que no se pase por alto. */}
      {hasProblems && <View style={styles.doneButton}>{details}</View>}
      <Button title="Ver historial" size="lg" fullWidth onPress={onViewHistory} style={styles.doneButton} />
      <Button title="Importar otro archivo" variant="secondary" fullWidth onPress={onRestart} />
      {!hasProblems && <View style={styles.doneButton}>{details}</View>}
      {summary.importedWorkouts > 0 && (
        <Text style={[styles.doneText, { color: colors.textMuted }]}>
          Tus pesos sugeridos ya parten de este historial, y se respaldan en la nube si tenés cuenta.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md, alignItems: 'stretch' },
  done: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  doneButton: { alignSelf: 'stretch', marginTop: spacing.md },
  heading: { fontSize: fontSize.xl, fontWeight: '700', textAlign: 'center' },
  doneText: { fontSize: fontSize.sm, textAlign: 'center' },
  badge: { width: 64, height: 64, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  caption: { fontSize: fontSize.sm },
  label: { fontSize: fontSize.md, fontWeight: '700' },
  track: { height: 10, borderRadius: 999, overflow: 'hidden' },
  bar: { height: 10, borderRadius: 999 },
});
