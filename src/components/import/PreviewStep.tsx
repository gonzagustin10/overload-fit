import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { useMemo } from 'react';

import { useExerciseStore } from '../../store/useExerciseStore';
import { useProfileStore } from '../../store/useProfileStore';
import { WEIGHT_UNITS, type WeightUnit } from '../../types/types';
import { formatWeight } from '../../utils/format';
import { buildMappingRows } from '../../utils/import/mappingRows';
import { buildPreviewRows } from '../../utils/import/previewRows';
import type { ImportAnalysis } from '../../utils/import/analyzeImport';
import { WEIGHT_UNIT_LABELS } from '../../utils/labels';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { SectionTitle } from '../ui/SectionTitle';
import { Text } from '../ui/Text';

const PREVIEW_ROWS = 6;
const MAPPING_ROWS = 8;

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
  const catalog = useExerciseStore((s) => s.catalog);
  const mappingRows = useMemo(
    () => buildMappingRows(analysis.workouts, matched, (id) => catalog[id]?.name, MAPPING_ROWS),
    [analysis.workouts, matched, catalog],
  );
  const pending = unmatched.length;
  const nothingNew = totals.workouts === 0;
  const matchedCount = matched.size;
  const exerciseTotal = matchedCount + pending;

  return (
    <View style={styles.container}>
      <Card style={styles.fileCard}>
        <Ionicons name="document-text-outline" size={32} color={colors.success} />
        <View style={styles.fileText}>
          <Text style={[styles.fileName, { color: colors.text }]} numberOfLines={1}>
            {fileName}
          </Text>
          <Text style={[styles.fileMeta, { color: colors.textMuted }]}>
            {totals.workouts} {totals.workouts === 1 ? 'sesión' : 'sesiones'} · {totals.sets.toLocaleString('es-AR')} series ·{' '}
            {totals.exercises} ejercicios
          </Text>
        </View>
      </Card>

      {!nothingNew && (
        <View>
          <SectionTitle>Vista previa y mapeo</SectionTitle>
          <Card style={styles.mapPanel}>
            {mappingRows.map((r, i) => (
              <View
                key={i}
                style={[styles.mapRow, i < mappingRows.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
              >
                <View style={styles.mapTop}>
                  <Text style={[styles.mapMeta, { color: colors.textMuted }]} numberOfLines={1}>
                    {new Date(r.date).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })} · {r.workout}
                  </Text>
                  <Text mono style={[styles.mapMeta, { color: colors.textMuted }]}>
                    {r.sets} series
                  </Text>
                </View>
                <View style={styles.mapBottom}>
                  <Text mono style={[styles.mapFrom, { color: colors.textMuted }]} numberOfLines={1}>
                    {r.exercise}
                  </Text>
                  <Ionicons name="arrow-forward" size={14} color={colors.primary} accessibilityLabel="se importa como" />
                  <Text style={[styles.mapTo, { color: r.mapped ? colors.text : colors.warning }]} numberOfLines={1}>
                    {r.mapped ?? 'Sin emparejar'}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
          <Text style={[styles.mapCaption, { color: colors.textMuted }]}>
            {pending === 0
              ? `Los ${exerciseTotal} ejercicios se mapearon automáticamente.`
              : `${matchedCount} de ${exerciseTotal} ejercicios se mapearon automáticamente. ${
                  pending === 1 ? 'El restante necesita' : `Los ${pending} restantes necesitan`
                } tu ayuda: elegí con cuál se emparejan, creálos como propios u omitilos.`}
          </Text>
        </View>
      )}

      {/* Secundario (no está en v0, se conserva): totales, avisos y detalle de series. */}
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
        <>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Todo lo del archivo ya está en tu historial, así que no hay nada para importar.
          </Text>
          <Button title="Cambiar archivo" variant="secondary" size="lg" fullWidth onPress={onBack} />
        </>
      ) : (
        <>
          <View style={styles.buttons}>
            <Button title="Cambiar archivo" variant="secondary" size="lg" onPress={onBack} style={styles.btnSecondary} />
            {pending > 0 ? (
              <Button
                title={`Resolver ${pending} ${pending === 1 ? 'ejercicio' : 'ejercicios'}`}
                size="lg"
                onPress={onResolve}
                style={styles.btnPrimary}
              />
            ) : (
              <Button
                title={`Importar ${totals.workouts} ${totals.workouts === 1 ? 'sesión' : 'sesiones'}`}
                size="lg"
                onPress={onImport}
                style={styles.btnPrimary}
              />
            )}
          </View>
          {pending > 0 && (
            <Button title="Importar sin resolver (se omiten esos ejercicios)" variant="secondary" fullWidth onPress={onImport} />
          )}
        </>
      )}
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
  container: { gap: 20 },
  caption: { fontSize: fontSize.sm },
  label: { fontSize: fontSize.md, fontWeight: '700' },
  fileCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  fileText: { flex: 1, minWidth: 0 },
  fileName: { fontSize: fontSize.sm, fontWeight: '600' },
  fileMeta: { fontSize: fontSize.xs },
  mapPanel: { padding: 0, gap: 0, overflow: 'hidden' },
  mapRow: { paddingHorizontal: spacing.md, paddingVertical: 10 },
  mapTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  mapMeta: { fontSize: 11, fontWeight: '600', flexShrink: 1 },
  mapBottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4 },
  mapFrom: { flex: 1, fontSize: fontSize.xs },
  mapTo: { flex: 1, textAlign: 'right', fontSize: fontSize.sm, fontWeight: '600' },
  mapCaption: { marginTop: spacing.sm, paddingHorizontal: spacing.xs, fontSize: fontSize.xs },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  btnSecondary: { flex: 1 },
  btnPrimary: { flex: 2 },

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
