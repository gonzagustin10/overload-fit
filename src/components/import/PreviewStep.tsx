import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { useMemo } from 'react';

import { useProfileStore } from '../../store/useProfileStore';
import { WEIGHT_UNITS, type WeightUnit } from '../../types/types';
import { formatWeight } from '../../utils/format';
import { buildPreviewRows } from '../../utils/import/previewRows';
import type { ImportAnalysis } from '../../utils/import/analyzeImport';
import { WEIGHT_UNIT_LABELS } from '../../utils/labels';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

const PREVIEW_ROWS = 6;

const formatDate = (iso: string | null): string =>
  iso ? new Date(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

interface PreviewStepProps {
  fileName: string;
  analysis: ImportAnalysis;
  fileUnit: WeightUnit;
  onUnitChange: (unit: WeightUnit) => void;
  error: string | null;
  onResolve: () => void;
  onImport: () => void;
  onBack: () => void;
}

/** Paso 2: qué se encontró en el archivo, antes de guardar nada. */
export function PreviewStep({ fileName, analysis, fileUnit, onUnitChange, error, onResolve, onImport, onBack }: PreviewStepProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const { totals, warnings, unmatched, matched, duplicateCount } = analysis;
  const rows = useMemo(() => buildPreviewRows(analysis.workouts, PREVIEW_ROWS), [analysis.workouts]);
  const pending = unmatched.length;
  const nothingNew = totals.workouts === 0;

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.text }]}>Revisá lo que encontramos</Text>
      <Card style={styles.fileCard}>
        <Ionicons name="document-text-outline" size={28} color={colors.success} />
        <Text style={[styles.caption, styles.fileName, { color: colors.text }]} numberOfLines={1}>
          {fileName}
        </Text>
      </Card>

      <Card>
        <View style={styles.stats}>
          <Stat label="Entrenamientos" value={String(totals.workouts)} />
          <Stat label="Ejercicios" value={String(totals.exercises)} />
          <Stat label="Series" value={String(totals.sets)} />
        </View>
        <Text style={[styles.caption, { color: colors.text }]}>
          {totals.workouts > 0 ? `Del ${formatDate(totals.from)} al ${formatDate(totals.to)}.` : 'No hay entrenamientos nuevos.'}
        </Text>
        {duplicateCount > 0 && (
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            {duplicateCount} {duplicateCount === 1 ? 'entrenamiento ya está' : 'entrenamientos ya están'} en tu historial: se omiten automáticamente.
          </Text>
        )}
      </Card>

      {rows.length > 0 && (
        <Card>
          <Text style={[styles.label, { color: colors.text }]}>Vista previa del archivo</Text>
          <View accessible accessibilityLabel={`Primeras ${rows.length} de ${totals.sets} series del archivo`}>
            <View style={[styles.tableRow, styles.rowBorder, { borderBottomColor: colors.border }]}>
              <Text style={[styles.th, styles.colDate, { color: colors.textMuted }]}>Fecha</Text>
              <Text style={[styles.th, styles.colExercise, { color: colors.textMuted }]}>Ejercicio</Text>
              <Text style={[styles.th, styles.colNum, { color: colors.textMuted }]}>{unit}</Text>
              <Text style={[styles.th, styles.colNum, { color: colors.textMuted }]}>Reps</Text>
            </View>
            {rows.map((r, i) => (
              <View
                key={i}
                style={[styles.tableRow, i < rows.length - 1 && styles.rowBorder, { borderBottomColor: colors.border }]}
              >
                <Text mono style={[styles.td, styles.colDate, { color: colors.textMuted }]}>
                  {new Date(r.date).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' })}
                </Text>
                <Text style={[styles.td, styles.colExercise, { color: colors.text }]} numberOfLines={1}>
                  {r.exercise}
                </Text>
                <Text mono style={[styles.td, styles.colNum, { color: colors.text }]}>
                  {formatWeight(r.weightKg, unit)}
                </Text>
                <Text mono style={[styles.td, styles.colNum, { color: colors.text }]}>
                  {r.reps}
                </Text>
              </View>
            ))}
          </View>
          <Text mono style={[styles.caption, { color: colors.textMuted }]}>
            Mostrando {rows.length} de {totals.sets.toLocaleString('es-AR')} series
          </Text>
        </Card>
      )}

      {analysis.weightUnitAsked && (
        <Card>
          <Text style={[styles.label, { color: colors.text }]}>¿En qué unidad están los pesos del archivo?</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            El archivo no lo indica. Si lo ves mal, cambialo y los pesos se recalculan.
          </Text>
          <View style={styles.chips}>
            {WEIGHT_UNITS.map((unit) => (
              <Chip key={unit} label={WEIGHT_UNIT_LABELS[unit]} selected={fileUnit === unit} onPress={() => onUnitChange(unit)} />
            ))}
          </View>
        </Card>
      )}

      {!nothingNew && (
        <Card>
          <Text style={[styles.label, { color: colors.text }]}>Ejercicios</Text>
          <Text style={[styles.caption, { color: colors.text }]}>
            {matched.size} {matched.size === 1 ? 'coincide' : 'coinciden'} con los de la app.
          </Text>
          {pending > 0 ? (
            <Text style={[styles.caption, { color: colors.primary }]}>
              {pending} {pending === 1 ? 'necesita' : 'necesitan'} tu ayuda: elegí con cuál se emparejan, crealos como propios u omitilos.
            </Text>
          ) : (
            <Text style={[styles.caption, { color: colors.success }]}>Todos se emparejaron solos.</Text>
          )}
        </Card>
      )}

      {(warnings.distanceOnlySets > 0 || warnings.invalidSets > 0 || warnings.unreadableRows > 0) && (
        <Card>
          <Text style={[styles.label, { color: colors.text }]}>No se importa</Text>
          {warnings.distanceOnlySets > 0 && (
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              • {warnings.distanceOnlySets} series de cardio (solo distancia): la app registra peso y repeticiones.
            </Text>
          )}
          {warnings.invalidSets > 0 && (
            <Text style={[styles.caption, { color: colors.textMuted }]}>• {warnings.invalidSets} series con valores imposibles.</Text>
          )}
          {warnings.unreadableRows > 0 && (
            <Text style={[styles.caption, { color: colors.textMuted }]}>• {warnings.unreadableRows} filas con una fecha que no se pudo leer.</Text>
          )}
        </Card>
      )}

      {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}

      {nothingNew ? (
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Todo lo del archivo ya está en tu historial, así que no hay nada para importar.
        </Text>
      ) : pending > 0 ? (
        <>
          <Button title={`Resolver ${pending} ${pending === 1 ? 'ejercicio' : 'ejercicios'}`} icon="arrow-forward" size="lg" fullWidth onPress={onResolve} />
          <Button title="Importar sin resolver (se omiten esos ejercicios)" variant="secondary" fullWidth onPress={onImport} />
        </>
      ) : (
        <Button title={`Importar ${totals.workouts} ${totals.workouts === 1 ? 'entrenamiento' : 'entrenamientos'}`} icon="checkmark" size="lg" fullWidth onPress={onImport} />
      )}
      <Button title="Elegir otro archivo" variant="secondary" fullWidth onPress={onBack} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surfaceMuted }]}>
      <Text mono style={[styles.statValue, { color: colors.text }]}>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  heading: { fontSize: fontSize.xl, fontWeight: '800' },
  caption: { fontSize: fontSize.sm },
  label: { fontSize: fontSize.md, fontWeight: '700' },
  fileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fileName: { flex: 1, fontWeight: '600' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, alignItems: 'center', gap: 2, borderRadius: radius.md, paddingVertical: spacing.md },
  statValue: { fontSize: fontSize.xl, fontWeight: '700' },
  statLabel: { fontSize: 11, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth },
  th: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  td: { fontSize: fontSize.xs },
  colDate: { width: 44 },
  colExercise: { flex: 1 },
  colNum: { width: 48, textAlign: 'right' },
});
