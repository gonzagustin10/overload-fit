import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LineChart } from '../../components/charts/LineChart';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionTitle } from '../../components/ui/SectionTitle';
import { StatTile } from '../../components/ui/StatTile';
import { StateView } from '../../components/ui/StateView';
import { ExerciseDetailSkeleton } from '../../components/exercises/Skeleton';
import { ExerciseThumb } from '../../components/exercises/ExerciseThumb';
import { GripFilterBar } from '../../components/exercises/GripFilterBar';
import { InjuryCaution } from '../../components/exercises/InjuryCaution';
import { ExerciseRankCard } from '../../components/ranks/ExerciseRankCard';
import { TextField } from '../../components/ui/TextField';
import { getExerciseGuide } from '../../data/exerciseGuides';
import { MAX_NOTE_LENGTH } from '../../db/repositories/ExerciseNoteRepository';
import { useExerciseDetail, type ExerciseDetail } from '../../hooks/useExerciseDetail';
import { useProfileStore } from '../../store/useProfileStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { SetType, WeightUnit } from '../../types/types';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import {
  availableMetrics,
  filterByRange,
  PROGRESS_METRIC_LABELS,
  PROGRESS_RANGE_LABELS,
  PROGRESS_RANGES,
  progressSeries,
  seriesPercentChange,
  sessionTrend,
  type ProgressMetric,
  type ProgressRange,
} from '../../utils/exerciseProgress';
import { formatAxisDate } from '../../utils/chartAxis';
import { formatKg, formatShortDate, formatWeight } from '../../utils/format';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS, SET_TYPE_LABELS } from '../../utils/labels';
import { Text } from '../../components/ui/Text';

/**
 * Detalle de ejercicio. Orden de v0: header con Volver, "Músculos trabajados", tiles, "Progreso",
 * "Historial". Debajo (secundario) quedan las funciones propias de la app: rango, más récords, guía y nota.
 */
export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, reload, saveNote, grips, gripFilter, setGripFilter } = useExerciseDetail(id);
  const { colors } = useTheme();

  // Cada estado dibuja su propio ScreenHeader con "Volver" (el header nativo está oculto).
  if (state.status === 'loading') {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Ejercicio" back />
        <ExerciseDetailSkeleton />
      </View>
    );
  }
  if (state.status === 'not_found') {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Ejercicio" back />
        <StateView icon="help-circle-outline" title="No encontramos este ejercicio" actionLabel="Volver" onAction={() => router.back()} />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={[styles.flex, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Ejercicio" back />
        <StateView
          icon="alert-circle-outline"
          title="No se pudo cargar el ejercicio"
          message={state.message}
          actionLabel="Reintentar"
          onAction={() => void reload()}
        />
      </View>
    );
  }

  const { exercise } = state.data;
  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          title={exercise.name}
          subtitle={`${MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · ${EQUIPMENT_LABELS[exercise.equipment]}`}
          back
          action={exercise.isCustom ? <Badge label="Propio" tone="success" /> : undefined}
        />
        <View style={styles.body}>
          <MusclesPanel exercise={exercise} />
          {grips.length > 1 && <GripFilterBar grips={grips} value={gripFilter} onChange={setGripFilter} />}
          <ProgressBlocks data={state.data} />
          <HistoryBlock data={state.data} />
          <ExtraRecords data={state.data} />
          <GuideBlock data={state.data} onSaveNote={saveNote} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Panel "Músculos trabajados": miniatura de 56 px + píldora principal + secundarias. */
function MusclesPanel({ exercise }: { exercise: ExerciseDetail['exercise'] }) {
  const { colors } = useTheme();
  const secondary = exercise.secondaryMuscleGroups.map((m) => MUSCLE_GROUP_LABELS[m]);
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: 16 }]}>
      <SectionTitle>Músculos trabajados</SectionTitle>
      <InjuryCaution exerciseId={exercise.id} />
      <View
        style={styles.muscleRow}
        accessible
        accessibilityLabel={`Principal: ${MUSCLE_GROUP_LABELS[exercise.muscleGroup]}${secondary.length ? `. Secundarios: ${secondary.join(', ')}` : ''}. Equipamiento: ${EQUIPMENT_LABELS[exercise.equipment]}`}
      >
        <ExerciseThumb equipment={exercise.equipment} size={56} />
        <View style={styles.musclePills}>
          <View style={[styles.musclePill, { backgroundColor: colors.primary }]}>
            <Text style={[styles.musclePillText, { color: colors.primaryText }]}>{MUSCLE_GROUP_LABELS[exercise.muscleGroup]}</Text>
          </View>
          {secondary.map((m) => (
            <View key={m} style={[styles.musclePill, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.musclePillText, styles.pillSecondary, { color: colors.textMuted }]}>{m}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** Tiles (Mejor marca / 1RM est. / Sesiones) + gráfico de progreso, en el orden de v0. */
function ProgressBlocks({ data }: { data: ExerciseDetail }) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const metrics = availableMetrics(data.history);
  const [selected, setSelected] = useState<ProgressMetric | null>(null);
  const metric = selected && metrics.includes(selected) ? selected : (metrics[0] ?? 'reps');
  const [range, setRange] = useState<ProgressRange>('all');
  const points = filterByRange(progressSeries(data.history, metric), range);
  const { records } = data;
  const oneRmChange = seriesPercentChange(progressSeries(data.history, 'one_rep_max'));
  const formatY = (value: number) => (metric === 'reps' ? String(Math.round(value)) : formatWeight(Math.round(value), unit));
  const empty = data.history.length === 0;

  return (
    <>
      <View style={styles.tiles}>
        <StatTile
          label="Mejor marca"
          icon="trophy-outline"
          value={records.heaviest ? formatWeight(records.heaviest.weightKg, unit) : records.mostReps ? String(records.mostReps.reps) : '—'}
          unit={records.heaviest ? `× ${records.heaviest.reps}` : records.mostReps ? 'reps' : undefined}
        />
        <StatTile
          label="1RM est."
          icon="trending-up-outline"
          value={records.bestOneRepMax ? formatWeight(records.bestOneRepMax.oneRepMaxKg, unit) : '—'}
          trend={oneRmChange !== null && oneRmChange > 0 ? `+${oneRmChange}%` : undefined}
        />
        <StatTile label="Sesiones" value={String(data.history.length)} />
      </View>

      <View>
        <SectionTitle action={<Text style={[styles.rangeHint, { color: colors.textMuted }]}>{PROGRESS_RANGE_LABELS[range]}</Text>}>
          {`Progreso (${PROGRESS_METRIC_LABELS[metric]})`}
        </SectionTitle>
        <View style={[styles.panel, styles.chartPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {empty ? (
            <View style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="trending-up-outline" size={22} color={colors.textMuted} />
              </View>
              <Text style={[styles.subtitle, { color: colors.text }]}>Todavía no hiciste este ejercicio</Text>
              <Text style={[styles.caption, styles.centered, { color: colors.textMuted }]}>
                Cuando completes series en un entrenamiento vas a ver acá tus récords y tu evolución.
              </Text>
            </View>
          ) : points.length === 0 ? (
            <Text style={[styles.caption, styles.noData, { color: colors.textMuted }]}>Sin sesiones en este rango.</Text>
          ) : (
            <LineChart
              points={points}
              height={160}
              formatY={formatY}
              formatX={formatAxisDate}
              accessibilityLabel={`${PROGRESS_METRIC_LABELS[metric]}: ${points.length} ${points.length === 1 ? 'sesión' : 'sesiones'} (${PROGRESS_RANGE_LABELS[range]}).`}
            />
          )}
          {!empty && (
            <View style={styles.chartControls}>
              {metrics.length > 1 && (
                <View style={styles.tabs}>
                  {metrics.map((m) => (
                    <Chip key={m} label={PROGRESS_METRIC_LABELS[m]} selected={m === metric} onPress={() => setSelected(m)} />
                  ))}
                </View>
              )}
              <View style={styles.tabs} accessibilityRole="tablist">
                {PROGRESS_RANGES.map((r) => (
                  <Chip key={r} label={PROGRESS_RANGE_LABELS[r]} selected={r === range} onPress={() => setRange(r)} />
                ))}
              </View>
              <Text mono style={[styles.caption, { color: colors.textMuted }]}>
                {points.length} {points.length === 1 ? 'sesión' : 'sesiones'} · {PROGRESS_METRIC_LABELS[metric]}
                {metric === 'reps' ? '' : ` (${unit})`}
              </Text>
            </View>
          )}
        </View>
      </View>
    </>
  );
}

/** Historial: Panel con divisores; fecha, "Mejor: …" y series numeradas. Cada fila abre la sesión. */
function HistoryBlock({ data }: { data: ExerciseDetail }) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);

  return (
    <View>
      <SectionTitle>Historial</SectionTitle>
      {data.history.length === 0 ? (
        <Text style={[styles.caption, styles.inset, { color: colors.textMuted }]}>Todavía no hay sesiones con este ejercicio.</Text>
      ) : (
        <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, overflow: 'hidden' }]}>
          {data.history.map((entry, index) => {
            const top = entry.topWeightKg ?? 0;
            const topSet = [...entry.sets].filter((s) => s.weightKg === top).sort((a, b) => b.reps - a.reps)[0];
            const best =
              top > 0
                ? `${formatWeight(top, unit)} ${unit}${topSet ? ` × ${topSet.reps}` : ''}`
                : `${Math.max(0, ...entry.sets.map((s) => s.reps))} reps`;
            return (
              <Pressable
                key={entry.workoutLogId}
                accessibilityRole="button"
                accessibilityLabel={`Sesión ${entry.splitDayName} del ${formatShortDate(entry.startedAt)}`}
                onPress={() => router.push({ pathname: '/session/[id]', params: { id: entry.workoutLogId } })}
                style={({ pressed }) => [
                  styles.historyRow,
                  index > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <View style={styles.historyHead}>
                  <Text style={[styles.historyDate, { color: colors.text }]}>{formatShortDate(entry.startedAt)}</Text>
                  <Text style={[styles.historyBest, { color: colors.textMuted }]}>Mejor: {best}</Text>
                </View>
                <View style={styles.sets}>
                  {entry.sets.map((s, i) => (
                    <HistorySetPill key={s.id} index={i + 1} weightKg={s.weightKg} reps={s.reps} setType={s.setType} done={s.isCompleted} unit={unit} />
                  ))}
                </View>
                {/* Datos que v0 no muestra pero la app sí: línea secundaria. */}
                <Text mono style={[styles.historyMeta, { color: colors.textMuted }]} numberOfLines={1}>
                  {entry.splitDayName}
                  {entry.estimatedOneRepMaxKg !== null ? ` · 1RM est. ${formatWeight(entry.estimatedOneRepMaxKg, unit)} ${unit}` : ''}
                  {` · Vol. ${formatKg(entry.totalVolumeKg, unit)}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Serie de v0 ("1· 80 × 8"); conserva el tipo de serie y las no completadas. */
function HistorySetPill({
  index,
  weightKg,
  reps,
  setType,
  done,
  unit,
}: {
  index: number;
  weightKg: number;
  reps: number;
  setType: SetType;
  done: boolean;
  unit: WeightUnit;
}) {
  const { colors } = useTheme();
  const special = setType !== 'normal';
  const prefix = special ? `${SET_TYPE_LABELS[setType].short} · ` : '';
  const value = `${prefix}${weightKg > 0 ? `${formatWeight(weightKg, unit)} × ` : ''}${reps}`;
  const typeName = special ? `${SET_TYPE_LABELS[setType].name}, ` : '';
  return (
    <View
      style={[styles.setPill, { backgroundColor: special ? colors.primaryMuted : colors.surfaceMuted }, !done && styles.notDone]}
      accessibilityLabel={`Serie ${index}: ${typeName}${weightKg > 0 ? `${formatWeight(weightKg, unit)} ${unit} por ` : ''}${reps} repeticiones${done ? '' : ', no completada'}`}
    >
      <Text mono style={[styles.setPillText, { color: special ? colors.primaryStrong : colors.text }]}>
        <Text mono style={[styles.setPillText, { color: colors.textMuted }]}>
          {index}·{' '}
        </Text>
        {value}
      </Text>
    </View>
  );
}

/** Funciones de la app que v0 no muestra (rango, récords extra, tendencia de sesiones), debajo del layout principal. */
function ExtraRecords({ data }: { data: ExerciseDetail }) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const { records } = data;
  if (data.history.length === 0) return null;
  const trend = sessionTrend(data.history);
  const showTrend = trend.previous > 0;
  const weight = (kg: number) => `${formatWeight(kg, unit)} ${unit}`;
  const hasExtra = records.bestSetVolume || records.bestSessionVolume || (records.heaviest && records.mostReps);

  return (
    <>
      <ExerciseRankCard
        exercise={data.exercise}
        best={
          records.bestOneRepMax
            ? { weightKg: records.bestOneRepMax.weightKg, reps: records.bestOneRepMax.reps, oneRepMaxKg: records.bestOneRepMax.oneRepMaxKg }
            : null
        }
      />
      <View>
        <SectionTitle>Más récords</SectionTitle>
        {hasExtra ? (
          <View style={styles.grid}>
            {records.bestSetVolume && (
              <RecordCard
                label="Serie de más volumen"
                value={formatKg(records.bestSetVolume.volumeKg, unit)}
                detail={`${weight(records.bestSetVolume.weightKg)} × ${records.bestSetVolume.reps}`}
              />
            )}
            {records.bestSessionVolume && (
              <RecordCard
                label="Sesión de más volumen"
                value={formatKg(records.bestSessionVolume.volumeKg, unit)}
                detail={formatShortDate(records.bestSessionVolume.startedAt)}
              />
            )}
            {records.heaviest && records.mostReps && (
              <RecordCard label="Más repeticiones" value={`${records.mostReps.reps} reps`} detail={formatShortDate(records.mostReps.startedAt)} />
            )}
          </View>
        ) : null}
        {showTrend && (
          <Text mono style={[styles.caption, styles.inset, { color: colors.textMuted, marginTop: 8 }]}>
            Sesiones: {trend.delta > 0 ? '+' : ''}
            {trend.delta} vs 30 d previos
          </Text>
        )}
        {records.bestOneRepMax && (
          <Text style={[styles.caption, styles.inset, { color: colors.textMuted, marginTop: 8 }]}>
            El 1RM estimado es el peso que podrías levantar una vez, calculado con la fórmula de Epley a partir de tu mejor serie: peso × (1 + reps /
            30).
          </Text>
        )}
      </View>
    </>
  );
}

function RecordCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.record, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
      accessible
      accessibilityLabel={`${label}: ${value}, ${detail}`}
    >
      <Text style={[styles.recordLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text mono style={[styles.recordValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text mono style={[styles.recordDetail, { color: colors.textMuted }]} numberOfLines={1}>
        {detail}
      </Text>
    </View>
  );
}

function GuideBlock({ data, onSaveNote }: { data: ExerciseDetail; onSaveNote: (text: string) => Promise<void> }) {
  const { colors } = useTheme();
  const { exercise } = data;
  const guide = getExerciseGuide(exercise.id);
  const [noteText, setNoteText] = useState(data.note?.note ?? '');
  const [saving, setSaving] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const dirty = noteText.trim() !== (data.note?.note ?? '');

  const save = async () => {
    setSaving(true);
    setNoteError(null);
    try {
      await onSaveNote(noteText);
      setSavedAt(Date.now());
    } catch (error) {
      setNoteError(getFriendlyErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {guide ? (
        <Card>
          <SectionTitle>Cómo se hace</SectionTitle>
          {guide.steps.map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[styles.stepNumberText, { color: colors.primary }]}>{i + 1}</Text>
              </View>
              <Text style={[styles.bodyText, styles.flex, { color: colors.text }]}>{step}</Text>
            </View>
          ))}
          <View style={[styles.tip, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.bodyText, { color: colors.text }]}>
              <Text style={styles.bold}>Clave: </Text>
              {guide.tip}
            </Text>
          </View>
        </Card>
      ) : (
        <Text style={[styles.caption, styles.inset, { color: colors.textMuted }]}>Los ejercicios propios no tienen guía.</Text>
      )}

      <Card>
        <SectionTitle>Tu nota</SectionTitle>
        <TextField
          value={noteText}
          onChangeText={(text) => {
            setNoteText(text);
            setSavedAt(null);
          }}
          placeholder="Ej.: asiento en 4, agarre en la marca"
          multiline
          maxLength={MAX_NOTE_LENGTH}
          error={noteError}
        />
        <Text style={[styles.caption, { color: colors.textMuted }]}>Se muestra en la tarjeta del ejercicio al entrenar.</Text>
        {dirty ? (
          <Button title="Guardar nota" icon="save-outline" variant="secondary" loading={saving} onPress={() => void save()} />
        ) : (
          savedAt !== null && <Text style={[styles.caption, { color: colors.success }]}>Nota guardada</Text>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 24 },
  // space-y-5 = 20, px-4 = 16
  body: { paddingHorizontal: spacing.lg, gap: 20 },
  panel: { borderWidth: 1, borderRadius: 16 },
  chartPanel: { paddingHorizontal: 12, paddingTop: 16, paddingBottom: 12, gap: 12 },
  chartControls: { gap: 8 },
  rangeHint: { fontSize: 12 },
  tiles: { flexDirection: 'row', gap: 8 },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  musclePills: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  musclePill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  musclePillText: { fontSize: 12, fontWeight: '700' },
  pillSecondary: { fontWeight: '600' },
  historyRow: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  historyHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  historyDate: { fontSize: 14, fontWeight: '600' },
  historyBest: { fontSize: 12, fontWeight: '600' },
  historyMeta: { fontSize: 11 },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  setPill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4 },
  setPillText: { fontSize: 12, fontWeight: '600' },
  notDone: { opacity: 0.45 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  record: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  recordLabel: { flexShrink: 1, fontSize: 11, fontWeight: '600' },
  recordValue: { fontSize: fontSize.xl, fontWeight: '700' },
  recordDetail: { fontSize: 11 },
  noData: { textAlign: 'center', paddingVertical: spacing.xl },
  empty: { alignItems: 'center', gap: 8, paddingVertical: spacing.xl },
  emptyIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  inset: { paddingHorizontal: spacing.xs },
  subtitle: { fontSize: fontSize.md, fontWeight: '700' },
  bodyText: { fontSize: fontSize.md, lineHeight: 22 },
  bold: { fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNumber: { width: 26, height: 26, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { fontWeight: '800' },
  tip: { borderRadius: radius.md, padding: spacing.md },
});
