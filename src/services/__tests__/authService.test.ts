import type { SupabaseClient } from '@supabase/supabase-js';

import {
  ALREADY_REGISTERED_MESSAGE,
  createSupabaseAuthService,
  decodeJwtClaims,
  parseAuthLinkParams,
} from '../authService';

jest.mock('../supabase', () => ({ getSupabase: () => null }));

function fakeClient(auth: Record<string, jest.Mock>) {
  return { auth } as unknown as SupabaseClient;
}

const user = (identities: unknown[]) => ({ id: 'u1', email: 'yo@example.com', identities });

/** JWT sin firma válida: alcanza para leer `sub` y `exp`. */
function jwt(claims: { sub: string; exp: number }): string {
  const encode = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${encode({ alg: 'HS256' })}.${encode(claims)}.firma`;
}
const inSeconds = (seconds: number) => Math.floor(Date.now() / 1000) + seconds;
const noSession = () => jest.fn(async () => ({ data: { session: null }, error: null }));
const sessionOf = (id: string) => jest.fn(async () => ({ data: { session: { user: { id } } }, error: null }));

describe('signUp', () => {
  it('manda el link de confirmación de vuelta a la app', async () => {
    const signUp = jest.fn(async () => ({ data: { user: user([{}]), session: null }, error: null }));
    const service = createSupabaseAuthService(fakeClient({ signUp }), { emailRedirectTo: 'overloadfit://account' });

    await expect(service.signUp(' yo@example.com ', 'secreta123')).resolves.toEqual({
      status: 'confirmation_required',
      email: 'yo@example.com',
    });
    expect(signUp).toHaveBeenCalledWith({
      email: 'yo@example.com',
      password: 'secreta123',
      options: { emailRedirectTo: 'overloadfit://account' },
    });
  });

  it('si el email ya está registrado (usuario sin identidades) avisa en vez de esperar un mail', async () => {
    const signUp = jest.fn(async () => ({ data: { user: user([]), session: null }, error: null }));
    const service = createSupabaseAuthService(fakeClient({ signUp }));

    await expect(service.signUp('yo@example.com', 'secreta123')).rejects.toThrow(ALREADY_REGISTERED_MESSAGE);
  });
});

describe('resendConfirmation', () => {
  it('reenvía el email de registro con el link a la app', async () => {
    const resend = jest.fn(async () => ({ data: {}, error: null }));
    const service = createSupabaseAuthService(fakeClient({ resend }), { emailRedirectTo: 'overloadfit://account' });

    await service.resendConfirmation(' yo@example.com ');
    expect(resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'yo@example.com',
      options: { emailRedirectTo: 'overloadfit://account' },
    });
  });

  it('traduce el límite de emails', async () => {
    const resend = jest.fn(async () => ({ data: {}, error: { message: 'email rate limit exceeded' } }));
    const service = createSupabaseAuthService(fakeClient({ resend }));

    await expect(service.resendConfirmation('yo@example.com')).rejects.toThrow(/demasiados emails/);
  });
});

describe('parseAuthLinkParams', () => {
  it('lee los tokens del fragmento', () => {
    expect(parseAuthLinkParams('overloadfit://account#access_token=a&refresh_token=b&type=signup')).toEqual({
      accessToken: 'a',
      refreshToken: 'b',
      error: null,
    });
  });

  it('lee el código de error de un link vencido', () => {
    const url = 'overloadfit://account#error=access_denied&error_code=otp_expired&error_description=Email+link';
    expect(parseAuthLinkParams(url).error).toBe('otp_expired');
  });
});

describe('createSessionFromUrl', () => {
  it('con tokens crea la sesión', async () => {
    const setSession = jest.fn(async () => ({ data: { user: user([{}]) }, error: null }));
    const service = createSupabaseAuthService(fakeClient({ setSession, getSession: noSession() }));

    await expect(service.createSessionFromUrl('overloadfit://account#access_token=a&refresh_token=b')).resolves.toEqual({
      id: 'u1',
      email: 'yo@example.com',
    });
    expect(setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'b' });
  });

  it('sin tokens no hace nada y con error lo traduce', async () => {
    const setSession = jest.fn();
    const service = createSupabaseAuthService(fakeClient({ setSession, getSession: noSession() }));

    await expect(service.createSessionFromUrl('overloadfit://account')).resolves.toBeNull();
    await expect(service.createSessionFromUrl('overloadfit://account#error_code=otp_expired')).rejects.toThrow(
      /expiró/,
    );
    expect(setSession).not.toHaveBeenCalled();
  });
});

describe('createSessionFromUrl con un link ya usado (Android lo vuelve a entregar al reabrir la app)', () => {
  const linkFor = (claims: { sub: string; exp: number }) =>
    `overloadfit://account#access_token=${jwt(claims)}&refresh_token=usado`;

  it('si el token venció y hay sesión, no la toca (setSession la borraría)', async () => {
    const setSession = jest.fn();
    const service = createSupabaseAuthService(fakeClient({ setSession, getSession: sessionOf('otro') }));

    await expect(service.createSessionFromUrl(linkFor({ sub: 'u1', exp: inSeconds(-60) }))).resolves.toBeNull();
    expect(setSession).not.toHaveBeenCalled();
  });

  it('si el link es de la sesión actual, no hace nada', async () => {
    const setSession = jest.fn();
    const service = createSupabaseAuthService(fakeClient({ setSession, getSession: sessionOf('u1') }));

    await expect(service.createSessionFromUrl(linkFor({ sub: 'u1', exp: inSeconds(3600) }))).resolves.toBeNull();
    expect(setSession).not.toHaveBeenCalled();
  });

  it('si el token venció y no hay sesión, avisa que el link expiró', async () => {
    const setSession = jest.fn();
    const service = createSupabaseAuthService(fakeClient({ setSession, getSession: noSession() }));

    await expect(service.createSessionFromUrl(linkFor({ sub: 'u1', exp: inSeconds(-60) }))).rejects.toThrow(/expiró/);
    expect(setSession).not.toHaveBeenCalled();
  });

  it('decodeJwtClaims lee sub y exp, y tolera basura', () => {
    expect(decodeJwtClaims(jwt({ sub: 'u1', exp: 123 }))).toEqual({ sub: 'u1', exp: 123 });
    expect(decodeJwtClaims('no-es-un-jwt')).toEqual({ sub: null, exp: null });
  });
});

describe('getSessionState', () => {
  it('distingue sesión, sin sesión y no se sabe (sin conexión)', async () => {
    const make = (getSession: jest.Mock) => createSupabaseAuthService(fakeClient({ getSession })).getSessionState();

    await expect(make(sessionOf('u1'))).resolves.toBe('valid');
    await expect(make(noSession())).resolves.toBe('missing');
    await expect(
      make(jest.fn(async () => ({ data: { session: null }, error: { message: 'Network request failed' } }))),
    ).resolves.toBe('unknown');
  });
});
