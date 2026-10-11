import { RoutineRepository } from '../../db/repositories/RoutineRepository';
import { WorkoutRepository } from '../../db/repositories/WorkoutRepository';
import { getLocalSyncDao, LocalSyncDao } from '../../db/sync/LocalSyncDao';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import { getAuthService, type AuthService, type RemoteUser, type SignUpResult } from '../../services/authService';
import { getRemoteStore, getSyncService } from '../../services/syncService';
import { FakeRemoteStore } from '../../services/testing/FakeRemoteStore';
import { useAuthStore } from '../useAuthStore';

jest.mock('../../db/sync/LocalSyncDao', () => ({
  ...jest.requireActual('../../db/sync/LocalSyncDao'),
  getLocalSyncDao: jest.fn(),
}));
jest.mock('../../services/authService', () => ({
  ...jest.requireActual('../../services/authService'),
  getAuthService: jest.fn(),
}));
jest.mock('../../services/syncService', () => ({
  ...jest.requireActual('../../services/syncService'),
  getRemoteStore: jest.fn(),
  getSyncService: jest.fn(),
}));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const REMOTE_ID = '44444444-4444-4444-8444-444444444444';
const PRESS = '00000000-0000-4000-8000-000000000002';

let db: ReturnType<typeof createTestDatabase>;
let remote: FakeRemoteStore;
let auth: jest.Mocked<AuthService>;
const syncNow = jest.fn();

const store = () => useAuthStore.getState();

beforeEach(() => {
  db = createTestDatabase();
  remote = new FakeRemoteStore();
  auth = {
    signIn: jest.fn<Promise<RemoteUser>, [string, string]>(async (email) => ({ id: REMOTE_ID, email })),
    signUp: jest.fn<Promise<SignUpResult>, [string, string]>(async (email) => ({
      status: 'signed_in',
      user: { id: REMOTE_ID, email },
    })),
    signOut: jest.fn(async () => undefined),
    getCurrentUser: jest.fn(async () => null),
    getSessionState: jest.fn<Promise<'valid' | 'missing' | 'unknown'>, []>(async () => 'valid'),
    resendConfirmation: jest.fn<Promise<void>, [string]>(async () => undefined),
    createSessionFromUrl: jest.fn<Promise<RemoteUser | null>, [string]>(async () => null),
  };
  syncNow.mockReset().mockResolvedValue({ pushed: {}, pulled: {} });

  jest.mocked(getLocalSyncDao).mockResolvedValue(new LocalSyncDao(db));
  jest.mocked(getAuthService).mockReturnValue(auth);
  jest.mocked(getRemoteStore).mockReturnValue(remote);
  jest.mocked(getSyncService).mockReturnValue({
    syncNow,
    pushLocalChanges: jest.fn(),
    pullRemoteChanges: jest.fn(),
  });

  useAuthStore.setState(useAuthStore.getInitialState());
});

async function createLocalDataFor(userId: string) {
  const routines = new RoutineRepository(db);
  await routines.save(
    {
      name: 'Mi rutina',
      template: 'full_body_3',
      isActive: true,
      days: [{ name: 'Full Body A', exercises: [{ exerciseId: PRESS, targetSets: 3, repRangeMin: 6, repRangeMax: 8, restSeconds: 90 }] }],
    },
    userId,
  );
  await new WorkoutRepository(db).saveWorkout(
    { splitDayId: null, splitDayName: 'Full Body A', startedAt: '2026-10-11T10:00:00.000Z', finishedAt: '2026-10-11T11:00:00.000Z' },
    [{ exerciseId: PRESS, setNumber: 1, weightKg: 40, reps: 8, isCompleted: true }],
    userId,
  );
}

describe('perfil local', () => {
  it('ensureLocalUser crea un perfil local una sola vez', () => {
    const first = store().ensureLocalUser();
    expect(first).toMatchObject({ isLocal: true, email: null });
    expect(store().ensureLocalUser().id).toBe(first.id);
    expect(store().currentUserId).toBe(first.id);
  });
});

describe('signIn', () => {
  it('migra los datos del perfil local a la cuenta real', async () => {
    const local = store().ensureLocalUser();
    await createLocalDataFor(local.id);

    await store().signIn('gonza@example.com', 'secreta123');

    expect(store().user).toEqual({ id: REMOTE_ID, email: 'gonza@example.com', displayName: null, isLocal: false });
    const routines = new RoutineRepository(db);
    expect(await routines.getAll(local.id)).toEqual([]);
    const migrated = await routines.getAll(REMOTE_ID);
    expect(migrated).toHaveLength(1);
    expect(migrated[0]?.isActive).toBe(true); // la cuenta no tenía rutina activa en la nube
    expect(await new WorkoutRepository(db).getWorkoutLogs(REMOTE_ID)).toHaveLength(1);
  });

  it('si la cuenta ya tiene una rutina activa en la nube, las migradas quedan inactivas', async () => {
    const local = store().ensureLocalUser();
    await createLocalDataFor(local.id);
    remote.seed('split_configs', { id: 'remota', user_id: REMOTE_ID, is_active: true, deleted_at: null });

    await store().signIn('gonza@example.com', 'secreta123');

    expect((await new RoutineRepository(db).getAll(REMOTE_ID))[0]?.isActive).toBe(false);
  });

  it('con credenciales inválidas informa el error y conserva el perfil local', async () => {
    const local = store().ensureLocalUser();
    auth.signIn.mockRejectedValueOnce(new Error('Email o contraseña incorrectos.'));

    await expect(store().signIn('x@example.com', 'mala')).rejects.toThrow('incorrectos');
    expect(store().authError).toBe('Email o contraseña incorrectos.');
    expect(store().isAuthenticating).toBe(false);
    expect(store().user?.id).toBe(local.id);
  });
});

describe('signUp', () => {
  it('si el proyecto exige confirmar el email, queda pendiente sin migrar', async () => {
    const local = store().ensureLocalUser();
    auth.signUp.mockResolvedValueOnce({ status: 'confirmation_required', email: 'nuevo@example.com' });

    expect(await store().signUp('nuevo@example.com', 'secreta123')).toBe('confirmation_required');
    expect(store().pendingConfirmationEmail).toBe('nuevo@example.com');
    expect(store().confirmationSentAt).not.toBeNull();
    expect(store().user?.id).toBe(local.id);
  });

  it('reenvía el email de confirmación al email pendiente', async () => {
    store().ensureLocalUser();
    auth.signUp.mockResolvedValueOnce({ status: 'confirmation_required', email: 'nuevo@example.com' });
    await store().signUp('nuevo@example.com', 'secreta123');
    useAuthStore.setState({ confirmationSentAt: 0 });

    await store().resendConfirmation();
    expect(auth.resendConfirmation).toHaveBeenCalledWith('nuevo@example.com');
    expect(store().confirmationSentAt).toBeGreaterThan(0);
  });

  it('con sesión inmediata inicia sesión y migra', async () => {
    const local = store().ensureLocalUser();
    await createLocalDataFor(local.id);

    expect(await store().signUp('nuevo@example.com', 'secreta123')).toBe('signed_in');
    expect(store().user?.isLocal).toBe(false);
    expect(await new RoutineRepository(db).getAll(REMOTE_ID)).toHaveLength(1);
  });
});

describe('signOut', () => {
  it('sincroniza, cierra la sesión y deja un perfil local nuevo', async () => {
    store().ensureLocalUser();
    await store().signIn('gonza@example.com', 'secreta123');

    await store().signOut();

    expect(syncNow).toHaveBeenCalledWith(REMOTE_ID);
    expect(auth.signOut).toHaveBeenCalled();
    expect(store().user?.isLocal).toBe(true);
    expect(store().user?.id).not.toBe(REMOTE_ID);
  });

  it('cierra la sesión aunque el último sync falle', async () => {
    store().ensureLocalUser();
    await store().signIn('gonza@example.com', 'secreta123');
    syncNow.mockRejectedValueOnce(new Error('sin red'));

    await store().signOut();
    expect(store().user?.isLocal).toBe(true);
  });
});

describe('restoreRemoteSession', () => {
  it('adopta la sesión guardada de Supabase al abrir la app', async () => {
    store().ensureLocalUser();
    auth.getCurrentUser.mockResolvedValueOnce({ id: REMOTE_ID, email: 'gonza@example.com' });

    await store().restoreRemoteSession();
    expect(store().user).toMatchObject({ id: REMOTE_ID, isLocal: false });
  });

  it('sin sesión remota no cambia nada', async () => {
    const local = store().ensureLocalUser();
    await store().restoreRemoteSession();
    expect(store().user?.id).toBe(local.id);
  });
});

describe('signInWithEmailLink', () => {
  it('con un link válido inicia sesión y migra los datos locales', async () => {
    const local = store().ensureLocalUser();
    await createLocalDataFor(local.id);
    auth.createSessionFromUrl.mockResolvedValueOnce({ id: REMOTE_ID, email: 'nuevo@example.com' });

    expect(await store().signInWithEmailLink('overloadfit://account#access_token=a&refresh_token=b')).toBe(true);
    expect(store().user).toMatchObject({ id: REMOTE_ID, isLocal: false });
    expect(store().loginNotice).toBe('Email confirmado. Sesión iniciada.');
    expect(await new RoutineRepository(db).getAll(REMOTE_ID)).toHaveLength(1);
  });

  it('un link vencido deja el error visible y conserva el perfil local', async () => {
    const local = store().ensureLocalUser();
    auth.createSessionFromUrl.mockRejectedValueOnce(new Error('El link expiró o ya se usó.'));

    await expect(store().signInWithEmailLink('overloadfit://account#error_code=otp_expired')).rejects.toThrow();
    expect(store().authError).toBe('El link expiró o ya se usó.');
    expect(store().user?.id).toBe(local.id);
  });
});

describe('sesión vencida', () => {
  const signedIn = async () => {
    store().ensureLocalUser();
    await store().signIn('yo@example.com', 'secreta123');
  };

  it('al abrir la app sin sesión en Supabase, pasa a perfil local con el mismo id y pide volver a entrar', async () => {
    await signedIn();
    auth.getSessionState.mockResolvedValueOnce('missing');

    await store().restoreRemoteSession();
    expect(store().user).toMatchObject({ id: REMOTE_ID, isLocal: true });
    expect(store().expiredSessionEmail).toBe('yo@example.com');
  });

  it('sin conexión (no se sabe) no la da por vencida', async () => {
    await signedIn();
    auth.getSessionState.mockResolvedValueOnce('unknown');

    await store().restoreRemoteSession();
    expect(store().user?.isLocal).toBe(false);
  });

  it('al volver a entrar con la misma cuenta, sigue con sus datos', async () => {
    await signedIn();
    expect(store().handleSessionExpired()).toBe(true);
    expect(store().handleSessionExpired()).toBe(false);

    await store().signIn('yo@example.com', 'secreta123');
    expect(store().user).toMatchObject({ id: REMOTE_ID, isLocal: false });
    expect(store().expiredSessionEmail).toBeNull();
  });
});
