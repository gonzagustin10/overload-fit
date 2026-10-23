import type { ISODateString, SetType, WeightUnit } from '../../types/types';

export const IMPORT_SOURCES = ['hevy', 'strong'] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

export interface ImportedSet {
  setType: SetType;
  weightKg: number;
  reps: number;
  /** 1 a 10, o null si no vino o no es válido. */
  rpe: number | null;
}

export interface ImportedExercise {
  /** Tal como figura en el archivo de origen. */
  name: string;
  sets: ImportedSet[];
}

export interface ImportedWorkout {
  title: string;
  startedAt: ISODateString;
  finishedAt: ISODateString;
  notes: string | null;
  exercises: ImportedExercise[];
}

/** Lo que no se pudo importar del archivo, para avisarlo en la vista previa. */
export interface ParseWarnings {
  /** Series de cardio (solo distancia): la app registra peso y repeticiones. */
  distanceOnlySets: number;
  /** Series con datos imposibles (peso o repeticiones fuera de rango). */
  invalidSets: number;
  /** Filas con una fecha que no se pudo leer. */
  unreadableRows: number;
}

export interface ParsedExport {
  source: ImportSource;
  workouts: ImportedWorkout[];
  warnings: ParseWarnings;
  /** El archivo no indica la unidad del peso: hay que preguntarla (se usó `weightUnit`). */
  weightUnitAsked: boolean;
}

export interface ParseOptions {
  /** Unidad del peso cuando el archivo no la indica (Strong a veces solo dice "Weight"). */
  weightUnit: WeightUnit;
}

export type ImportErrorCode = 'empty' | 'unknown_format' | 'no_workouts';

export class ImportFormatError extends Error {
  constructor(
    public readonly code: ImportErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ImportFormatError';
  }
}

export const emptyWarnings = (): ParseWarnings => ({ distanceOnlySets: 0, invalidSets: 0, unreadableRows: 0 });

/** Límites de la base (Supabase: numeric(6,2) y smallint): fuera de eso la serie se descarta. */
export const MAX_IMPORT_WEIGHT_KG = 1000;
export const MAX_IMPORT_REPS = 1000;

const LB_PER_KG = 2.2046226218;
export const lbToKg = (lb: number): number => Math.round((lb / LB_PER_KG) * 100) / 100;

/** Número con coma o punto decimal. null si está vacío o no es un número. */
export function parseNumber(value: string | undefined): number | null {
  if (value === undefined) return null;
  const text = value.trim().replace(',', '.');
  if (text === '') return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

export const validRpe = (value: number | null): number | null =>
  value !== null && value >= 1 && value <= 10 ? Math.round(value * 2) / 2 : null;
