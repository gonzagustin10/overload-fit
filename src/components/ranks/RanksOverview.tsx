import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RankBadge } from './RankBadge';
import { RankRequirements } from './RankRequirements';
import { Card } from '../ui/Card';
import { LoadingView, StateView } from '../ui/StateView';
import { useRankContext, useRanks, type RanksData } from '../../hooks/useRanks';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { formatWeight } from '../../utils/format';
import { MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { RANK_TIERS } from '../../utils/rankings';
import { Text } from '../ui/Text';

export function RanksOverview() {
  const { state, reload } = useRanks();

  if (state.status === 'loading') return <LoadingView />;
  if (state.status === 'error') {
    return (
      <StateView icon="alert-circle-outline" title="No se pudieron calcular los rangos" message={state.message} actionLabel="Reintentar" onAction={() => void reload()} />
    );
  }
  return (
    <ScrollView contentContainerStyle={styles.content}>
      {state.status === 'missing' ? <RankRequirements missing={state.missing} /> : <RanksContent data={state.data} />}
      <HowItWorks />
    </ScrollView>
  );
}

/** Avance (0 a 1) dentro del rango actual hacia el siguiente, a partir del puntaje. */
function progressWithinTier(score: number, tierIndex: number): number {
  const current = RANK_TIERS[tierIndex];
  const next = RANK_TIERS[tierIndex + 1];
  if (!current || !next) return 1;
  return Math.min(1, Math.max(0, (score - current.from) / (next.from - current.from)));
}

/** Medidor segmentado: un tramo por rango, lleno hasta el actual y parcial en el actual. */
function RankMeter({ tierIndex, progress }: { tierIndex: number; progress: number }) {
  const { colors } = useTheme();
  const color = RANK_TIERS[tierIndex]?.color;
  return (
    <View style={styles.meter} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {RANK_TIERS.map((tier, i) => (
        <View key={tier.key} style={[styles.meterSegment, { backgroundColor: colors.surfaceMuted }]}>
          <View
            style={[
              styles.bar,
              { backgroundColor: color, width: i < tierIndex ? '100%' : i === tierIndex ? `${Math.round(progress * 100)}%` : '0%' },
            ]}
          />
        </View>
      ))}
    </View>
  );
}

/** Rango general: insignia grande, barra hacia el siguiente rango y la escala completa. */
function GlobalRankCard({ global }: { global: NonNullable<RanksData['global']> }) {
  const { colors } = useTheme();
  const tier = RANK_TIERS[global.tierIndex];
  const next = RANK_TIERS[global.tierIndex + 1];
  const progress = progressWithinTier(global.score, global.tierIndex);
  const percent = Math.round(progress * 100);

  return (
    <Card style={styles.globalCard}>
      <RankBadge tierIndex={global.tierIndex} size="lg" showLabel={false} glow />
      <View style={styles.centered}>
        <Text style={[styles.overline, { color: colors.textMuted }]}>Rango general</Text>
        <Text style={[styles.globalName, { color: colors.text }]}>{tier?.label}</Text>
        <Text style={[styles.caption, styles.center, { color: colors.textMuted }]}>
          Promedio de {global.muscleCount} {global.muscleCount === 1 ? 'músculo' : 'músculos'} con datos.
        </Text>
      </View>

      {next ? (
        <View style={styles.fullWidth}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: colors.text }]}>Progreso a {next.label}</Text>
            <Text mono style={[styles.progressLabel, { color: colors.textMuted }]}>
              {percent}%
            </Text>
          </View>
          <View
            style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Avance hacia ${next.label}`}
            accessibilityValue={{ min: 0, max: 100, now: percent }}
          >
            <View style={[styles.bar, { backgroundColor: tier?.color, width: `${percent}%` }]} />
          </View>
        </View>
      ) : (
        <Text style={[styles.caption, { color: colors.success }]}>Llegaste al rango máximo.</Text>
      )}

      <View style={styles.tierStrip} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {RANK_TIERS.map((t, i) => (
          <View key={t.key} style={[styles.tierItem, { opacity: i === global.tierIndex ? 1 : 0.5 }]}>
            <RankBadge tierIndex={i} showLabel={false} />
            <Text style={[styles.tierLabel, { color: colors.textMuted }]} numberOfLines={1}>
              {t.label}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function RanksContent({ data }: { data: RanksData }) {
  const { colors } = useTheme();
  const { unit } = useRankContext();

  if (data.exercises.length === 0) {
    return (
      <StateView
        icon="shield-outline"
        title="Todavía no tenés rangos"
        message="Completá series con peso en ejercicios con barra, mancuernas, máquinas o poleas y vas a ver tu nivel en cada uno."
      />
    );
  }

  return (
    <>
      {data.global && <GlobalRankCard global={data.global} />}

      <Text style={[styles.section, { color: colors.textMuted }]}>Por músculo</Text>
      <View style={styles.grid}>
        {data.muscles.map((m) => {
          const tier = RANK_TIERS[m.tierIndex];
          return (
            <Card
              key={m.muscleGroup}
              style={styles.muscleCard}
              accessibilityLabel={`${MUSCLE_GROUP_LABELS[m.muscleGroup]}: rango ${tier?.label}`}
            >
              <View style={styles.row}>
                <RankBadge tierIndex={m.tierIndex} showLabel={false} />
                <View style={styles.flex}>
                  <Text style={[styles.muscleName, { color: colors.text }]} numberOfLines={1}>
                    {MUSCLE_GROUP_LABELS[m.muscleGroup]}
                  </Text>
                  <Text style={[styles.tierName, { color: colors.textMuted }]}>{tier?.label}</Text>
                </View>
              </View>
              <RankMeter tierIndex={m.tierIndex} progress={progressWithinTier(m.score, m.tierIndex)} />
            </Card>
          );
        })}
      </View>

      <Text style={[styles.section, { color: colors.textMuted }]}>Por ejercicio</Text>
      <Card style={styles.listCard}>
        {data.exercises.map((r, i) => (
          <Pressable
            key={r.exerciseId}
            accessibilityRole="button"
            accessibilityLabel={`${r.exercise.name}: rango ${RANK_TIERS[r.tierIndex]?.label}. Ver ficha`}
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: r.exerciseId } })}
            style={({ pressed }) => [
              styles.exerciseRow,
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
              pressed && { backgroundColor: colors.surfaceMuted },
            ]}
          >
            <RankBadge tierIndex={r.tierIndex} showLabel={false} />
            <View style={styles.flex}>
              <Text style={[styles.exerciseName, { color: colors.text }]} numberOfLines={2}>
                {r.exercise.name}
              </Text>
              <Text style={[styles.caption, { color: colors.textMuted }]}>
                {RANK_TIERS[r.tierIndex]?.label} ·{' '}
                <Text mono style={[styles.caption, { color: colors.textMuted }]}>
                  {r.bodyWeightRatio.toLocaleString('es-AR', { maximumFractionDigits: 2 })}×
                </Text>{' '}
                tu peso
              </Text>
            </View>
            <View style={styles.oneRm}>
              <Text mono style={[styles.oneRmValue, { color: colors.text }]}>
                {formatWeight(r.oneRepMaxKg, unit)} {unit}
              </Text>
              <Text style={[styles.oneRmLabel, { color: colors.textMuted }]}>1RM est.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </Card>
    </>
  );
}

function HowItWorks() {
  const { colors } = useTheme();
  return (
    <Card>
      <View style={styles.row}>
        <Ionicons name="information-circle-outline" size={20} color={colors.textMuted} />
        <Text style={[styles.howTitle, { color: colors.text }]}>¿Cómo se calculan?</Text>
      </View>
      <Text style={[styles.caption, { color: colors.text }]}>
        Tomamos tu mejor serie de cada ejercicio, estimamos tu 1RM (el peso que levantarías una vez) y lo comparamos con el que
        se espera, según tu peso corporal y tu sexo, de alguien con nivel intermedio. Eso da el rango: Hierro, Bronce, Plata, Oro
        (nivel intermedio), Platino, Diamante y Élite.
      </Text>
      <Text style={[styles.caption, { color: colors.text }]}>
        El rango de un músculo es el de su mejor ejercicio, y el general es el promedio de los músculos que entrenaste.
      </Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Son estimaciones propias, no estadísticas de otros usuarios: sirven para ver tu progreso, no para compararte con otras
        personas. Los ejercicios con peso corporal y los que creaste vos no tienen rango. Si cambia tu peso corporal, cambian tus
        rangos.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  flex: { flex: 1 },
  fullWidth: { alignSelf: 'stretch', gap: 6 },
  centered: { alignItems: 'center', gap: 2 },
  center: { textAlign: 'center' },
  overline: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  section: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: spacing.sm },
  caption: { fontSize: fontSize.sm },
  howTitle: { fontSize: fontSize.md, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  globalCard: { alignItems: 'center', gap: spacing.md, padding: spacing.xl },
  globalName: { fontSize: fontSize.xxl, fontWeight: '900' },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: fontSize.xs, fontWeight: '600' },
  progressTrack: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  tierStrip: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-between', gap: 2 },
  tierItem: { flex: 1, alignItems: 'center', gap: 4 },
  tierLabel: { fontSize: 10, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  muscleCard: { width: '48.5%', flexGrow: 1, padding: spacing.md, gap: spacing.md },
  muscleName: { fontSize: fontSize.sm, fontWeight: '700' },
  tierName: { fontSize: fontSize.xs, fontWeight: '600' },
  meter: { flexDirection: 'row', gap: 3 },
  meterSegment: { flex: 1, height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  listCard: { padding: 0, gap: 0, overflow: 'hidden' },
  exerciseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    minHeight: 64,
  },
  exerciseName: { fontSize: 15, fontWeight: '700' },
  oneRm: { alignItems: 'flex-end' },
  oneRmValue: { fontSize: fontSize.md, fontWeight: '700' },
  oneRmLabel: { fontSize: 11 },
  bar: { height: '100%', borderRadius: radius.pill },
});
