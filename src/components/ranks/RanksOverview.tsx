import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { RankBadge } from './RankBadge';
import { RankRequirements } from './RankRequirements';
import { kgToNextRank, rankColorAt } from './rankStyle';
import { Card } from '../ui/Card';
import { ScreenHeader } from '../ui/ScreenHeader';
import { SectionTitle } from '../ui/SectionTitle';
import { LoadingView, StateView } from '../ui/StateView';
import { Text } from '../ui/Text';
import { useRankContext, useRanks, type RanksData } from '../../hooks/useRanks';
import { radius, spacing, useTheme } from '../../theme/theme';
import { formatWeight } from '../../utils/format';
import { MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { RANK_TIERS } from '../../utils/rankings';

/** Pantalla "Rangos de fuerza", con la estructura de ranks-screen.tsx de v0. */
export function RanksOverview() {
  const { state, reload } = useRanks();

  const header = <ScreenHeader title="Rangos de fuerza" subtitle="Comparado con tu peso corporal" back />;

  if (state.status === 'loading') {
    return (
      <View style={styles.flex}>
        {header}
        <LoadingView />
      </View>
    );
  }
  if (state.status === 'error') {
    return (
      <View style={styles.flex}>
        {header}
        <StateView
          icon="alert-circle-outline"
          title="No se pudieron calcular los rangos"
          message={state.message}
          actionLabel="Reintentar"
          onAction={() => void reload()}
        />
      </View>
    );
  }
  return (
    <ScrollView contentContainerStyle={styles.scroll} stickyHeaderIndices={[0]}>
      {header}
      <View style={styles.body}>
        {state.status === 'missing' ? <RankRequirements missing={state.missing} /> : <RanksContent data={state.data} />}
        <HowItWorks />
      </View>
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

/** RankMeter de v0: un tramo (h 6, gap 4) por rango; lleno hasta el actual y parcial en el actual. */
function RankMeter({ tierIndex, progress }: { tierIndex: number; progress: number }) {
  const { colors } = useTheme();
  const color = rankColorAt(tierIndex);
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

/** Relleno con degradé horizontal (linear-gradient 90deg de v0) entre dos colores. */
function GradientFill({ id, from, to }: { id: string; from: string; to: string }) {
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** Halo difuso (blur-3xl de v0) detrás de la insignia: círculo de 224 px con degradé radial. */
function Glow({ color }: { color: string }) {
  return (
    <View pointerEvents="none" style={styles.glow} importantForAccessibility="no-hide-descendants">
      <Svg width={224} height={224}>
        <Defs>
          <RadialGradient id="rank-glow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={color} stopOpacity={0.18} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={112} cy={112} r={112} fill="url(#rank-glow)" />
      </Svg>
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
      <Glow color={rankColorAt(global.tierIndex)} />
      <View style={styles.centered}>
        <RankBadge tierIndex={global.tierIndex} size="lg" showLabel={false} />
        <Text style={[styles.overline, { color: colors.textMuted }]}>Rango general</Text>
        <Text style={[styles.globalName, { color: colors.text }]}>{tier?.label}</Text>
        {/* v0 muestra "Top 34 %" (comparación con otros): no hay dato real, se usa el promedio de músculos. */}
        <Text style={[styles.subline, { color: colors.textMuted }]}>
          Promedio de {global.muscleCount} {global.muscleCount === 1 ? 'músculo' : 'músculos'} con datos
        </Text>
      </View>

      {next ? (
        <View style={styles.progressBlock}>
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
            accessibilityLabel="Progreso al siguiente rango"
            accessibilityValue={{ min: 0, max: 100, now: percent }}
          >
            <View style={[styles.progressFill, { width: `${percent}%` }]}>
              <GradientFill id="rank-progress" from={rankColorAt(global.tierIndex)} to={rankColorAt(global.tierIndex + 1)} />
            </View>
          </View>
        </View>
      ) : (
        <Text style={[styles.caption, styles.progressBlock, { color: colors.success }]}>Llegaste al rango máximo.</Text>
      )}

      <View style={styles.tierStrip} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {RANK_TIERS.map((t, i) => (
          <View key={t.key} style={styles.tierItem}>
            <RankBadge tierIndex={i} showLabel={false} />
            <Text style={[styles.tierLabel, { color: colors.textMuted }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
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
  const show = (kg: number) => `${formatWeight(kg, unit)} ${unit}`;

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

      <View>
        <SectionTitle>Por grupo muscular</SectionTitle>
        <View style={styles.grid}>
          {data.muscles.map((m) => {
            const tier = RANK_TIERS[m.tierIndex];
            return (
              <Card
                key={m.muscleGroup}
                style={styles.muscleCard}
                accessibilityLabel={`${MUSCLE_GROUP_LABELS[m.muscleGroup]}: rango ${tier?.label}`}
              >
                <View style={styles.muscleHead}>
                  <RankBadge tierIndex={m.tierIndex} showLabel={false} />
                  <View style={styles.flex}>
                    <Text style={[styles.muscleName, { color: colors.text }]} numberOfLines={1}>
                      {MUSCLE_GROUP_LABELS[m.muscleGroup]}
                    </Text>
                    <Text style={[styles.tierName, { color: rankColorAt(m.tierIndex) }]}>{tier?.label}</Text>
                  </View>
                </View>
                <View style={styles.meterWrap}>
                  <RankMeter tierIndex={m.tierIndex} progress={progressWithinTier(m.score, m.tierIndex)} />
                </View>
              </Card>
            );
          })}
        </View>
      </View>

      <View>
        <SectionTitle>Levantamientos principales</SectionTitle>
        <Card style={styles.listCard}>
          {data.exercises.map((r, i) => {
            const missingKg = kgToNextRank(r.oneRepMaxKg, r.next);
            return (
              <Pressable
                key={r.exerciseId}
                accessibilityRole="button"
                accessibilityLabel={`${r.exercise.name}: rango ${RANK_TIERS[r.tierIndex]?.label}. Ver ficha`}
                onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: r.exerciseId } })}
                style={({ pressed }) => [
                  styles.exerciseRow,
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  pressed && { backgroundColor: colors.surfaceMuted },
                ]}
              >
                <RankBadge tierIndex={r.tierIndex} showLabel={false} />
                <View style={styles.flex}>
                  <Text style={[styles.exerciseName, { color: colors.text }]} numberOfLines={1}>
                    {r.exercise.name}
                  </Text>
                  <Text mono style={[styles.caption, { color: colors.textMuted }]}>
                    {r.bodyWeightRatio.toLocaleString('es-AR', { maximumFractionDigits: 2 })}× peso corporal
                    {missingKg !== null ? ` · faltan ${show(missingKg)}` : ''}
                  </Text>
                </View>
                <View style={styles.oneRm}>
                  <Text mono style={[styles.oneRmValue, { color: colors.text }]}>
                    {formatWeight(r.oneRepMaxKg, unit)}
                  </Text>
                  <Text style={[styles.oneRmLabel, { color: colors.textMuted }]}>1RM est.</Text>
                </View>
              </Pressable>
            );
          })}
        </Card>
        <View style={styles.note}>
          <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} style={styles.noteIcon} />
          <Text style={[styles.caption, styles.flex, { color: colors.textMuted }]}>
            Calculado con la fórmula de Epley a partir de tus mejores series.
          </Text>
        </View>
      </View>
    </>
  );
}

/** Explicación de cómo se calculan (función propia de la app; va al final, debajo del layout de v0). */
function HowItWorks() {
  const { colors } = useTheme();
  return (
    <Card>
      <View style={styles.howRow}>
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
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.xl },
  /* space-y-5 px-4 */
  body: { paddingHorizontal: spacing.lg, gap: 20 },
  caption: { fontSize: 12 },
  subline: { fontSize: 14 },
  /* Panel relative overflow-hidden p-5 text-center */
  globalCard: { padding: 20, gap: 0, overflow: 'hidden', alignItems: 'stretch' },
  glow: { position: 'absolute', top: -80, left: 0, right: 0, alignItems: 'center' },
  centered: { alignItems: 'center' },
  overline: { marginTop: 12, fontSize: 12, fontWeight: '600', letterSpacing: 0.5, textTransform: 'uppercase' },
  globalName: { fontSize: 24, lineHeight: 32, fontWeight: '900' },
  progressBlock: { marginTop: 16 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressLabel: { fontSize: 12, fontWeight: '600' },
  progressTrack: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  tierStrip: { marginTop: 16, flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  tierItem: { flex: 1, alignItems: 'center', gap: 4 },
  tierLabel: { fontSize: 10, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  muscleCard: { width: '48.5%', flexGrow: 1, padding: 12, gap: 0 },
  muscleHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  muscleName: { fontSize: 14, fontWeight: '700' },
  tierName: { fontSize: 12, fontWeight: '600' },
  meterWrap: { marginTop: 12 },
  meter: { flexDirection: 'row', gap: 4 },
  meterSegment: { flex: 1, height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.pill },
  listCard: { padding: 0, gap: 0, overflow: 'hidden' },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12 },
  exerciseName: { fontSize: 15, fontWeight: '600' },
  oneRm: { alignItems: 'flex-end' },
  oneRmValue: { fontSize: 16, fontWeight: '700' },
  oneRmLabel: { fontSize: 11 },
  note: { flexDirection: 'row', gap: 6, marginTop: 8, paddingHorizontal: 4 },
  noteIcon: { marginTop: 2 },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  howTitle: { fontSize: 16, fontWeight: '700' },
});
