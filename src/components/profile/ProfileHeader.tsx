import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useRanks } from '../../hooks/useRanks';
import { useHistoryStore } from '../../store/useHistoryStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { fontFamily, radius, useTheme } from '../../theme/theme';
import { toLocalDate } from '../../utils/dates';
import { formatWeight } from '../../utils/format';
import {
  formatMemberSince,
  getInitials,
  MAX_HEIGHT_CM,
  MIN_HEIGHT_CM,
  parseHeightCm,
  TRAINING_GOALS,
  TRAINING_GOAL_LABELS,
} from '../../utils/profileFormat';
import { RANK_TIERS } from '../../utils/rankings';
import { computeStreak } from '../../utils/streak';
import { RankBadge } from '../ranks/RankBadge';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { StreakFlame } from '../ui/StreakFlame';
import { Text } from '../ui/Text';

/**
 * Parte superior del Perfil, en el orden de profile-screen.tsx de v0: tarjeta de usuario, tiles
 * (peso corporal, altura, objetivo) y la fila racha + rango. Los editores de altura y objetivo
 * se abren debajo de los tiles al tocarlos.
 */
export function ProfileHeader() {
  const { colors } = useTheme();
  const displayName = useSettingsStore((s) => s.displayName);
  const memberSince = useSettingsStore((s) => s.memberSince);
  const heightCm = useSettingsStore((s) => s.heightCm);
  const trainingGoal = useSettingsStore((s) => s.trainingGoal);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const trainingDays = useHistoryStore((s) => s.trainingDays);
  const refreshHistory = useHistoryStore((s) => s.refresh);
  const latestWeight = useProfileStore((s) => s.bodyWeights[0] ?? null);
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const { state: ranks } = useRanks();

  const [name, setName] = useState(displayName);
  const [editingHeight, setEditingHeight] = useState(false);
  const [editingGoal, setEditingGoal] = useState(false);
  const [heightText, setHeightText] = useState('');
  const [heightError, setHeightError] = useState(false);

  // La racha sale del historial; si el usuario entra primero acá, se carga.
  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  const streak = computeStreak(trainingDays, toLocalDate());
  const since = formatMemberSince(memberSince);
  const weightText = latestWeight ? `${formatWeight(latestWeight.weightKg, unit)} ${unit}` : '—';
  const globalTier = ranks.status === 'ready' ? ranks.data.global : null;
  const globalLabel = globalTier ? RANK_TIERS[globalTier.tierIndex]?.label : undefined;

  const saveName = () => {
    const trimmed = name.trim();
    setName(trimmed);
    if (trimmed !== displayName) updateSettings({ displayName: trimmed });
  };

  const startEditHeight = () => {
    setHeightText(heightCm === null ? '' : String(heightCm));
    setHeightError(false);
    setEditingGoal(false);
    setEditingHeight(true);
  };
  const saveHeight = () => {
    const parsed = parseHeightCm(heightText);
    if (parsed === null) {
      setHeightError(true);
      return;
    }
    updateSettings({ heightCm: parsed });
    setEditingHeight(false);
  };
  const startEditGoal = () => {
    setEditingHeight(false);
    setEditingGoal((open) => !open);
  };

  const days = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

  return (
    <View style={styles.wrap}>
      {/* Panel flex items-center gap-4 p-4 */}
      <Card style={styles.userCard}>
        <View style={[styles.avatar, { backgroundColor: colors.primaryMuted }]}>
          <Text style={[styles.initials, { color: colors.primary }]}>{getInitials(displayName)}</Text>
        </View>
        <View style={styles.userText}>
          <TextInput
            value={name}
            onChangeText={setName}
            onBlur={saveName}
            onSubmitEditing={saveName}
            returnKeyType="done"
            maxLength={40}
            placeholder="Tu nombre"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Nombre"
            style={[styles.nameInput, { color: colors.text, fontFamily: fontFamily.bold }]}
          />
          {since && <Text style={[styles.since, { color: colors.textMuted }]}>Miembro desde {since}</Text>}
        </View>
      </Card>

      <View style={styles.tilesBlock}>
        {/* dl grid grid-cols-3 gap-2 */}
        <View style={styles.tiles}>
          <Tile
            label="Peso corporal"
            value={weightText}
            onPress={() => router.push('/body-weight')}
            accessibilityLabel={`Peso corporal: ${latestWeight ? weightText : 'sin registros'}. Ver y registrar`}
          />
          <Tile
            label="Altura"
            value={heightCm === null ? '—' : `${heightCm} cm`}
            onPress={startEditHeight}
            accessibilityLabel={`Altura: ${heightCm === null ? 'sin definir' : `${heightCm} centímetros`}. Editar`}
          />
          <Tile
            label="Objetivo"
            value={trainingGoal ? TRAINING_GOAL_LABELS[trainingGoal] : '—'}
            onPress={startEditGoal}
            accessibilityLabel={`Objetivo: ${trainingGoal ? TRAINING_GOAL_LABELS[trainingGoal] : 'sin definir'}. Editar`}
          />
        </View>

        {editingHeight && (
          <Card style={styles.editor}>
            <Text style={[styles.editorLabel, { color: colors.text }]}>Altura (cm)</Text>
            <TextInput
              value={heightText}
              onChangeText={(t) => {
                setHeightText(t);
                setHeightError(false);
              }}
              keyboardType="decimal-pad"
              autoFocus
              maxLength={6}
              onSubmitEditing={saveHeight}
              accessibilityLabel="Altura en centímetros"
              placeholder="Ej.: 175"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.heightInput,
                {
                  color: colors.text,
                  backgroundColor: colors.surfaceMuted,
                  borderColor: heightError ? colors.danger : colors.border,
                  fontFamily: fontFamily.regular,
                },
              ]}
            />
            {heightError && (
              <Text style={[styles.caption, { color: colors.danger }]}>
                Ingresá una altura entre {MIN_HEIGHT_CM} y {MAX_HEIGHT_CM} cm.
              </Text>
            )}
            <View style={styles.chips}>
              <Chip label="Guardar" selected onPress={saveHeight} />
              <Chip label="Cancelar" onPress={() => setEditingHeight(false)} />
            </View>
          </Card>
        )}

        {editingGoal && (
          <Card style={styles.editor}>
            <Text style={[styles.editorLabel, { color: colors.text }]}>Objetivo</Text>
            <View style={styles.chips}>
              {TRAINING_GOALS.map((goal) => (
                <Chip
                  key={goal}
                  label={TRAINING_GOAL_LABELS[goal]}
                  selected={trainingGoal === goal}
                  onPress={() => updateSettings({ trainingGoal: trainingGoal === goal ? null : goal })}
                />
              ))}
            </View>
          </Card>
        )}
      </View>

      {/* grid grid-cols-2 gap-2 */}
      <View style={styles.twoCols}>
        <Card style={styles.miniPanel} accessibilityLabel={`Racha actual: ${days(streak.currentDays)}. Récord ${days(streak.bestDays)}`}>
          <StreakFlame days={streak.currentDays} size="sm" />
          <View style={styles.flex}>
            <Text mono style={[styles.miniValue, { color: colors.text }]}>
              {days(streak.currentDays)}
            </Text>
            <Text style={[styles.miniCaption, { color: colors.textMuted }]}>Racha actual</Text>
          </View>
        </Card>
        <Card style={styles.miniPanel} onPress={() => router.push('/ranks')} accessibilityLabel="Ver rangos de fuerza">
          <RankBadge tierIndex={globalTier?.tierIndex ?? 0} size="sm" showLabel={false} empty={!globalTier} />
          <View style={styles.flex}>
            <Text style={[styles.miniValue, { color: colors.text, fontFamily: fontFamily.bold }]} numberOfLines={1}>
              {globalLabel ?? 'Sin rango'}
            </Text>
            <Text style={[styles.miniCaption, { color: colors.textMuted }]}>Ver rangos</Text>
          </View>
        </Card>
      </View>
    </View>
  );
}

function Tile({
  label,
  value,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  value: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: colors.surfaceMuted }, pressed && { opacity: 0.85 }]}
    >
      <Text style={[styles.tileLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text mono style={[styles.tileValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {value}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  /* space-y-5 */
  wrap: { gap: 20 },
  flex: { flex: 1 },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16 },
  avatar: { width: 64, height: 64, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 20, fontWeight: '900' },
  userText: { flex: 1, minWidth: 0 },
  nameInput: { fontSize: 18, paddingVertical: 2, paddingHorizontal: 0, minHeight: 28 },
  since: { fontSize: 14 },
  tilesBlock: { gap: 8 },
  tiles: { flexDirection: 'row', gap: 8 },
  /* rounded-xl bg-muted/60 p-3 */
  tile: { flex: 1, borderRadius: 12, padding: 12, minHeight: 44 },
  tileLabel: { fontSize: 11, fontWeight: '500' },
  tileValue: { fontSize: 16, fontWeight: '700' },
  editor: { gap: 8 },
  editorLabel: { fontSize: 16, fontWeight: '600' },
  caption: { fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  heightInput: { minHeight: 48, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, fontSize: 16 },
  twoCols: { flexDirection: 'row', gap: 8 },
  /* Panel flex items-center gap-3 p-3 */
  miniPanel: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  miniValue: { fontSize: 18, lineHeight: 22, fontWeight: '700' },
  miniCaption: { fontSize: 12 },
});
