import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { LineChart } from '../components/charts/LineChart';
import { LogBodyWeightDialog } from '../components/profile/LogBodyWeightDialog';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { StateView } from '../components/ui/StateView';
import { useProfileStore } from '../store/useProfileStore';
import { fontSize, radius, spacing, useTheme } from '../theme/theme';
import type { BodyWeightLog } from '../types/types';
import {
  filterByPeriod,
  summarizeWeights,
  WEIGHT_PERIOD_LABELS,
  WEIGHT_PERIODS,
  type WeightPeriod,
} from '../utils/bodyWeightStats';
import { parseLocalDate, toLocalDate } from '../utils/dates';
import { formatWeight } from '../utils/format';
import { Text } from '../components/ui/Text';

const formatDay = (loggedOn: string) =>
  parseLocalDate(loggedOn).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export default function BodyWeightScreen() {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const bodyWeights = useProfileStore((s) => s.bodyWeights);
  const logBodyWeight = useProfileStore((s) => s.logBodyWeight);
  const deleteBodyWeight = useProfileStore((s) => s.deleteBodyWeight);

  const [period, setPeriod] = useState<WeightPeriod>('3m');
  const [logging, setLogging] = useState(false);
  const [toDelete, setToDelete] = useState<BodyWeightLog | null>(null);

  const inPeriod = filterByPeriod(bodyWeights, period, toLocalDate());
  const stats = summarizeWeights(inPeriod);
  const show = (kg: number) => `${formatWeight(kg, unit)} ${unit}`;
  const change = stats ? `${stats.changeKg > 0 ? '+' : ''}${show(stats.changeKg)}` : '';

  const header = (
    <View style={styles.header}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {WEIGHT_PERIODS.map((p) => (
          <Chip key={p} label={WEIGHT_PERIOD_LABELS[p]} selected={p === period} onPress={() => setPeriod(p)} />
        ))}
      </ScrollView>

      <Card>
        {stats ? (
          <>
            <View style={styles.statsRow}>
              <Stat label="Actual" value={show(stats.latestKg)} highlight />
              <Stat label="Mínimo" value={show(stats.minKg)} />
              <Stat label="Máximo" value={show(stats.maxKg)} />
              <Stat label="Cambio" value={change} />
            </View>
            <LineChart
              points={inPeriod.map((w) => ({ x: parseLocalDate(w.loggedOn).getTime(), y: w.weightKg }))}
              formatY={(kg) => formatWeight(Math.round(kg * 10) / 10, unit)}
              accessibilityLabel={`Evolución del peso en ${WEIGHT_PERIOD_LABELS[period]}: de ${show(
                inPeriod[inPeriod.length - 1]?.weightKg ?? 0,
              )} a ${show(stats.latestKg)}, cambio ${change}.`}
            />
          </>
        ) : (
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            {bodyWeights.length === 0
              ? 'Tu progreso va a aparecer acá. Registrá tu primer peso para empezar.'
              : 'No hay registros en este período.'}
          </Text>
        )}
      </Card>

      <Button title="Registrar peso" icon="add" size="lg" fullWidth onPress={() => setLogging(true)} />
      {bodyWeights.length > 0 && <Text style={[styles.section, { color: colors.textMuted }]}>Registros</Text>}
    </View>
  );

  return (
    <View style={styles.screen}>
      {/* El header nativo del Stack está oculto: cada pantalla dibuja el suyo (como v0). */}
      <ScreenHeader title="Peso corporal" back />
      {bodyWeights.length === 0 && !logging ? (
        <StateView
          icon="scale-outline"
          title="Sin registros aún"
          message="Registrá tu peso para seguir tu evolución. También se usa para estimar el peso inicial de los ejercicios."
          actionLabel="Registrar peso"
          onAction={() => setLogging(true)}
        />
      ) : (
        <FlatList
          data={bodyWeights}
          keyExtractor={(w) => w.id}
          ListHeaderComponent={header}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => (
            <View style={[styles.item, { borderBottomColor: colors.border }]}>
              <Text style={[styles.itemDate, { color: colors.text }]}>{formatDay(item.loggedOn)}</Text>
              <Text mono style={[styles.itemWeight, { color: colors.text }]}>
                {show(item.weightKg)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Borrar el registro del ${formatDay(item.loggedOn)}`}
                hitSlop={12}
                style={styles.deleteButton}
                onPress={() => setToDelete(item)}
              >
                <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
          )}
        />
      )}

      {logging && (
        <LogBodyWeightDialog
          visible
          unit={unit}
          existing={bodyWeights}
          onSave={logBodyWeight}
          onClose={() => setLogging(false)}
        />
      )}
      <ConfirmDialog
        visible={toDelete !== null}
        title="¿Borrar registro?"
        message={toDelete ? `${show(toDelete.weightKg)} del ${formatDay(toDelete.loggedOn)}.` : undefined}
        confirmLabel="Borrar"
        confirmVariant="danger"
        onConfirm={() => {
          if (toDelete) void deleteBodyWeight(toDelete.loggedOn).catch(() => undefined);
          setToDelete(null);
        }}
        onCancel={() => setToDelete(null)}
      />
    </View>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: highlight ? colors.primaryMuted : colors.surfaceMuted }]}>
      <Text
        mono
        style={[styles.statValue, { color: highlight ? colors.primaryStrong : colors.text }]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.xs },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  chips: { gap: spacing.sm },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
  stat: { flex: 1, alignItems: 'center', borderRadius: radius.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, gap: 2 },
  deleteButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
  statValue: { fontSize: fontSize.sm, fontWeight: '700' },
  statLabel: { fontSize: 11, fontWeight: '500' },
  caption: { fontSize: fontSize.sm },
  section: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: spacing.sm },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemDate: { flex: 1, fontSize: fontSize.md, textTransform: 'capitalize' },
  itemWeight: { fontSize: fontSize.md, fontWeight: '700' },
});
