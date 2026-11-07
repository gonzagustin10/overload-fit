import { capitalizeDate, formatMinutes } from '../historyFormat';

describe('formatMinutes', () => {
  it('muestra solo minutos por debajo de la hora', () => {
    expect(formatMinutes(58)).toBe('58 min');
    expect(formatMinutes(0)).toBe('0 min');
  });
  it('separa horas y minutos con dos dígitos', () => {
    expect(formatMinutes(72)).toBe('1 h 12 min');
    expect(formatMinutes(64)).toBe('1 h 04 min');
    expect(formatMinutes(60)).toBe('1 h 00 min');
  });
  it('no devuelve negativos', () => {
    expect(formatMinutes(-5)).toBe('0 min');
  });
});

describe('capitalizeDate', () => {
  it('saca la coma y capitaliza solo la primera letra', () => {
    expect(capitalizeDate('vie, 5 jun')).toBe('Vie 5 jun');
    expect(capitalizeDate('sáb 30 may')).toBe('Sáb 30 may');
  });
});
