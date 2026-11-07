import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';
import { useState } from 'react';

import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Stepper } from '../ui/Stepper';
import { prepareRestNotifications } from '../../services/restNotifications';
import { useProfileStore } from '../../store/useProfileStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { EXPERIENCE_LEVELS, INJURIES, SEXES, TRAINING_LOCATIONS, type UserProfileInput } from '../../types/types';
import {
  EXPERIENCE_LABELS,
  INJURY_LABELS,
  SEX_LABELS,
  TRAINING_LOCATION_LABELS,
  WEIGHT_UNIT_LABELS,
} from '../../utils/labels';
import { Text } from '../ui/Text';
import { SegmentedControl } from './SegmentedControl';
import { exportHistoryCsv } from './exportHistory';

const REST_PRESETS = [60, 90, 120, 180] as const;
const THEME_OPTIONS = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
] as const;
const UNIT_OPTIONS = (['kg', 'lb'] as const).map((value) => ({ value, label: WEIGHT_UNIT_LABELS[value] }));
const REMINDER_STEP_MINUTES = 30;
/** Lunes = 0 … domingo = 6 (igual que `reminderDays`). */
const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'] as const;

const formatTimeOfDay = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${(minutes % 60).toString().padStart(2, '0')}`;

/** Secciones de ajustes (se muestran dentro de la pantalla Perfil). */
export function SettingsSections() {
  const { colors } = useTheme();
  const profile = useProfileStore((s) => s.profile);
  const [exporting, setExporting] = useState(false);
  const error = useProfileStore((s) => s.error);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const device = useSettingsStore();
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  // El error queda en el store y se muestra abajo.
  const update = (input: UserProfileInput) => void updateProfile(input).catch(() => undefined);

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
      <Section title="Apariencia">
        <SegmentedControl
          accessibilityLabel="Tema"
          options={THEME_OPTIONS}
          value={device.themePreference}
          onChange={(themePreference) => updateSettings({ themePreference })}
        />
      </Section>

      <Section title="Tu perfil">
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

      <Card onPress={() => router.push('/import')} accessibilityLabel="Importar historial desde Hevy o Strong">
        <View style={styles.row}>
          <IconTile name="cloud-upload-outline" />
          <View style={styles.flex}>
            <Text style={[styles.label, { color: colors.text }]}>Importar historial</Text>
            <Text style={[styles.caption, { color: colors.textMuted }]}>Traé tus entrenamientos desde Hevy o Strong (CSV).</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </View>
      </Card>

      <Card
        onPress={exporting ? undefined : onExport}
        accessibilityLabel="Exportar historial a CSV"
      >
        <View style={styles.row}>
          <IconTile name="download-outline" />
          <View style={styles.flex}>
            <Text style={[styles.label, { color: colors.text }]}>Exportar CSV</Text>
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              {exporting ? 'Preparando…' : 'Compartí todo tu historial como texto CSV.'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </View>
      </Card>

      <Section title="Entrenamiento">
        <Text style={[styles.label, { color: colors.text }]}>Unidad de peso</Text>
        <SegmentedControl
          accessibilityLabel="Unidad de peso"
          options={UNIT_OPTIONS}
          value={profile.weightUnit}
          onChange={(weightUnit) => update({ weightUnit })}
        />
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Tu historial no cambia: solo se muestra y se carga en la unidad elegida.
        </Text>
        <Text style={[styles.label, { color: colors.text }]}>Descanso por defecto</Text>
        <View style={styles.chips}>
          {/* Si el valor guardado no es un preset (p. ej. 75 s), se muestra igual para no perderlo de vista. */}
          {(REST_PRESETS.includes(profile.defaultRestSeconds as (typeof REST_PRESETS)[number])
            ? [...REST_PRESETS]
            : [...REST_PRESETS, profile.defaultRestSeconds].sort((a, b) => a - b)
          ).map((seconds) => (
            <Chip
              key={seconds}
              label={`${seconds} s`}
              selected={profile.defaultRestSeconds === seconds}
              onPress={() => update({ defaultRestSeconds: seconds })}
            />
          ))}
        </View>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Es el descanso con el que se agregan ejercicios a una rutina; después lo podés cambiar en cada uno.
        </Text>
        <SwitchRow
          icon="speedometer-outline"
          label="Esfuerzo percibido (RPE)"
          description="Agrega una columna para anotar, del 1 al 10, qué tan dura fue cada serie (10 = no podías hacer ni una repetición más)."
          value={profile.rpeEnabled}
          onChange={(rpeEnabled) => update({ rpeEnabled })}
        />
      </Section>

      <Section title="Durante el entrenamiento (este teléfono)">
        <SwitchRow
          icon="bulb-outline"
          label="Pantalla siempre encendida"
          description="La pantalla no se apaga mientras estás en la sesión."
          value={device.keepScreenOn}
          onChange={(keepScreenOn) => updateSettings({ keepScreenOn })}
        />
        <SwitchRow
          icon="phone-portrait-outline"
          label="Vibrar al terminar el descanso"
          value={device.restVibration}
          onChange={(restVibration) => updateSettings({ restVibration })}
        />
        <SwitchRow
          icon="volume-high-outline"
          label="Avisos por voz"
          description="Anuncia el descanso y, al terminar, cuál es la próxima serie. En iPhone no suena con el modo silencio."
          value={device.voiceCues}
          onChange={(voiceCues) => updateSettings({ voiceCues })}
        />
      </Section>

      <Section title="Avisos (este teléfono)">
        <SwitchRow
          icon="flame-outline"
          label="Racha en riesgo"
          description="A las 20 h del último día en que podés entrenar sin perder tu racha."
          value={device.streakReminders}
          onChange={(streakReminders) => updateSettings({ streakReminders })}
        />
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
    </View>
  );
}

function IconTile({ name }: { name: ComponentProps<typeof Ionicons>['name'] }) {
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
  icon?: ComponentProps<typeof Ionicons>['name'];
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
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>{title}</Text>
      <Card style={styles.sectionCard}>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
  section: { gap: spacing.sm },
  sectionTitle: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, paddingHorizontal: 4 },
  iconTile: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  switchRow: { minHeight: 44 },
  sectionCard: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { fontSize: fontSize.md, fontWeight: '600' },
  caption: { fontSize: fontSize.sm },
});
