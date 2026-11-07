import { StyleSheet, Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { fontFamily } from '../../theme/theme';

export interface TextProps extends RNTextProps {
  /** Cifras (pesos, reps, tiempos): JetBrains Mono con números tabulares. */
  mono?: boolean;
}

type Weight = NonNullable<TextStyle['fontWeight']>;

function familyFor(weight: Weight | undefined, mono: boolean): string {
  const w = weight === undefined ? 400 : weight === 'bold' ? 700 : weight === 'normal' ? 400 : Number(weight);
  if (mono) return w >= 700 ? fontFamily.monoBold : fontFamily.mono;
  if (w >= 900) return fontFamily.black;
  if (w >= 700) return fontFamily.bold;
  if (w >= 600) return fontFamily.semibold;
  if (w >= 500) return fontFamily.medium;
  return fontFamily.regular;
}

/**
 * Reemplazo de `Text` de React Native: aplica Inter (o JetBrains Mono con `mono`) eligiendo la
 * familia según `fontWeight`, porque en Android las fuentes custom no interpolan el peso.
 */
export function Text({ style, mono = false, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style) as TextStyle | undefined;
  // fontWeight se quita: la familia ya lleva el peso y Android lo aplicaría doble (falso bold).
  const { fontWeight, ...rest } = flat ?? {};
  return (
    <RNText
      {...props}
      style={[
        { fontFamily: familyFor(fontWeight, mono) },
        mono && { fontVariant: ['tabular-nums'] },
        rest,
      ]}
    />
  );
}
