import { parseCsv, parseCsvTable, detectDelimiter } from '../csv';
import { parseDurationSeconds, parseImportedDate } from '../import/dates';

describe('parseCsv', () => {
  it('lee comas, comillas, comillas escapadas y saltos de línea dentro de comillas', () => {
    const rows = parseCsv('a,b,c\r\n1,"hola, mundo","dijo ""hola"""\n"línea 1\nlínea 2",x,\n');
    expect(rows).toEqual([
      ['a', 'b', 'c'],
      ['1', 'hola, mundo', 'dijo "hola"'],
      ['línea 1\nlínea 2', 'x', ''],
    ]);
  });

  it('detecta punto y coma y tabulación, e ignora el BOM y las líneas vacías', () => {
    expect(detectDelimiter('"a";"b";"c"\n"1";"2";"3"')).toBe(';');
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
    expect(detectDelimiter('a,b;c')).toBe(',');
    expect(parseCsv('﻿"x";"y"\n\n"1";"2"\n')).toEqual([
      ['x', 'y'],
      ['1', '2'],
    ]);
  });

  it('un punto y coma dentro de comillas no cuenta como separador', () => {
    expect(detectDelimiter('"a;b;c","d"\n')).toBe(',');
  });
});

describe('parseCsvTable', () => {
  it('indexa por encabezado en minúsculas y completa las filas cortas', () => {
    const table = parseCsvTable('Title , Reps\nPress,8\nSentadilla\n');
    expect(table.headers).toEqual(['title', 'reps']);
    expect(table.records).toEqual([
      { title: 'Press', reps: '8' },
      { title: 'Sentadilla', reps: '' },
    ]);
  });
});

describe('parseImportedDate', () => {
  it('lee el formato de Strong como hora local', () => {
    const date = parseImportedDate('2025-04-29 12:00:00');
    expect(date).toEqual(new Date(2025, 3, 29, 12, 0, 0));
  });

  it('lee el formato de Hevy, con meses en inglés o en español', () => {
    expect(parseImportedDate('20 Mar 2023, 10:56')).toEqual(new Date(2023, 2, 20, 10, 56));
    expect(parseImportedDate('5 ene 2024, 7:05')).toEqual(new Date(2024, 0, 5, 7, 5));
    expect(parseImportedDate('1 Dec 2022, 23:59')).toEqual(new Date(2022, 11, 1, 23, 59));
  });

  it('respeta la zona horaria cuando viene en el archivo', () => {
    expect(parseImportedDate('2025-04-29T12:00:00Z')?.toISOString()).toBe('2025-04-29T12:00:00.000Z');
    expect(parseImportedDate('2025-04-29T12:00:00+02:00')?.toISOString()).toBe('2025-04-29T10:00:00.000Z');
  });

  it('devuelve null si no entiende la fecha', () => {
    expect(parseImportedDate('')).toBeNull();
    expect(parseImportedDate('ayer')).toBeNull();
    expect(parseImportedDate('20 Xyz 2023, 10:56')).toBeNull();
    expect(parseImportedDate('2025-13-45 99:99:99')).toBeNull();
  });
});

describe('parseDurationSeconds', () => {
  it('lee las formas habituales', () => {
    expect(parseDurationSeconds('1h 5m')).toBe(3900);
    expect(parseDurationSeconds('45m')).toBe(2700);
    expect(parseDurationSeconds('1h')).toBe(3600);
    expect(parseDurationSeconds('1:05:00')).toBe(3900);
    expect(parseDurationSeconds('45:30')).toBe(45 * 3600 + 30 * 60);
    expect(parseDurationSeconds('90 s')).toBe(90);
    expect(parseDurationSeconds('')).toBeNull();
    expect(parseDurationSeconds('mucho')).toBeNull();
  });
});
