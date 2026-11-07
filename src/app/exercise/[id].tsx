import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { LineChart } from '../../components/charts/LineChart';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { StateView } from '../../components/ui/StateView';
import { ExerciseDetailSkeleton } from '../../components/exercises/Skeleton';
import { ExerciseThumb } from '../../components/exercises/ExerciseThumb';
import { InjuryCaution } from '../../components/exercises/InjuryCaution';
import { ExerciseRankCard } from '../../components/ranks/ExerciseRankCard';
import { SetPill } from '../../components/workout/SetPill';
import { TextField } from '../../components/ui/TextField';
import { getExerciseGuide } from '../../data/exerciseGuides';
import { MAX_NOTE_LENGTH } from '../../db/repositories/ExerciseNoteRepository';
import { useExerciseDetail, type ExerciseDetail } from '../../hooks/useExerciseDetail';
import { useProfileStore } from '../../store/useProfileStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import {
  availableMetrics,
  filterByRange,
  PROGRESS_METRIC_LABELS,
  PROGRESS_RANGE_LABELS,
  PROGRESS_RANGES,
  progressSeries,
  sessionTrend,
  type ProgressMetric,
  type ProgressRange,
  type SessionTrend,
} from '../../utils/exerciseProgress';
import { formatAxisDate } from '../../utils/chartAxis';
import { formatKg, formatShortDate, formatWeight } from '../../utils/format';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { Text } from '../../components/ui/Text';

type Tab = 'summary' | 'guide' | 'history';
const TABS: readonly { key: Tab; label: string }[] = [
  { key: 'summary', label: 'Resumen' },
  { key: 'guide', label: 'Guía' },
  { key: 'history', label: 'Historial' },
];

export default function ExerciseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, reload, saveNote } = useExerciseDetail(id);
  const [tab, setTab] = useState<Tab>('summary');
  const { colors } = useTheme();

  if (state.status === 'loading') return <ExerciseDetailSkeleton />;
  if (state.status === 'not_found') {
    return <StateView icon="help-circle-outline" title="No encontramos este ejercicio" actionLabel="Volver" onAction={() => router.back()} />;
  }
  if (state.status === 'error') {
    return (
      <StateView
        icon="alert-circle-outline"
        title="No se pudo cargar el ejercicio"
        message={state.message}
        actionLabel="Reintentar"
        onAction={() => void reload()}
      />
    );
  }

  const { exercise } = state.data;
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: exercise.name }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <ExerciseThumb equipment={exercise.equipment} size={52} />
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · {EQUIPMENT_LABELS[exercise.equipment]}
          </Text>
          {exercise.isCustom && <Badge label="Propio" tone="success" />}
        </View>
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((t) => (
            <Chip key={t.key} label={t.label} selected={tab === t.key} onPress={() => setTab(t.key)} />
          ))}
        </View>

        {tab === 'summary' && <SummaryTab data={state.data} />}
        {tab === 'guide' && <GuideTab data={state.data} onSaveNote={saveNote} />}
        {tab === 'history' && <HistoryTab data={state.data} />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SummaryTab({ data }: { data: ExerciseDetail }) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const metrics = availableMetrics(data.history);
  const [selected, setSelected] = useState<ProgressMetric | null>(null);
  const metric = selected && metrics.includes(selected) ? selected : (metrics[0] ?? 'reps');
  const [range, setRange] = useState<ProgressRange>('all');
  const allPoints = progressSeries(data.history, metric);
  const points = filterByRange(allPoints, range);
  const trend = sessionTrend(data.history);
  const { records } = data;

  if (data.history.length === 0) {
    return (
      <Card style={styles.empty}>
        <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name="trending-up-outline" size={22} color={colors.textMuted} />
        </View>
        <Text style={[styles.subtitle, { color: colors.text }]}>Todavía no hiciste este ejercicio</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Cuando completes series en un entrenamiento vas a ver acá tus récords y tu evolución.
        </Text>
      </Card>
    );
  }

  const weight = (kg: number) => `${formatWeight(kg, unit)} ${unit}`;
  const formatY = (value: number) => (metric === 'reps' ? String(Math.round(value)) : formatWeight(Math.round(value), unit));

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

      <Text style={[styles.section, { color: colors.textMuted }]}>Tus récords</Text>
      <View style={styles.grid}>
        <SessionsTile total={data.history.length} trend={trend} />
        {records.heaviest && (
          <RecordCard
            label="Mayor peso"
            icon="trophy-outline"
            value={weight(records.heaviest.weightKg)}
            detail={`× ${records.heaviest.reps} · ${formatShortDate(records.heaviest.startedAt)}`}
          />
        )}
        {records.bestOneRepMax && (
          <RecordCard
            label="1RM estimado"
            icon="trending-up-outline"
            value={weight(records.bestOneRepMax.oneRepMaxKg)}
            detail={`${weight(records.bestOneRepMax.weightKg)} × ${records.bestOneRepMax.reps}`}
          />
        )}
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
        {!records.heaviest && records.mostReps && (
          <RecordCard
            label="Más repeticiones"
            value={`${records.mostReps.reps} reps`}
            detail={formatShortDate(records.mostReps.startedAt)}
          />
        )}
      </View>
      {records.bestOneRepMax && (
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          El 1RM estimado es el peso que podrías levantar una vez, calculado con la fórmula de Epley a partir de tu mejor
          serie: peso × (1 + reps / 30).
        </Text>
      )}

      <Text style={[styles.section, { color: colors.textMuted }]}>Evolución</Text>
      <Card>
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
        {points.length === 0 ? (
          <Text style={[styles.caption, styles.noData, { color: colors.textMuted }]}>Sin sesiones en este rango.</Text>
        ) : (
          <LineChart
            points={points}
            formatY={formatY}
            formatX={formatAxisDate}
            accessibilityLabel={`${PROGRESS_METRIC_LABELS[metric]}: ${points.length} ${points.length === 1 ? 'sesión' : 'sesiones'} (${PROGRESS_RANGE_LABELS[range]}).`}
          />
        )}
        <Text mono style={[styles.caption, { color: colors.textMuted }]}>
          {points.length} {points.length === 1 ? 'sesión' : 'sesiones'} · {PROGRESS_METRIC_LABELS[metric]}
          {metric === 'reps' ? '' : ` (${unit})`}
        </Text>
      </Card>
    </>
  );
}

function SessionsTile({ total, trend }: { total: number; trend: SessionTrend }) {
  const { colors } = useTheme();
  // Sin período anterior con datos no hay contra qué comparar: se oculta la tendencia.
  const showTrend = trend.previous > 0;
  const up = trend.delta > 0;
  const flat = trend.delta === 0;
  const tone = flat ? colors.textMuted : up ? colors.success : colors.danger;
  const sign = up ? '+' : '';
  const trendText = `${sign}${trend.delta} vs 30 d previos`;
  return (
    <View
      style={[styles.record, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
      accessible
      accessibilityLabel={`Sesiones: ${total}${showTrend ? `, ${trendText}` : ''}`}
    >
      <View style={styles.recordHead}>
        <Ionicons name="calendar-outline" size={14} color={colors.primary} />
        <Text style={[styles.recordLabel, { color: colors.textMuted }]} numberOfLines={1}>
          Sesiones
        </Text>
      </View>
      <Text mono style={[styles.recordValue, { color: colors.text }]} numberOfLines={1}>
        {total}
      </Text>
      {showTrend && (
        <View style={styles.recordHead}>
          <Ionicons name={flat ? 'remove-outline' : up ? 'trending-up-outline' : 'trending-down-outline'} size={12} color={tone} />
          <Text mono style={[styles.recordDetail, { color: tone }]} numberOfLines={1}>
            {trendText}
          </Text>
        </View>
      )}
    </View>
  );
}

function RecordCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.record, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
      accessible
      accessibilityLabel={`${label}: ${value}, ${detail}`}
    >
      <View style={styles.recordHead}>
        {icon && <Ionicons name={icon} size={14} color={colors.primary} />}
        <Text style={[styles.recordLabel, { color: colors.textMuted }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text mono style={[styles.recordValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text mono style={[styles.recordDetail, { color: colors.textMuted }]} numberOfLines={1}>
        {detail}
      </Text>
    </View>
  );
}

function GuideTab({ data, onSaveNote }: { data: ExerciseDetail; onSaveNote: (text: string) => Promise<void> }) {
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
      <Card>
        <Text style={[styles.subtitle, { color: colors.text }]}>Músculos</Text>
        <InjuryCaution exerciseId={exercise.id} />
        <View style={styles.muscleRow}>
          <ExerciseThumb equipment={exercise.equipment} size={52} />
          <View style={styles.musclePills}>
            <View style={[styles.musclePill, { backgroundColor: colors.primary }]}>
              <Text style={[styles.musclePillText, { color: colors.primaryText }]}>{MUSCLE_GROUP_LABELS[exercise.muscleGroup]}</Text>
            </View>
            {exercise.secondaryMuscleGroups.map((m) => (
              <View key={m} style={[styles.musclePill, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[styles.musclePillText, { color: colors.textMuted }]}>{MUSCLE_GROUP_LABELS[m]}</Text>
              </View>
            ))}
          </View>
        </View>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Principal: {MUSCLE_GROUP_LABELS[exercise.muscleGroup]}
          {exercise.secondaryMuscleGroups.length > 0
            ? ` · Secundarios: ${exercise.secondaryMuscleGroups.map((m) => MUSCLE_GROUP_LABELS[m]).join(', ')}`
            : ''}
          {` · Equipamiento: ${EQUIPMENT_LABELS[exercise.equipment]}`}
        </Text>
      </Card>

      {guide ? (
        <Card>
          <Text style={[styles.subtitle, { color: colors.text }]}>Cómo se hace</Text>
          {guide.steps.map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={[styles.stepNumber, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[styles.stepNumberText, { color: colors.primary }]}>{i + 1}</Text>
              </View>
              <Text style={[styles.body, styles.flex, { color: colors.text }]}>{step}</Text>
            </View>
          ))}
          <View style={[styles.tip, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.body, { color: colors.text }]}>
              <Text style={styles.bold}>Clave: </Text>
              {guide.tip}
            </Text>
          </View>
        </Card>
      ) : (
        <Text style={[styles.caption, { color: colors.textMuted }]}>Los ejercicios propios no tienen guía.</Text>
      )}

      <Card>
        <Text style={[styles.subtitle, { color: colors.text }]}>Tu nota</Text>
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

function HistoryTab({ data }: { data: ExerciseDetail }) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);

  if (data.history.length === 0) {
    return <Text style={[styles.caption, { color: colors.textMuted }]}>Todavía no hay sesiones con este ejercicio.</Text>;
  }

  return (
    <>
      {data.history.map((entry) => (
        <Card
          key={entry.workoutLogId}
          onPress={() => router.push({ pathname: '/session/[id]', params: { id: entry.workoutLogId } })}
          accessibilityLabel={`Sesión ${entry.splitDayName} del ${formatShortDate(entry.startedAt)}`}
        >
          <View style={styles.headerRow}>
            <Text style={[styles.subtitle, styles.flex, { color: colors.text }]} numberOfLines={1}>
              {entry.splitDayName}
            </Text>
            <Text mono style={[styles.caption, { color: colors.textMuted }]}>
              {formatShortDate(entry.startedAt)}
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
          </View>
          <View style={styles.sets}>
            {entry.sets.map((s) => (
              <SetPill key={s.id} weightKg={s.weightKg} reps={s.reps} setType={s.setType} done={s.isCompleted} unit={unit} />
            ))}
          </View>
          {entry.estimatedOneRepMaxKg !== null && (
            <Text mono style={[styles.caption, { color: colors.textMuted }]}>
              1RM est. {formatWeight(entry.estimatedOneRepMaxKg, unit)} {unit} · Volumen {formatKg(entry.totalVolumeKg, unit)}
            </Text>
          )}
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  meta: { flex: 1, fontSize: fontSize.sm },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  section: { fontSize: 13, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase', marginTop: spacing.sm, paddingHorizontal: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  record: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  recordHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  recordLabel: { flexShrink: 1, fontSize: 11, fontWeight: '600' },
  recordValue: { fontSize: fontSize.xl, fontWeight: '700' },
  recordDetail: { fontSize: 11 },
  noData: { textAlign: 'center', paddingVertical: spacing.xl },
  empty: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyIcon: { width: 48, height: 48, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  musclePills: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  musclePill: { borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  musclePillText: { fontSize: fontSize.xs, fontWeight: '700' },
  subtitle: { fontSize: fontSize.md, fontWeight: '700' },
  body: { fontSize: fontSize.md, lineHeight: 22 },
  bold: { fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepNumber: { width: 26, height: 26, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { fontWeight: '800' },
  tip: { borderRadius: radius.md, padding: spacing.md },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
