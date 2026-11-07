import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import { Text } from '../ui/Text';

export interface ChartPoint {
  /** Posición en X (p. ej. epoch ms). Los puntos se ordenan por este valor. */
  x: number;
  y: number;
}

interface LineChartProps {
  points: readonly ChartPoint[];
  height?: number;
  /** Cómo mostrar los valores del eje Y (ej. 80 → "80 kg"). */
  formatY?: (value: number) => string;
  /** Descripción para lectores de pantalla (el gráfico en sí no es accesible). */
  accessibilityLabel: string;
}

const PADDING = { top: 8, bottom: 8, left: 4, right: 4 };
const Y_LABELS_WIDTH = 56;

/** Gráfico de línea simple: escala Y ajustada a los datos con un margen, sin dependencias de charts. */
export function LineChart({ points, height = 180, formatY = String, accessibilityLabel }: LineChartProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.max(0, e.nativeEvent.layout.width - Y_LABELS_WIDTH));

  const sorted = [...points].sort((a, b) => a.x - b.x);
  const ys = sorted.map((p) => p.y);
  const rawMin = Math.min(...ys);
  const rawMax = Math.max(...ys);
  // Margen para que la línea no toque los bordes; con un solo valor, un rango artificial.
  const span = rawMax - rawMin || Math.max(1, Math.abs(rawMax) * 0.05);
  const minY = rawMin - span * 0.15;
  const maxY = rawMax + span * 0.15;
  const minX = sorted[0]?.x ?? 0;
  const spanX = (sorted[sorted.length - 1]?.x ?? 0) - minX;

  const innerWidth = width - PADDING.left - PADDING.right;
  const innerHeight = height - PADDING.top - PADDING.bottom;
  const toX = (x: number) => PADDING.left + (spanX === 0 ? innerWidth / 2 : ((x - minX) / spanX) * innerWidth);
  const toY = (y: number) => PADDING.top + (1 - (y - minY) / (maxY - minY)) * innerHeight;

  const gridValues = [maxY, (maxY + minY) / 2, minY];

  return (
    <View
      style={[styles.container, { height }]}
      onLayout={onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.yLabels, { height }]}>
        {gridValues.map((value, i) => (
          <Text key={i} style={[styles.yLabel, { color: colors.textMuted }]} numberOfLines={1}>
            {formatY(value)}
          </Text>
        ))}
      </View>
      {width > 0 && sorted.length > 0 && (
        <Svg width={width} height={height}>
          {gridValues.map((value, i) => (
            <Line
              key={i}
              x1={0}
              x2={width}
              y1={toY(value)}
              y2={toY(value)}
              stroke={colors.border}
              strokeDasharray="4 4"
              strokeWidth={1}
            />
          ))}
          {sorted.length > 1 && (
            <Polyline
              points={sorted.map((p) => `${toX(p.x)},${toY(p.y)}`).join(' ')}
              fill="none"
              stroke={colors.primary}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {sorted.map((p, i) => (
            <Circle
              key={i}
              cx={toX(p.x)}
              cy={toY(p.y)}
              r={i === sorted.length - 1 ? 5 : 3}
              fill={i === sorted.length - 1 ? colors.primary : colors.surface}
              stroke={colors.primary}
              strokeWidth={2}
            />
          ))}
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row' },
  yLabels: {
    width: Y_LABELS_WIDTH,
    justifyContent: 'space-between',
    paddingVertical: PADDING.top - fontSize.xs / 2,
    paddingRight: spacing.xs,
  },
  yLabel: { fontSize: fontSize.xs, textAlign: 'right' },
});
