import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useHistoryStore } from '../../store/useHistoryStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { fontFamily, fontSize, radius, spacing, useTheme } from '../../theme/theme';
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
import { computeStreak } from '../../utils/streak';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

/** Cabecera del Perfil: avatar, nombre editable, racha y tiles de peso, altura y objetivo. */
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

  const [name, setName] = useState(displayName);
  const [editingHeight, setEditingHeight] = useState(false);
  const [heightText, setHeightText] = useState('');
  const [heightError, setHeightError] = useState(false);

  // La racha sale del historial; si el usuario entra primero acá, se carga.
  useEffect(() => {
    void refreshHistory();
  }, [refreshHistory]);

  const streak = computeStreak(trainingDays, toLocalDate());
  const since = formatMemberSince(memberSince);
  const weightText = latestWeight ? `${formatWeight(latestWeight.weightKg, unit)} ${unit}` : '—';

  const saveName = () => {
    const trimmed = name.trim();
    setName(trimmed);
    if (trimmed !== displayName) updateSettings({ displayName: trimmed });
  };

  const startEditHeight = () => {
    setHeightText(heightCm === null ? '' : String(heightCm));
    setHeightError(false);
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

  return (
    <View style={styles.wrap}>
      <View style={styles.identity}>
        <View style={[styles.avatar, { backgroundColor: colors.primaryMuted, borderColor: colors.primary }]}>
          <Text style={[styles.initials, { color: colors.primaryStrong }]}>{getInitials(displayName)}</Text>
        </View>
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
        {since && <Text style={[styles.caption, { color: colors.textMuted }]}>Miembro desde {since}</Text>}
      </View>

      <Card>
        <View style={styles.streakRow}>
          <View style={[styles.flame, { backgroundColor: colors.primaryMuted }]}>
            <Ionicons name="flame" size={24} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.caption, { color: colors.textMuted }]}>Racha actual</Text>
            <Text mono style={[styles.streakValue, { color: colors.text }]}>
              {streak.currentDays} {streak.currentDays === 1 ? 'día' : 'días'}
            </Text>
          </View>
          <View style={styles.record}>
            <Text style={[styles.caption, { color: colors.textMuted }]}>Récord</Text>
            <Text mono style={[styles.streakValue, { color: colors.text }]}>
              {streak.bestDays} {streak.bestDays === 1 ? 'día' : 'días'}
            </Text>
          </View>
        </View>
      </Card>

      <View style={styles.tiles}>
        <Tile
          icon="scale-outline"
          label="Peso corporal"
          value={weightText}
          onPress={() => router.push('/body-weight')}
          accessibilityLabel={`Peso corporal: ${latestWeight ? weightText : 'sin registros'}. Ver y registrar`}
        />
        <Tile
          icon="resize-outline"
          label="Altura"
          value={heightCm === null ? '—' : `${heightCm} cm`}
          onPress={startEditHeight}
          accessibilityLabel={`Altura: ${heightCm === null ? 'sin definir' : `${heightCm} centímetros`}. Editar`}
        />
      </View>

      {editingHeight && (
        <Card style={styles.editor}>
          <Text style={[styles.label, { color: colors.text }]}>Altura (cm)</Text>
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

      <Card style={styles.editor}>
        <View style={styles.goalHeader}>
          <Ionicons name="trophy-outline" size={18} color={colors.primaryStrong} />
          <Text style={[styles.label, { color: colors.text }]}>Objetivo</Text>
        </View>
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
    </View>
  );
}

function Tile({
  icon,
  label,
  value,
  onPress,
  accessibilityLabel,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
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
      style={({ pressed }) => [
        styles.tile,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Ionicons name={icon} size={20} color={colors.primaryStrong} />
      <Text mono style={[styles.tileValue, { color: colors.text }]}>
        {value}
      </Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  identity: { alignItems: 'center', gap: spacing.xs },
  avatar: { width: 88, height: 88, borderRadius: radius.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 32, fontWeight: '800' },
  nameInput: { minHeight: 44, minWidth: 160, textAlign: 'center', fontSize: fontSize.xl },
  caption: { fontSize: fontSize.sm },
  label: { fontSize: fontSize.md, fontWeight: '600' },
  flex: { flex: 1 },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flame: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  streakValue: { fontSize: fontSize.lg, fontWeight: '700' },
  record: { alignItems: 'flex-end' },
  tiles: { flexDirection: 'row', gap: spacing.md },
  tile: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  tileValue: { fontSize: fontSize.lg, fontWeight: '700' },
  editor: { gap: spacing.sm },
  goalHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  heightInput: { minHeight: 48, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: spacing.md, fontSize: fontSize.md },
});
