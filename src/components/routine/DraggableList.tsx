import { useMemo, useState, type ReactNode } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  View,
  type GestureResponderHandlers,
  type LayoutRectangle,
} from 'react-native';

import { spacing } from '../../theme/theme';

const GAP = spacing.md;

interface DragState {
  id: string;
  from: number;
  target: number;
}

interface Callbacks {
  ids: readonly string[];
  onMove: (id: string, toIndex: number) => void;
  setDraggingId: (id: string | null) => void;
  onDragChange?: (dragging: boolean) => void;
}

/**
 * Estado mutable del arrastre, fuera de React (misma idea que DraggableChipRow, pero vertical):
 * los PanResponder de cada handle leen siempre los últimos callbacks.
 */
function createController() {
  const layouts = new Map<string, LayoutRectangle>();
  const shifts = new Map<string, Animated.Value>();
  const dragY = new Animated.Value(0);
  let drag: DragState | null = null;
  let callbacks: Callbacks | null = null;

  const shiftOf = (id: string): Animated.Value => {
    let value = shifts.get(id);
    if (!value) {
      value = new Animated.Value(0);
      shifts.set(id, value);
    }
    return value;
  };

  const move = (dy: number) => {
    const dragged = drag && layouts.get(drag.id);
    if (!drag || !dragged || !callbacks) return;
    const current = drag;
    dragY.setValue(dy);

    const center = dragged.y + dragged.height / 2 + dy;
    const target = callbacks.ids.filter((id) => {
      if (id === current.id) return false;
      const layout = layouts.get(id);
      return layout ? layout.y + layout.height / 2 < center : false;
    }).length;
    if (target === current.target) return;
    current.target = target;

    const offset = dragged.height + GAP;
    callbacks.ids.forEach((id, index) => {
      if (id === current.id) return;
      let toValue = 0;
      if (current.from < target && index > current.from && index <= target) toValue = -offset;
      if (target < current.from && index >= target && index < current.from) toValue = offset;
      Animated.timing(shiftOf(id), {
        toValue,
        duration: 150,
        useNativeDriver: true,
      }).start();
    });
  };

  const end = () => {
    const current = drag;
    if (!current) return;
    drag = null;
    if (current.target !== current.from) callbacks?.onMove(current.id, current.target);
    dragY.setValue(0);
    shifts.forEach((value) => value.setValue(0));
    callbacks?.setDraggingId(null);
    callbacks?.onDragChange?.(false);
  };

  return {
    dragY,
    shiftOf,
    move,
    end,
    setLayout: (id: string, layout: LayoutRectangle) => layouts.set(id, layout),
    setCallbacks: (next: Callbacks) => {
      callbacks = next;
    },
    start: (id: string) => {
      if (!callbacks) return;
      const from = callbacks.ids.indexOf(id);
      if (from === -1 || callbacks.ids.length < 2) return;
      drag = { id, from, target: from };
      dragY.setValue(0);
      callbacks.setDraggingId(id);
      callbacks.onDragChange?.(true);
    },
  };
}

type Controller = ReturnType<typeof createController>;

export interface DragHandleInfo {
  /** Van en la vista del handle: el arrastre empieza al tocarlo y moverlo. */
  handlers: GestureResponderHandlers;
  isDragging: boolean;
}

interface DraggableListProps<T> {
  items: readonly T[];
  getId: (item: T) => string;
  /** Se llama al soltar con la posición final del elemento. */
  onMove: (id: string, toIndex: number) => void;
  renderItem: (item: T, index: number, handle: DragHandleInfo) => ReactNode;
  /** Avisa cuando empieza/termina un arrastre (p. ej. para frenar el scroll del contenedor). */
  onDragChange?: (dragging: boolean) => void;
}

function DragRow({
  id,
  controller,
  isDragging,
  children,
}: {
  id: string;
  controller: Controller;
  isDragging: boolean;
  children: (handle: DragHandleInfo) => ReactNode;
}) {
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => controller.start(id),
        onPanResponderMove: (_, gesture) => controller.move(gesture.dy),
        onPanResponderRelease: controller.end,
        onPanResponderTerminate: controller.end,
        onPanResponderTerminationRequest: () => false,
      }),
    [controller, id],
  );

  const transform = isDragging ? [{ translateY: controller.dragY }] : [{ translateY: controller.shiftOf(id) }];
  return (
    <Animated.View
      onLayout={(e) => controller.setLayout(id, e.nativeEvent.layout)}
      style={[{ transform }, isDragging && styles.dragging]}
    >
      {children({ handlers: panResponder.panHandlers, isDragging })}
    </Animated.View>
  );
}

/** Lista vertical cuyos elementos se reordenan arrastrando su handle (PanResponder + Animated, sin dependencias). */
export function DraggableList<T>({ items, getId, onMove, renderItem, onDragChange }: DraggableListProps<T>) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [controller] = useState(createController);
  const ids = items.map(getId);

  // Se actualiza en cada render para que los PanResponder lean siempre el último estado.
  controller.setCallbacks({ ids, onMove, setDraggingId, onDragChange });

  return (
    <View style={styles.list}>
      {items.map((item, index) => {
        const id = ids[index] as string;
        return (
          <DragRow key={id} id={id} controller={controller} isDragging={id === draggingId}>
            {(handle) => renderItem(item, index, handle)}
          </DragRow>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: GAP },
  dragging: { zIndex: 1, elevation: 4 },
});
