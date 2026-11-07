import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { SectionTitle } from '../ui/SectionTitle';
import { Stepper } from '../ui/Stepper';
import { Text } from '../ui/Text';
import { prepareRestNotifications } from '../../services/restNotifications';
import { useHistoryStore } from '../../store/useHistoryStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { EXPERIENCE_LEVELS, INJURIES, SEXES, TRAINING_LOCATIONS, type UserProfileInput } from '../../types/types';
import { toLocalDate } from '../../utils/dates';
import { formatDuration } from '../../utils/format';
import {
  EXPERIENCE_LABELS,
  INJURY_LABELS,
  SEX_LABELS,
  TRAINING_LOCATION_LABELS,
  WEIGHT_UNIT_LABELS,
} from '../../utils/labels';
import { computeStreak } from '../../utils/streak';
import { SegmentedControl } from './SegmentedControl';
import { exportHistoryCsv } from './exportHistory';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Presets de v0: 60, 90, 120 y 180 s (se muestran como 1:00, 1:30, 2:00, 3:00). */
const REST_PRESETS = [60, 90, 120, 180] as const;
/** v0 tiene Oscuro / Claro; la app conserva además "Sistema". */
const THEME_OPTIONS = [
  { value: 'dark', label: 'Oscuro' },
  { value: 'light', label: 'Claro' },
  { value: 'system', label: 'Sistema' },
] as const;
const UNIT_OPTIONS = (['kg', 'lb'] as const).map((value) => ({ value, label: WEIGHT_UNIT_LABELS[value] }));
const REMINDER_STEP_MINUTES = 30;
/** Lunes = 0 … domingo = 6 (igual que `reminderDays`). */
const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'] as const;

const formatTimeOfDay = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${(minutes % 60).toString().padStart(2, '0')}`;

/**
 * Secciones de ajustes del Perfil. Primero van "Entrenamiento" y "App" con la estructura de
 * profile-screen.tsx de v0; debajo, las funciones propias de la app que v0 no muestra.
 */
export function SettingsSections() {
  const { colors, isDark } = useTheme();
  const profile = useProfileStore((s) => s.profile);
  const [exporting, setExporting] = useState(false);
  const error = useProfileStore((s) => s.error);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const device = useSettingsStore();
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const trainingDays = useHistoryStore((s) => s.trainingDays);
  const bestStreak = computeStreak(trainingDays, toLocalDate()).bestDays;

  // El error queda en el store y se muestra abajo.
  const update = (input: UserProfileInput) => void updateProfile(input).catch(() => undefined);

  const restOptions = REST_PRESETS.includes(profile.defaultRestSeconds as (typeof REST_PRESETS)[number])
    ? [...REST_PRESETS]
    : [...REST_PRESETS, profile.defaultRestSeconds].sort((a, b) => a - b);

  const onExport = () => {
    setExporting(true);
    exportHistoryCsv(profile.weightUnit)
      .then((result) => {
        if (result === 'empty') Alert.alert('Sin datos', 'Todavía no hay entrenamientos para exportar.');
      })
      .catch(() => Alert.alert('No se pudo exportar', 'Probá de nuevo en un momento.'))
      .finally(() => setExporting(false));
  };

  const toggleReminderDay = (day: number) => {
    const selected = device.reminderDays.includes(day);
    const reminderDays = selected
      ? device.reminderDays.filter((d) => d !== day)
      : [...device.reminderDays, day].sort((a, b) => a - b);
    // Al activar el primer día se pide el permiso (acción del usuario) y recién después se
    // guarda: los recordatorios se programan al cambiar el ajuste y necesitan el permiso.
    if (!selected && device.reminderDays.length === 0) {
      void prepareRestNotifications().finally(() => updateSettings({ reminderDays }));
    } else {
      updateSettings({ reminderDays });
    }
  };

  return (
    <View style={styles.content}>
      {/* ---- Estructura de profile-screen.tsx de v0 ---- */}
      <View>
        <SectionTitle>Entrenamiento</SectionTitle>
        <Panel>
          <Row icon="resize-outline" label="Unidades">
            <SegmentedControl
              accessibilityLabel="Unidades de peso"
              options={UNIT_OPTIONS}
              value={profile.weightUnit}
              onChange={(weightUnit) => update({ weightUnit })}
            />
          </Row>
          <Row icon="timer-outline" label="Descanso por defecto">
            <View style={styles.restChips}>
              {/* Si el valor guardado no es un preset (p. ej. 75 s), se muestra igual para no perderlo de vista. */}
              {restOptions.map((seconds) => {
                const selected = profile.defaultRestSeconds === seconds;
                return (
                  <Pressable
                    key={seconds}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Descanso de ${seconds} segundos`}
                    hitSlop={{ top: 4, bottom: 4 }}
                    onPress={() => update({ defaultRestSeconds: seconds })}
                    style={[styles.restChip, { backgroundColor: selected ? colors.primary : colors.surfaceMuted }]}
                  >
                    <Text mono style={[styles.restChipText, { color: selected ? colors.primaryText : colors.textMuted }]}>
                      {formatDuration(seconds)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Row>
          <ToggleRow
            icon="bulb-outline"
            label="Pantalla siempre encendida"
            value={device.keepScreenOn}
            onChange={(keepScreenOn) => updateSettings({ keepScreenOn })}
          />
          <ToggleRow
            icon="volume-high-outline"
            label="Avisos por voz"
            description="Anuncia el descanso y, al terminar, cuál es la próxima serie. En iPhone no suena con el modo silencio."
            value={device.voiceCues}
            onChange={(voiceCues) => updateSettings({ voiceCues })}
          />
          <ToggleRow
            icon="phone-portrait-outline"
            label="Vibración"
            value={device.restVibration}
            onChange={(restVibration) => updateSettings({ restVibration })}
          />
          {/* Función de la app que v0 no muestra: va al final del panel. */}
          <ToggleRow
            icon="speedometer-outline"
            label="Esfuerzo percibido (RPE)"
            description="Agrega una columna para anotar, del 1 al 10, qué tan dura fue cada serie (10 = no podías hacer ni una repetición más)."
            value={profile.rpeEnabled}
            onChange={(rpeEnabled) => update({ rpeEnabled })}
          />
        </Panel>
        <Text style={[styles.caption, styles.footnote, { color: colors.textMuted }]}>
          Tu historial no cambia: solo se muestra y se carga en la unidad elegida. El descanso por defecto es el que se usa al
          agregar ejercicios a una rutina.
        </Text>
      </View>

      <View>
        <SectionTitle>App</SectionTitle>
        <Panel>
          <Row icon={isDark ? 'moon-outline' : 'sunny-outline'} label="Tema">
            <SegmentedControl
              accessibilityLabel="Tema de la app"
              options={THEME_OPTIONS}
              value={device.themePreference}
              onChange={(themePreference) => updateSettings({ themePreference })}
            />
          </Row>
          <ToggleRow
            icon="notifications-outline"
            label="Recordatorios de racha"
            description="Te avisamos a las 20 h del último día en que podés entrenar sin perder tu racha."
            value={device.streakReminders}
            onChange={(streakReminders) => updateSettings({ streakReminders })}
          />
          <LinkRow
            icon="cloud-upload-outline"
            label="Importar desde Strong / Hevy"
            onPress={() => router.push('/import')}
            accessibilityLabel="Importar historial desde Hevy o Strong"
          />
          <LinkRow
            icon="download-outline"
            label={exporting ? 'Preparando…' : 'Exportar mis datos (CSV)'}
            onPress={exporting ? undefined : onExport}
            accessibilityLabel="Exportar historial a CSV"
          />
          <LinkRow icon="trophy-outline" label="Rangos de fuerza" onPress={() => router.push('/ranks')} />
        </Panel>
      </View>

      {/* ---- Funciones propias de la app (v0 no las muestra): debajo del layout principal ---- */}
      <Section title="Tu perfil">
        <View style={styles.row}>
          <IconTile name="trophy-outline" />
          <Text style={[styles.label, styles.flex, { color: colors.text }]}>Récord de racha</Text>
          <Text mono style={[styles.label, { color: colors.text }]}>
            {bestStreak} {bestStreak === 1 ? 'día' : 'días'}
          </Text>
        </View>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Se usa para estimar el peso inicial de los ejercicios nuevos. Podés dejarlo sin completar.
        </Text>
        <Text style={[styles.label, { color: colors.text }]}>Sexo</Text>
        <View style={styles.chips}>
          {SEXES.map((sex) => (
            <Chip
              key={sex}
              label={SEX_LABELS[sex]}
              selected={profile.sex === sex}
              onPress={() => update({ sex: profile.sex === sex ? null : sex })}
            />
          ))}
        </View>
        <Text style={[styles.label, { color: colors.text }]}>Experiencia</Text>
        <View style={styles.chips}>
          {EXPERIENCE_LEVELS.map((level) => (
            <Chip
              key={level}
              label={EXPERIENCE_LABELS[level].title}
              selected={profile.experience === level}
              onPress={() => update({ experience: profile.experience === level ? null : level })}
            />
          ))}
        </View>
      </Section>

      <Section title="Dónde entrenás">
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Al reemplazar un ejercicio en la sesión, solo se ofrecen los que podés hacer con tu equipamiento.
        </Text>
        <View style={styles.chips}>
          {TRAINING_LOCATIONS.map((location) => (
            <Chip
              key={location}
              label={TRAINING_LOCATION_LABELS[location].title}
              selected={profile.trainingLocation === location}
              onPress={() => update({ trainingLocation: profile.trainingLocation === location ? null : location })}
            />
          ))}
        </View>
        {profile.trainingLocation && (
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            {TRAINING_LOCATION_LABELS[profile.trainingLocation].description}
          </Text>
        )}
        <Text style={[styles.label, { color: colors.text }]}>Lesiones o molestias</Text>
        <View style={styles.chips}>
          {INJURIES.map((injury) => {
            const selected = profile.injuries.includes(injury);
            return (
              <Chip
                key={injury}
                label={INJURY_LABELS[injury]}
                selected={selected}
                onPress={() =>
                  update({
                    injuries: selected ? profile.injuries.filter((i) => i !== injury) : [...profile.injuries, injury],
                  })
                }
              />
            );
          })}
        </View>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Te avisamos en los ejercicios que conviene cuidar y quedan al final de los reemplazos. No reemplaza la indicación
          de un profesional.
        </Text>
      </Section>

      <Section title="Avisos (este teléfono)">
        <SwitchRow
          icon="timer-outline"
          label="¿Seguís entrenando?"
          description="Si tenés una sesión abierta y pasan 15 minutos sin registrar series (y otra vez a la hora)."
          value={device.inactivityReminders}
          onChange={(inactivityReminders) => updateSettings({ inactivityReminders })}
        />
        <Text style={[styles.label, { color: colors.text }]}>Recordatorio para entrenar</Text>
        <View style={styles.chips}>
          {WEEKDAY_SHORT.map((label, day) => {
            const selected = device.reminderDays.includes(day);
            return (
              <Chip
                key={day}
                label={label}
                selected={selected}
                accessibilityHint={WEEKDAY_NAMES[day]}
                onPress={() => toggleReminderDay(day)}
              />
            );
          })}
        </View>
        {device.reminderDays.length > 0 && (
          <Stepper
            label="Hora"
            value={device.reminderMinutes}
            min={0}
            max={24 * 60 - REMINDER_STEP_MINUTES}
            step={REMINDER_STEP_MINUTES}
            format={formatTimeOfDay}
            onChange={(reminderMinutes) => updateSettings({ reminderMinutes })}
          />
        )}
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          {device.reminderDays.length === 0
            ? 'Elegí los días en que querés que te avisemos.'
            : `Te avisamos los ${device.reminderDays.map((d) => WEEKDAY_NAMES[d]).join(', ')} a las ${formatTimeOfDay(device.reminderMinutes)}.`}
        </Text>
      </Section>

      {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}

      <Text style={[styles.footer, { color: colors.textMuted }]}>
        Overload v{Constants.expoConfig?.version ?? '1.0'} · Hecho para levantar más
      </Text>
    </View>
  );
}

/** Panel divide-y de v0: tarjeta sin padding; cada fila lleva su propio borde superior. */
function Panel({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const rows = Array.isArray(children) ? children.flat().filter(Boolean) : [children];
  return (
    <Card style={styles.panel}>
      {rows.map((child, i) => (
        <View key={i} style={i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }}>
          {child}
        </View>
      ))}
    </Card>
  );
}

/** Ícono de fila de v0: caja de 32 px, radio 8, fondo muted e ícono de 16 px. */
function RowIcon({ name }: { name: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.rowIcon, { backgroundColor: colors.surfaceMuted }]}>
      <Ionicons name={name} size={16} color={colors.textMuted} />
    </View>
  );
}

/** Fila de v0: min-h 56, px 12, py 8, gap 12; etiqueta de 15 px a la izquierda y control a la derecha. */
function Row({
  icon,
  label,
  description,
  children,
}: {
  icon: IconName;
  label: string;
  description?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.settingRow}>
      <RowIcon name={icon} />
      <View style={styles.flex}>
        <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
        {description ? <Text style={[styles.settingDescription, { color: colors.textMuted }]}>{description}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function ToggleRow({
  icon,
  label,
  description,
  value,
  onChange,
}: {
  icon: IconName;
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <Row icon={icon} label={label} description={description}>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: `${colors.textMuted}55` }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={`${colors.textMuted}55`}
      />
    </Row>
  );
}

function LinkRow({
  icon,
  label,
  onPress,
  accessibilityLabel,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => pressed && { backgroundColor: colors.surfaceMuted }}
    >
      <Row icon={icon} label={label}>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </Row>
    </Pressable>
  );
}

function IconTile({ name }: { name: IconName }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.iconTile, { backgroundColor: colors.primaryMuted }]}>
      <Ionicons name={name} size={18} color={colors.primaryStrong} />
    </View>
  );
}

function SwitchRow({
  icon,
  label,
  description,
  value,
  onChange,
}: {
  icon?: IconName;
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, styles.switchRow]}>
      {icon && <IconTile name={icon} />}
      <View style={styles.flex}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        {description && <Text style={[styles.caption, { color: colors.textMuted }]}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: `${colors.textMuted}55` }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={`${colors.textMuted}55`}
      />
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <SectionTitle>{title}</SectionTitle>
      <Card style={styles.sectionCard}>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  /* space-y-5 */
  content: { gap: 20 },
  panel: { padding: 0, gap: 0, overflow: 'hidden' },
  settingRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8 },
  rowIcon: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  settingLabel: { fontSize: 15, fontWeight: '500' },
  settingDescription: { fontSize: 12, marginTop: 2 },
  restChips: { flexDirection: 'row', gap: 4 },
  restChip: { height: 36, borderRadius: 8, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  restChipText: { fontSize: 12, fontWeight: '700' },
  footnote: { marginTop: 8, paddingHorizontal: 4 },
  footer: { textAlign: 'center', fontSize: 12 },
  iconTile: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  switchRow: { minHeight: 44 },
  sectionCard: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { fontSize: fontSize.md, fontWeight: '600' },
  caption: { fontSize: fontSize.sm },
});
