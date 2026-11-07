import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Stepper } from '../components/ui/Stepper';
import { MAX_REST_SECONDS } from '../db/repositories/ProfileRepository';
import { prepareRestNotifications } from '../services/restNotifications';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { fontSize, spacing, useTheme } from '../theme/theme';
import { EXPERIENCE_LEVELS, INJURIES, SEXES, TRAINING_LOCATIONS, WEIGHT_UNITS, type UserProfileInput } from '../types/types';
import { formatWeight } from '../utils/format';
import {
  EXPERIENCE_LABELS,
  INJURY_LABELS,
  SEX_LABELS,
  TRAINING_LOCATION_LABELS,
  WEIGHT_UNIT_LABELS,
} from '../utils/labels';
import { Text } from '../components/ui/Text';

const REST_STEP_SECONDS = 15;
const REMINDER_STEP_MINUTES = 30;
/** Lunes = 0 … domingo = 6 (igual que `reminderDays`). */
const WEEKDAY_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
const WEEKDAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'] as const;

const formatTimeOfDay = (minutes: number) =>
  `${Math.floor(minutes / 60)}:${(minutes % 60).toString().padStart(2, '0')}`;

const formatRest = (seconds: number) =>
  seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${(seconds % 60).toString().padStart(2, '0')} min`;

export default function SettingsScreen() {
  const { colors } = useTheme();
  const profile = useProfileStore((s) => s.profile);
  const latestWeight = useProfileStore((s) => s.bodyWeights[0] ?? null);
  const error = useProfileStore((s) => s.error);
  const updateProfile = useProfileStore((s) => s.updateProfile);
  const device = useSettingsStore();
  const updateSettings = useSettingsStore((s) => s.updateSettings);

  // El error queda en el store y se muestra abajo.
  const update = (input: UserProfileInput) => void updateProfile(input).catch(() => undefined);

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
    <ScrollView contentContainerStyle={styles.content}>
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

      <Card onPress={() => router.push('/body-weight')} accessibilityLabel="Peso corporal">
        <View style={styles.row}>
          <Ionicons name="scale-outline" size={22} color={colors.primary} />
          <View style={styles.flex}>
            <Text style={[styles.label, { color: colors.text }]}>Peso corporal</Text>
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              {latestWeight
                ? `Último: ${formatWeight(latestWeight.weightKg, profile.weightUnit)} ${profile.weightUnit}`
                : 'Sin registros'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </View>
      </Card>

      <Card onPress={() => router.push('/import')} accessibilityLabel="Importar historial desde Hevy o Strong">
        <View style={styles.row}>
          <Ionicons name="cloud-upload-outline" size={22} color={colors.primary} />
          <View style={styles.flex}>
            <Text style={[styles.label, { color: colors.text }]}>Importar historial</Text>
            <Text style={[styles.caption, { color: colors.textMuted }]}>Traé tus entrenamientos desde Hevy o Strong (CSV).</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </View>
      </Card>

      <Section title="Entrenamiento">
        <Text style={[styles.label, { color: colors.text }]}>Unidad de peso</Text>
        <View style={styles.chips}>
          {WEIGHT_UNITS.map((unit) => (
            <Chip
              key={unit}
              label={WEIGHT_UNIT_LABELS[unit]}
              selected={profile.weightUnit === unit}
              onPress={() => update({ weightUnit: unit })}
            />
          ))}
        </View>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Tu historial no cambia: solo se muestra y se carga en la unidad elegida.
        </Text>
        <Stepper
          label="Descanso por defecto"
          value={profile.defaultRestSeconds}
          min={0}
          max={MAX_REST_SECONDS}
          step={REST_STEP_SECONDS}
          format={formatRest}
          onChange={(defaultRestSeconds) => update({ defaultRestSeconds })}
        />
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Es el descanso con el que se agregan ejercicios a una rutina; después lo podés cambiar en cada uno.
        </Text>
        <SwitchRow
          label="Esfuerzo percibido (RPE)"
          description="Agrega una columna para anotar, del 1 al 10, qué tan dura fue cada serie (10 = no podías hacer ni una repetición más)."
          value={profile.rpeEnabled}
          onChange={(rpeEnabled) => update({ rpeEnabled })}
        />
      </Section>

      <Section title="Durante el entrenamiento (este teléfono)">
        <SwitchRow
          label="Pantalla siempre encendida"
          description="La pantalla no se apaga mientras estás en la sesión."
          value={device.keepScreenOn}
          onChange={(keepScreenOn) => updateSettings({ keepScreenOn })}
        />
        <SwitchRow
          label="Vibrar al terminar el descanso"
          value={device.restVibration}
          onChange={(restVibration) => updateSettings({ restVibration })}
        />
        <SwitchRow
          label="Avisos por voz"
          description="Anuncia el descanso y, al terminar, cuál es la próxima serie. En iPhone no suena con el modo silencio."
          value={device.voiceCues}
          onChange={(voiceCues) => updateSettings({ voiceCues })}
        />
      </Section>

      <Section title="Avisos (este teléfono)">
        <SwitchRow
          label="Racha en riesgo"
          description="A las 20 h del último día en que podés entrenar sin perder tu racha."
          value={device.streakReminders}
          onChange={(streakReminders) => updateSettings({ streakReminders })}
        />
        <SwitchRow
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
    </ScrollView>
  );
}

function SwitchRow({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
        {description && <Text style={[styles.caption, { color: colors.textMuted }]}>{description}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ true: colors.primary, false: colors.border }}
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
  content: { padding: spacing.lg, gap: spacing.lg },
  section: { gap: spacing.sm },
  sectionTitle: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  sectionCard: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  label: { fontSize: fontSize.md, fontWeight: '600' },
  caption: { fontSize: fontSize.sm },
});
