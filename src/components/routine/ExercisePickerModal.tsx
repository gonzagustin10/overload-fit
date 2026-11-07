import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useExerciseStore } from '../../store/useExerciseStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { Exercise, UUID } from '../../types/types';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { InjuryCaution } from '../exercises/InjuryCaution';
import { ExerciseFilterBar, useFilteredExercises } from '../exercises/ExerciseFilterBar';
import { Button } from '../ui/Button';
import { StateView } from '../ui/StateView';
import { Text } from '../ui/Text';

interface ExercisePickerModalProps {
  visible: boolean;
  dayName: string;
  /** Ejercicios que ya están en el día (se muestran marcados). */
  selectedIds: ReadonlySet<UUID>;
  /** Tocar un ejercicio lo agrega o lo quita del día; el modal queda abierto para elegir varios. */
  onToggle: (exercise: Exercise) => void;
  onClose: () => void;
  /** Título del modal (por defecto, para agregar ejercicios a un día). */
  title?: string;
  /** Texto bajo el título (por defecto, el día y la cantidad de seleccionados). */
  subtitle?: string;
  /** Elegir un ejercicio lo selecciona y cierra el modal (para elegir uno solo). */
  closeOnSelect?: boolean;
}

export function ExercisePickerModal({
  visible,
  dayName,
  selectedIds,
  onToggle,
  onClose,
  title = 'Agregar ejercicios',
  subtitle,
  closeOnSelect = false,
}: ExercisePickerModalProps) {
  const { colors } = useTheme();
  const isLoading = useExerciseStore((s) => s.isLoading);
  const loadExercises = useExerciseStore((s) => s.loadExercises);

  const [query, setQuery] = useState('');
  const filtered = useFilteredExercises(query);

  useEffect(() => {
    if (visible) void loadExercises();
  }, [visible, loadExercises]);

  // La búsqueda se limpia al cerrar, así el modal abre siempre vacío.
  const close = () => {
    setQuery('');
    onClose();
  };

  const renderItem = ({ item }: { item: Exercise }) => {
    const selected = selectedIds.has(item.id);
    return (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={item.name}
        onPress={() => {
          onToggle(item);
          if (closeOnSelect) close();
        }}
        style={({ pressed }) => [
          styles.item,
          { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primaryMuted : colors.surface },
          pressed && styles.pressed,
        ]}
      >
        <View style={[styles.thumb, { backgroundColor: selected ? colors.surface : colors.surfaceMuted }]}>
          <Ionicons name="barbell-outline" size={20} color={selected ? colors.primaryStrong : colors.textMuted} />
        </View>
        <View style={styles.itemText}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            {MUSCLE_GROUP_LABELS[item.muscleGroup]} · {EQUIPMENT_LABELS[item.equipment]}
          </Text>
          <InjuryCaution exerciseId={item.id} />
        </View>
        <Ionicons
          name={selected ? 'checkmark-circle' : 'add-circle-outline'}
          size={24}
          color={selected ? colors.primary : colors.textMuted}
        />
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {subtitle ?? `${dayName} · ${selectedIds.size} seleccionados`}
            </Text>
          </View>
          <Button title={closeOnSelect ? 'Cancelar' : 'Listo'} onPress={close} />
        </View>

        <ExerciseFilterBar query={query} onQueryChange={setQuery} />

        <FlatList
          data={filtered}
          keyExtractor={(e) => e.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            isLoading ? null : <StateView icon="search-outline" title="Sin resultados" message="Probá con otro nombre o grupo." />
          }
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  headerText: { flex: 1 },
  title: { fontSize: fontSize.xl, fontWeight: '700' },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    minHeight: 64,
  },
  thumb: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, gap: 2 },
  name: { fontSize: fontSize.md, fontWeight: '600' },
  meta: { fontSize: fontSize.sm },
  pressed: { opacity: 0.85 },
});
