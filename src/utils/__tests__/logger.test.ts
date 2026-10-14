import { formatLogArgs } from '../logger';

describe('formatLogArgs', () => {
  it('une textos, errores y objetos', () => {
    expect(formatLogArgs(['Falló:', new Error('sin red'), { table: 'set_logs' }])).toBe(
      'Falló: sin red {"table":"set_logs"}',
    );
  });

  it('enmascara los emails', () => {
    expect(formatLogArgs(['Sesión iniciada: gonza.sosa@example.com'])).toBe('Sesión iniciada: g***@example.com');
  });
});
