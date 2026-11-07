import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StateView } from '../components/ui/StateView';
import { TextField } from '../components/ui/TextField';
import { isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { useSyncStore } from '../store/useSyncStore';
import { fontSize, spacing, useTheme } from '../theme/theme';
import { Text } from '../components/ui/Text';

type Mode = 'signIn' | 'signUp';

const MIN_PASSWORD = 6;
/** Espera entre emails de confirmación: el servidor de mail de Supabase manda muy pocos por hora. */
const EMAIL_COOLDOWN_MS = 60_000;

/** Segundos que faltan para poder mandar otro email (0 si ya se puede). Se actualiza cada segundo. */
function useEmailCooldown(sentAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (sentAt === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t >= sentAt + EMAIL_COOLDOWN_MS) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [sentAt]);

  // Acotado: justo después de mandar, `now` puede ser de antes del envío.
  const remainingMs = sentAt === null ? 0 : Math.min(EMAIL_COOLDOWN_MS, sentAt + EMAIL_COOLDOWN_MS - now);
  return Math.max(0, Math.ceil(remainingMs / 1000));
}

/** Cierra el modal; si se abrió desde un link y no hay pantalla debajo, va al inicio. */
function closeAccount() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function AccountScreen() {
  const user = useAuthStore((s) => s.user);
  const { colors } = useTheme();
  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={closeAccount}>
            <Text style={[styles.subtitle, { color: colors.primary }]}>Cerrar</Text>
          </Pressable>
        ),
      }}
    />
  );

  if (!isSupabaseConfigured) {
    return (
      <>
        {header}
        <StateView
          icon="cloud-offline-outline"
          title="Sincronización no disponible"
          message="Esta versión de la app no tiene Supabase configurado. Tus datos se guardan solo en este teléfono."
        />
      </>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {header}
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
  const loginNotice = useAuthStore((s) => s.loginNotice);
  const dismissLoginNotice = useAuthStore((s) => s.dismissLoginNotice);

  const goHome = () => {
    dismissLoginNotice();
    closeAccount();
  };

  const statusLabel =
    status === 'syncing' ? 'Sincronizando…' : status === 'error' ? 'Error al sincronizar' : 'Sincronizado';

  return (
    <>
      {loginNotice && (
        <Card style={{ backgroundColor: colors.successMuted, borderColor: colors.success }}>
          <View style={styles.row}>
            <Ionicons name="checkmark-circle" size={24} color={colors.success} />
            <Text style={[styles.subtitle, styles.flex, { color: colors.text }]}>{loginNotice}</Text>
          </View>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Tus datos de este teléfono ya pasaron a tu cuenta y se van a respaldar en la nube.
          </Text>
          <Button title="Ir al inicio" icon="home-outline" onPress={goHome} fullWidth />
        </Card>
      )}

      <Card>
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: colors.primaryMuted }]}>
            <Text style={[styles.avatarText, { color: colors.primaryStrong }]}>{(email ?? 'C').charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={[styles.overline, { color: colors.textMuted }]}>Sesión iniciada</Text>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {email ?? 'Cuenta'}
            </Text>
          </View>
        </View>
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
          <Text mono style={[styles.caption, { color: colors.textMuted }]}>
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
  const confirmationSentAt = useAuthStore((s) => s.confirmationSentAt);
  const resendConfirmation = useAuthStore((s) => s.resendConfirmation);
  const cooldown = useEmailCooldown(confirmationSentAt);
  const expiredSessionEmail = useAuthStore((s) => s.expiredSessionEmail);

  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState(expiredSessionEmail ?? '');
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

      {expiredSessionEmail && (
        <Card style={{ borderColor: colors.danger }}>
          <Text style={[styles.subtitle, { color: colors.text }]}>Tu sesión venció</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Iniciá sesión de nuevo con {expiredSessionEmail} para seguir sincronizando. Mientras tanto, todo lo que
            registres se guarda en este teléfono y se sube cuando vuelvas a entrar.
          </Text>
        </Card>
      )}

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
        <Card>
          <Text style={[styles.caption, { color: colors.success }]}>
            Te enviamos un email a {pendingConfirmationEmail}. Abrí el link desde este teléfono y la sesión se
            inicia sola (o confirmalo y después iniciá sesión). Si no llega, revisá spam.
          </Text>
          <Button
            title={cooldown > 0 ? `Reenviar email (${cooldown} s)` : 'Reenviar email'}
            icon="mail-outline"
            variant="secondary"
            disabled={cooldown > 0 || isAuthenticating}
            onPress={() => void resendConfirmation().catch(() => undefined)}
          />
        </Card>
      )}

      <Button
        title={
          mode === 'signUp' && cooldown > 0 ? `Crear cuenta (esperá ${cooldown} s)` : mode === 'signIn' ? 'Iniciar sesión' : 'Crear cuenta'
        }
        size="lg"
        fullWidth
        loading={isAuthenticating}
        disabled={!emailValid || !passwordValid || (mode === 'signUp' && cooldown > 0)}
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
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: fontSize.xl, fontWeight: '900' },
  overline: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { fontSize: fontSize.xl, fontWeight: '700' },
  subtitle: { fontSize: fontSize.md, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
});
