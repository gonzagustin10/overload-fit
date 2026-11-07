import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fontFamily, fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { Text } from './Text';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  error?: string | null;
}

/** Campo de texto. Con `secureTextEntry` muestra un ojo para ver u ocultar lo escrito. */
export function TextField({ label, error, secureTextEntry, ...inputProps }: TextFieldProps) {
  const { colors } = useTheme();
  const [revealed, setRevealed] = useState(false);
  const hidden = secureTextEntry === true && !revealed;

  return (
    <View style={styles.container}>
      {label && <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>}
      <View
        style={[
          styles.inputRow,
          { backgroundColor: colors.surfaceMuted, borderColor: error ? colors.danger : colors.border },
        ]}
      >
        <TextInput
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={label}
          {...inputProps}
          secureTextEntry={hidden}
          style={[styles.input, { color: colors.text }]}
        />
        {secureTextEntry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            hitSlop={8}
            onPress={() => setRevealed((r) => !r)}
            style={styles.toggle}
          >
            <Ionicons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      {error && <Text style={[styles.error, { color: colors.danger }]}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { fontSize: fontSize.sm, fontWeight: '600' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  input: {
    flex: 1,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    fontSize: fontSize.md,
    fontFamily: fontFamily.regular,
  },
  toggle: { paddingHorizontal: spacing.md, minHeight: 44, justifyContent: 'center' },
  error: { fontSize: fontSize.xs },
});
