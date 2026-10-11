import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StateView } from '../components/ui/StateView';
import { TextField } from '../components/ui/TextField';
import { isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useSyncStore } from '../store/useSyncStore';
import { fontSize, spacing, useTheme } from '../theme/theme';

type Mode = 'signIn' | 'signUp';

const MIN_PASSWORD = 6;

export default function AccountScreen() {
  const user = useAuthStore((s) => s.user);

  if (!isSupabaseConfigured) {
    return (
      <StateView
        icon="cloud-offline-outline"
        title="Sincronización no disponible"
        message="Esta versión de la app no tiene Supabase configurado. Tus datos se guardan solo en este teléfono."
      />
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {user && !user.isLocal ? <SignedInView email={user.email} /> : <AuthForm />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SignedInView({ email }: { email: string | null }) {
  const { colors } = useTheme();
  const status = useSyncStore((s) => s.status);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);
  const error = useSyncStore((s) => s.error);
  const syncNow = useSyncStore((s) => s.syncNow);
  const signOut = useAuthStore((s) => s.signOut);
  const isAuthenticating = useAuthStore((s) => s.isAuthenticating);

  const statusLabel =
    status === 'syncing' ? 'Sincronizando…' : status === 'error' ? 'Error al sincronizar' : 'Sincronizado';

  return (
    <>
      <Card>
        <Text style={[styles.overline, { color: colors.textMuted }]}>Sesión iniciada</Text>
        <Text style={[styles.title, { color: colors.text }]}>{email ?? 'Cuenta'}</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Tus rutinas y entrenamientos se respaldan en la nube y se sincronizan entre dispositivos.
        </Text>
      </Card>

      <Card>
        <View style={styles.row}>
          <Text style={[styles.subtitle, { color: colors.text }]}>Sincronización</Text>
          <Badge label={statusLabel} tone={status === 'error' ? 'neutral' : status === 'syncing' ? 'primary' : 'success'} />
        </View>
        {lastSyncedAt && (
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Última: {new Date(lastSyncedAt).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}
          </Text>
        )}
        {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}
        <Button
          title="Sincronizar ahora"
          icon="sync"
          variant="secondary"
          loading={status === 'syncing'}
          onPress={() => void syncNow()}
        />
      </Card>

      <Button
        title="Cerrar sesión"
        icon="log-out-outline"
        variant="danger"
        loading={isAuthenticating}
        onPress={() => void signOut().catch(() => undefined)}
      />
    </>
  );
}

function AuthForm() {
  const { colors } = useTheme();
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const isAuthenticating = useAuthStore((s) => s.isAuthenticating);
  const authError = useAuthStore((s) => s.authError);
  const pendingConfirmationEmail = useAuthStore((s) => s.pendingConfirmationEmail);

  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());
  const passwordValid = password.length >= MIN_PASSWORD;

  const submit = () => {
    // Los errores quedan en authError y se muestran en el formulario.
    void (mode === 'signIn' ? signIn(email, password) : signUp(email, password)).catch(() => undefined);
  };

  return (
    <>
      <Card>
        <Text style={[styles.title, { color: colors.text }]}>
          {mode === 'signIn' ? 'Iniciá sesión' : 'Creá tu cuenta'}
        </Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Hoy tus datos están solo en este teléfono. Con una cuenta se respaldan en la nube y podés usarlos en
          otros dispositivos. Lo que ya registraste se conserva y pasa a tu cuenta.
        </Text>
      </Card>

      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="vos@ejemplo.com"
      />
      <TextField
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
        textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
        error={mode === 'signUp' && password.length > 0 && !passwordValid ? `Mínimo ${MIN_PASSWORD} caracteres.` : null}
      />

      {authError && <Text style={[styles.caption, { color: colors.danger }]}>{authError}</Text>}
      {pendingConfirmationEmail && (
        <Text style={[styles.caption, { color: colors.success }]}>
          Te enviamos un email a {pendingConfirmationEmail}. Confirmalo y después iniciá sesión.
        </Text>
      )}

      <Button
        title={mode === 'signIn' ? 'Iniciar sesión' : 'Crear cuenta'}
        size="lg"
        fullWidth
        loading={isAuthenticating}
        disabled={!emailValid || !passwordValid}
        onPress={submit}
      />
      <Button
        title={mode === 'signIn' ? '¿No tenés cuenta? Registrate' : 'Ya tengo cuenta'}
        variant="secondary"
        onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  overline: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  title: { fontSize: fontSize.xl, fontWeight: '700' },
  subtitle: { fontSize: fontSize.md, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
});
