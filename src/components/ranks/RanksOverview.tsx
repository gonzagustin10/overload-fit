import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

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
      {data.global && (
        <Card>
          <Text style={[styles.overline, { color: colors.textMuted }]}>Rango general</Text>
          <RankBadge tierIndex={data.global.tierIndex} size="lg" />
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Promedio de {data.global.muscleCount} {data.global.muscleCount === 1 ? 'músculo' : 'músculos'} con datos.
          </Text>
        </Card>
      )}

      <Text style={[styles.section, { color: colors.textMuted }]}>Por músculo</Text>
      <Card>
        {data.muscles.map((m) => (
          <View key={m.muscleGroup} style={styles.row} accessible accessibilityLabel={`${MUSCLE_GROUP_LABELS[m.muscleGroup]}: rango ${RANK_TIERS[m.tierIndex]?.label}`}>
            <Text style={[styles.muscleName, { color: colors.text }]}>{MUSCLE_GROUP_LABELS[m.muscleGroup]}</Text>
            <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
              <View
                style={[
                  styles.bar,
                  { backgroundColor: RANK_TIERS[m.tierIndex]?.color, width: `${Math.min(100, Math.round((m.score / 2) * 100))}%` },
                ]}
              />
            </View>
            <RankBadge tierIndex={m.tierIndex} />
          </View>
        ))}
      </Card>

      <Text style={[styles.section, { color: colors.textMuted }]}>Por ejercicio</Text>
      {data.exercises.map((r) => (
        <Card
          key={r.exerciseId}
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: r.exerciseId } })}
          accessibilityLabel={`${r.exercise.name}: rango ${RANK_TIERS[r.tierIndex]?.label}. Ver ficha`}
        >
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={[styles.exerciseName, { color: colors.text }]} numberOfLines={2}>
                {r.exercise.name}
              </Text>
              <Text style={[styles.caption, { color: colors.textMuted }]}>
                1RM est. {formatWeight(r.oneRepMaxKg, unit)} {unit} · {r.bodyWeightRatio.toLocaleString('es-AR', { maximumFractionDigits: 2 })}× tu peso
              </Text>
            </View>
            <RankBadge tierIndex={r.tierIndex} />
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </View>
        </Card>
      ))}
    </>
  );
}

function HowItWorks() {
  const { colors } = useTheme();
  return (
    <Card>
      <Text style={[styles.exerciseName, { color: colors.text }]}>¿Cómo se calculan?</Text>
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
  overline: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  section: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', marginTop: spacing.sm },
  caption: { fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  muscleName: { width: 104, fontSize: fontSize.sm, fontWeight: '600' },
  exerciseName: { fontSize: fontSize.md, fontWeight: '700' },
  track: { flex: 1, height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 8, borderRadius: radius.pill },
});
