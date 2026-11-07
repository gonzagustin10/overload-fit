import { useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';

import { fontSize, useTheme } from '../../theme/theme';
import { axisTicks } from '../../utils/chartAxis';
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
  /** Si se pasa, muestra etiquetas de fecha bajo el gráfico: recibe el valor X y el ancho total del rango X. */
  formatX?: (x: number, spanX: number) => string;
  /** Cantidad de etiquetas del eje X (por defecto 3). */
  xTickCount?: number;
}

const X_LABEL_HEIGHT = 18;
const X_LABEL_WIDTH = 56;

const PADDING = { top: 16, bottom: 8, left: 8, right: 8 };

/** Gráfico de línea simple: escala Y ajustada a los datos con un margen, sin dependencias de charts. */
export function LineChart({ points, height = 180, formatY = String, accessibilityLabel, formatX, xTickCount = 3 }: LineChartProps) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.max(0, e.nativeEvent.layout.width));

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

  const padBottom = PADDING.bottom + (formatX ? X_LABEL_HEIGHT : 0);
  const innerWidth = width - PADDING.left - PADDING.right;
  const innerHeight = height - PADDING.top - padBottom;
  const toX = (x: number) => PADDING.left + (spanX === 0 ? innerWidth / 2 : ((x - minX) / spanX) * innerWidth);
  const toY = (y: number) => PADDING.top + (1 - (y - minY) / (maxY - minY)) * innerHeight;

  const baseY = PADDING.top + innerHeight;
  const linePoints = sorted.map((p) => `${toX(p.x)},${toY(p.y)}`).join(' ');

  return (
    <View
      style={[styles.container, { height }]}
      onLayout={onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {width > 0 && sorted.length > 0 && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id="lineChartFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.primary} stopOpacity={0.3} />
              <Stop offset="1" stopColor={colors.primary} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {[maxY, minY].map((value, i) => (
            <Line
              key={i}
              x1={0}
              x2={width}
              y1={toY(value)}
              y2={toY(value)}
              stroke={colors.border}
              strokeDasharray="3 5"
              strokeWidth={1}
              opacity={0.7}
            />
          ))}
          {sorted.length > 1 && (
            <Path
              d={`M${toX(minX)},${baseY} L${linePoints.split(' ').join(' L')} L${toX(minX + spanX)},${baseY} Z`}
              fill="url(#lineChartFill)"
            />
          )}
          {sorted.length > 1 && (
            <Polyline
              points={linePoints}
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
              fill={colors.primary}
              stroke={i === sorted.length - 1 ? colors.surface : colors.primary}
              strokeWidth={i === sorted.length - 1 ? 2 : 0}
            />
          ))}
        </Svg>
      )}
      <Text mono style={[styles.axisLabel, styles.axisTop, { color: colors.textMuted }]} numberOfLines={1}>
        {formatY(rawMax)}
      </Text>
      {formatX &&
        width > 0 &&
        sorted.length > 0 &&
        axisTicks(minX, minX + spanX, Math.min(xTickCount, sorted.length)).map((tick, i) => {
          // Etiquetas centradas en su punto, sin salirse de los bordes del gráfico.
          const left = Math.min(Math.max(toX(tick) - X_LABEL_WIDTH / 2, 0), Math.max(0, width - X_LABEL_WIDTH));
          return (
            <Text
              key={i}
              mono
              style={[styles.xLabel, { left, width: X_LABEL_WIDTH, color: colors.textMuted }]}
              numberOfLines={1}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {formatX(tick, spanX)}
            </Text>
          );
        })}
      {rawMax !== rawMin && (
        <Text mono style={[styles.axisLabel, styles.axisBottom, formatX ? { bottom: X_LABEL_HEIGHT } : null, { color: colors.textMuted }]} numberOfLines={1}>
          {formatY(rawMin)}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  axisLabel: { position: 'absolute', left: 8, fontSize: fontSize.xs - 1 },
  axisTop: { top: 0 },
  axisBottom: { bottom: 0 },
  xLabel: { position: 'absolute', bottom: 0, textAlign: 'center', fontSize: fontSize.xs - 1 },
});
