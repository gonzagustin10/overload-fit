import type { SupabaseClient } from '@supabase/supabase-js';

import { ALREADY_REGISTERED_MESSAGE, createSupabaseAuthService, parseAuthLinkParams } from '../authService';

jest.mock('../supabase', () => ({ getSupabase: () => null }));

function fakeClient(auth: Record<string, jest.Mock>) {
  return { auth } as unknown as SupabaseClient;
}

const user = (identities: unknown[]) => ({ id: 'u1', email: 'yo@example.com', identities });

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
    const service = createSupabaseAuthService(fakeClient({ setSession }));

    await expect(service.createSessionFromUrl('overloadfit://account#access_token=a&refresh_token=b')).resolves.toEqual({
      id: 'u1',
      email: 'yo@example.com',
    });
    expect(setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'b' });
  });

  it('sin tokens no hace nada y con error lo traduce', async () => {
    const setSession = jest.fn();
    const service = createSupabaseAuthService(fakeClient({ setSession }));

    await expect(service.createSessionFromUrl('overloadfit://account')).resolves.toBeNull();
    await expect(service.createSessionFromUrl('overloadfit://account#error_code=otp_expired')).rejects.toThrow(
      /expiró/,
    );
    expect(setSession).not.toHaveBeenCalled();
  });
});
