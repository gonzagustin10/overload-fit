import { useLayoutEffect, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View, type LayoutRectangle } from 'react-native';

import { spacing } from '../../theme/theme';
import { Chip } from './Chip';

export interface DraggableChipItem {
  id: string;
  label: string;
}

interface DraggableChipRowProps {
  items: readonly DraggableChipItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Se llama al soltar (o con las acciones de accesibilidad) con la posición final. */
  onMove: (id: string, toIndex: number) => void;
  /** Avisa cuando empieza/termina un arrastre (p. ej. para frenar el scroll del contenedor). */
  onDragChange?: (dragging: boolean) => void;
}

const GAP = spacing.sm;

interface DragCallbacks {
  items: readonly DraggableChipItem[];
  onMove: (id: string, toIndex: number) => void;
  onDragChange?: (dragging: boolean) => void;
  setDraggingId: (id: string | null) => void;
}

/**
 * Estado mutable del arrastre, fuera de React: se crea una vez por fila y el PanResponder
 * lee siempre los últimos callbacks (los actualiza `setCallbacks` después de cada render).
 */
function createDragController() {
  const layouts = new Map<string, LayoutRectangle>();
  const shifts = new Map<string, Animated.Value>();
  const dragX = new Animated.Value(0);
  const lift = new Animated.Value(1);
  let drag: { id: string; from: number; target: number } | null = null;
  let callbacks: DragCallbacks | null = null;

  const shiftOf = (id: string): Animated.Value => {
    let value = shifts.get(id);
    if (!value) {
      value = new Animated.Value(0);
      shifts.set(id, value);
    }
    return value;
  };

  const updateTarget = (dx: number) => {
    const dragged = drag && layouts.get(drag.id);
    if (!drag || !dragged || !callbacks) return;
    const current = drag;

    const center = dragged.x + dragged.width / 2 + dx;
    const target = callbacks.items.filter((item) => {
      if (item.id === current.id) return false;
      const layout = layouts.get(item.id);
      return layout ? layout.x + layout.width / 2 < center : false;
    }).length;
    if (target === current.target) return;
    current.target = target;

    // Los chips entre la posición original y la nueva se corren el ancho del arrastrado.
    const offset = dragged.width + GAP;
    callbacks.items.forEach((item, index) => {
      if (item.id === current.id) return;
      let toValue = 0;
      if (current.from < target && index > current.from && index <= target) toValue = -offset;
      if (target < current.from && index >= target && index < current.from) toValue = offset;
      Animated.timing(shiftOf(item.id), { toValue, duration: 150, useNativeDriver: true }).start();
    });
  };

  const endDrag = () => {
    const current = drag;
    drag = null;
    if (current && current.target !== current.from) callbacks?.onMove(current.id, current.target);
    // El nuevo orden ya ubica cada chip en su lugar: se limpian los desplazamientos.
    dragX.setValue(0);
    shifts.forEach((value) => value.setValue(0));
    lift.setValue(1);
    callbacks?.setDraggingId(null);
    callbacks?.onDragChange?.(false);
  };

  const panResponder = PanResponder.create({
    // Solo toma el gesto después del long press (cuando hay un arrastre en curso).
    onMoveShouldSetPanResponderCapture: () => drag !== null,
    onPanResponderMove: (_, gesture) => {
      dragX.setValue(gesture.dx);
      updateTarget(gesture.dx);
    },
    onPanResponderRelease: endDrag,
    onPanResponderTerminate: endDrag,
    onPanResponderTerminationRequest: () => false,
  });

  return {
    panHandlers: panResponder.panHandlers,
    dragX,
    lift,
    shiftOf,
    setLayout: (id: string, layout: LayoutRectangle) => layouts.set(id, layout),
    setCallbacks: (next: DragCallbacks) => {
      callbacks = next;
    },
    startDrag: (id: string) => {
      if (!callbacks) return;
      const from = callbacks.items.findIndex((item) => item.id === id);
      if (from === -1 || callbacks.items.length < 2) return;
      drag = { id, from, target: from };
      dragX.setValue(0);
      callbacks.setDraggingId(id);
      callbacks.onDragChange?.(true);
      Animated.spring(lift, { toValue: 1.08, useNativeDriver: true }).start();
    },
  };
}

/**
 * Fila de chips que se reordenan manteniendo presionado uno y arrastrándolo.
 * Hecho con PanResponder + Animated (sin dependencias nativas). Mientras se arrastra, el chip
 * sigue al dedo y los demás se corren para dejarle lugar; al soltar se aplica el nuevo orden.
 */
export function DraggableChipRow({ items, selectedId, onSelect, onMove, onDragChange }: DraggableChipRowProps) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [controller] = useState(createDragController);

  useLayoutEffect(() => {
    controller.setCallbacks({ items, onMove, onDragChange, setDraggingId });
  }, [controller, items, onMove, onDragChange]);

  return (
    <View style={styles.row} {...controller.panHandlers}>
      {items.map((item, index) => {
        const isDragging = item.id === draggingId;
        const transform = isDragging
          ? [{ translateX: controller.dragX }, { scale: controller.lift }]
          : [{ translateX: controller.shiftOf(item.id) }];
        return (
          <Animated.View
            key={item.id}
            onLayout={(e) => controller.setLayout(item.id, e.nativeEvent.layout)}
            style={[{ transform }, isDragging && styles.dragging]}
          >
            <Chip
              label={item.label}
              selected={item.id === selectedId}
              onPress={() => onSelect(item.id)}
              onLongPress={() => controller.startDrag(item.id)}
              delayLongPress={250}
              accessibilityHint="Mantené presionado y arrastrá para cambiar el orden."
              accessibilityActions={[
                { name: 'moveLeft', label: 'Mover antes' },
                { name: 'moveRight', label: 'Mover después' },
              ]}
              onAccessibilityAction={(e) => {
                const to = index + (e.nativeEvent.actionName === 'moveLeft' ? -1 : 1);
                if (to >= 0 && to < items.length) onMove(item.id, to);
              }}
            />
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: GAP },
  dragging: { zIndex: 1, elevation: 4 },
});
