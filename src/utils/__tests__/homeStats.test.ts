import { formatTimeLeftToday, msUntilMidnight } from '../dayCountdown';
import { formatGreetingDate, getInitials } from '../greeting';
import { computeRecentPrs, type PrWorkout } from '../recentPrs';
import { computeWeeklyStats, formatTrend, mondayOf, trendPercent, type StatsWorkout } from '../weeklyStats';

const set = (weightKg: number, reps: number) => ({ weightKg, reps, isCompleted: true, isWarmup: false });

function workout(day: string, sets: ReturnType<typeof set>[], minutes = 60): StatsWorkout {
  const start = new Date(`${day}T10:00:00`);
  return {
    startedAt: start.toISOString(),
    finishedAt: new Date(start.getTime() + minutes * 60_000).toISOString(),
    exercises: [{ sets }],
  };
}

describe('weeklyStats', () => {
  it('mondayOf devuelve el lunes de la semana', () => {
    expect(mondayOf('2026-11-07')).toBe('2026-11-02'); // sábado
    expect(mondayOf('2026-11-02')).toBe('2026-11-02');
    expect(mondayOf('2026-11-08')).toBe('2026-11-02'); // domingo
  });

  it('agrupa en 6 semanas, de la más vieja a la actual', () => {
    const stats = computeWeeklyStats(
      [workout('2026-11-03', [set(100, 10)]), workout('2026-10-27', [set(50, 10)], 30)],
      '2026-11-07',
    );
    expect(stats).toHaveLength(6);
    expect(stats[5]).toMatchObject({ weekStart: '2026-11-02', sessions: 1, volumeKg: 1000, minutes: 60 });
    expect(stats[4]).toMatchObject({ weekStart: '2026-10-26', sessions: 1, volumeKg: 500, minutes: 30 });
    expect(stats[0]).toMatchObject({ sessions: 0, volumeKg: 0 });
  });

  it('ignora sesiones sin terminar, calentamiento y series incompletas', () => {
    const w = workout('2026-11-03', [
      set(100, 10),
      { ...set(20, 10), isWarmup: true },
      { ...set(80, 10), isCompleted: false },
    ]);
    const open = { ...workout('2026-11-04', [set(100, 10)]), finishedAt: null };
    const stats = computeWeeklyStats([w, open], '2026-11-07');
    expect(stats[5]).toMatchObject({ sessions: 1, volumeKg: 1000 });
  });

  it('ignora sesiones fuera de la ventana', () => {
    const stats = computeWeeklyStats([workout('2026-01-05', [set(100, 10)])], '2026-11-07');
    expect(stats.every((s) => s.sessions === 0)).toBe(true);
  });

  it('tendencia: oculta sin semana previa y formatea con coma', () => {
    expect(trendPercent(100, 0)).toBeNull();
    expect(trendPercent(106.2, 100)).toBeCloseTo(6.2);
    expect(formatTrend(6.24)).toBe('+6,2 %');
    expect(formatTrend(-3)).toBe('-3 %');
    expect(formatTrend(0)).toBe('0 %');
    expect(formatTrend(0.01)).toBe('0 %');
  });
});

describe('dayCountdown', () => {
  it('calcula lo que falta hasta la medianoche local', () => {
    const now = new Date(2026, 10, 7, 18, 0, 0);
    expect(msUntilMidnight(now)).toBe(6 * 3_600_000);
    expect(formatTimeLeftToday(now)).toBe('6 h');
  });
  it('redondea hacia abajo las horas y pasa a minutos en la última hora', () => {
    expect(formatTimeLeftToday(new Date(2026, 10, 7, 18, 30, 0))).toBe('5 h');
    expect(formatTimeLeftToday(new Date(2026, 10, 7, 23, 15, 0))).toBe('45 min');
    expect(formatTimeLeftToday(new Date(2026, 10, 7, 23, 59, 59))).toBe('1 min');
  });
});

describe('greeting', () => {
  it('formatea la fecha en español', () => {
    expect(formatGreetingDate(new Date(2026, 10, 7))).toBe('Sábado, 7 de noviembre');
    expect(formatGreetingDate(new Date(2026, 5, 7))).toBe('Domingo, 7 de junio');
  });
  it('iniciales', () => {
    expect(getInitials('Martín García')).toBe('MG');
    expect(getInitials('  gonza ')).toBe('G');
    expect(getInitials('Ana María López')).toBe('AL');
    expect(getInitials('   ')).toBe('');
  });
});

describe('computeRecentPrs', () => {
  const ex = { id: 'e1', name: 'Press banca' };
  const w = (day: string, sets: ReturnType<typeof set>[], exercise = ex): PrWorkout => ({
    startedAt: new Date(`${day}T10:00:00`).toISOString(),
    finishedAt: new Date(`${day}T11:00:00`).toISOString(),
    exercises: [{ exercise, sets }],
  });

  it('la primera vez no es PR; superar el 1RM previo sí, con su mejora', () => {
    const prs = computeRecentPrs([w('2026-11-05', [set(100, 5)]), w('2026-11-01', [set(90, 5)])]);
    expect(prs).toHaveLength(1);
    expect(prs[0]).toMatchObject({ exerciseName: 'Press banca', weightKg: 100, reps: 5, deltaKg: 11.7, deltaReps: null });
  });

  it('no repite PR si no supera la marca', () => {
    expect(computeRecentPrs([w('2026-11-05', [set(80, 5)]), w('2026-11-01', [set(90, 5)])])).toEqual([]);
  });

  it('ejercicios sin peso comparan repeticiones', () => {
    const dip = { id: 'e2', name: 'Dominadas' };
    const prs = computeRecentPrs([w('2026-11-05', [set(0, 12)], dip), w('2026-11-01', [set(0, 10)], dip)]);
    expect(prs[0]).toMatchObject({ deltaKg: null, deltaReps: 2, reps: 12 });
  });

  it('ordena por fecha desc y respeta el límite', () => {
    const list: PrWorkout[] = [];
    for (let i = 1; i <= 5; i++) list.push(w(`2026-11-0${i}`, [set(50 + i * 5, 5)]));
    const prs = computeRecentPrs(list, 3);
    expect(prs).toHaveLength(3);
    expect(Date.parse(prs[0]!.startedAt)).toBeGreaterThan(Date.parse(prs[1]!.startedAt));
  });

  it('sin sesiones: vacío', () => {
    expect(computeRecentPrs([])).toEqual([]);
  });
});
