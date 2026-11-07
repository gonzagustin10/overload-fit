import { formatLongDate } from '../longDate';

it('formatea la fecha larga en español', () => {
  expect(formatLongDate(new Date(2026, 5, 7))).toBe('Domingo 7 de junio');
  expect(formatLongDate(new Date(2026, 9, 11))).toBe('Domingo 11 de octubre');
});
