import { FRIENDLY_MESSAGES, getFriendlyErrorMessage } from '../errorMapper';

// El logger es mudo en tests: se lo reemplaza para comprobar que el detalle técnico va a error().
const mockLogError = jest.fn();
jest.mock('../logger', () => ({ createLogger: () => ({ error: (...args: unknown[]) => mockLogError(...args) }) }));

beforeEach(() => mockLogError.mockClear());

describe('getFriendlyErrorMessage', () => {
  it.each([
    ['fetch de React Native', new TypeError('Network request failed')],
    ['timeout', new Error('Request timed out')],
    ['5xx', { message: 'Bad Gateway', status: 502 }],
  ])('conexión: %s', (_name, error) => {
    expect(getFriendlyErrorMessage(error)).toBe(FRIENDLY_MESSAGES.network);
  });

  it.each([
    ['SQLite', new Error('SQLITE_CONSTRAINT_UNIQUE: UNIQUE constraint failed: exercises.name')],
    ['Postgres', { message: 'duplicate key value violates unique constraint "x"', code: '23505' }],
  ])('conflicto de unicidad: %s', (_name, error) => {
    expect(getFriendlyErrorMessage(error)).toBe(FRIENDLY_MESSAGES.conflict);
  });

  it.each([
    ['JWT vencido', { message: 'JWT expired', code: 'PGRST301', status: 401 }],
    ['credenciales', new Error('Invalid login credentials')],
  ])('sesión: %s', (_name, error) => {
    expect(getFriendlyErrorMessage(error)).toBe(FRIENDLY_MESSAGES.auth);
  });

  it.each([
    new Error('SQLITE_CONSTRAINT_FOREIGNKEY'),
    new Error('FOREIGN KEY constraint failed'),
    new Error('Error code 5: database is locked'),
    new Error('no such table: workouts'),
  ])('base local: %s', (error) => {
    expect(getFriendlyErrorMessage(error)).toBe(FRIENDLY_MESSAGES.localDb);
  });

  it('errores de esquema de Supabase caen al genérico, sin exponer el nombre de la tabla', () => {
    const message = getFriendlyErrorMessage(new Error("Could not find table 'public.exercises' in the schema cache"));
    expect(message).toBe(FRIENDLY_MESSAGES.generic);
    expect(message).not.toMatch(/exercises/);
  });

  it.each([undefined, null, 42, {}, '', new Error('')])('valores inesperados (%p) → genérico', (error) => {
    expect(getFriendlyErrorMessage(error)).toBe(FRIENDLY_MESSAGES.generic);
  });

  it('los mensajes propios de la app (validaciones) se muestran tal cual', () => {
    expect(getFriendlyErrorMessage(new Error('El peso no puede ser negativo.'))).toBe('El peso no puede ser negativo.');
  });

  it('el detalle técnico solo va al log de error, nunca al texto de la UI', () => {
    const error = new Error('SQLITE_CONSTRAINT_FOREIGNKEY');
    const message = getFriendlyErrorMessage(error);

    expect(message).not.toMatch(/SQLITE/);
    expect(mockLogError).toHaveBeenCalledWith(expect.any(String), error);
  });
});
