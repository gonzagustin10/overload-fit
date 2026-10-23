import type { SQLiteDatabase } from 'expo-sqlite';

import {
  EXPERIENCE_LEVELS,
  INJURIES,
  SEXES,
  TRAINING_LOCATIONS,
  WEIGHT_UNITS,
  type UserProfile,
  type UserProfileInput,
  type UUID,
} from '../../types/types';
import { nowISO } from '../../utils/dates';
import { mapUserProfile, toBit, type UserProfileRow } from '../mappers';

export const DEFAULT_REST_SECONDS = 90;
export const MAX_REST_SECONDS = 600;

/** Perfil por defecto de un usuario que todavía no tiene fila (no se guarda hasta el primer cambio). */
export function defaultProfile(userId: UUID): UserProfile {
  const now = nowISO();
  return {
    id: userId,
    userId,
    sex: null,
    experience: null,
    weightUnit: 'kg',
    defaultRestSeconds: DEFAULT_REST_SECONDS,
    rpeEnabled: false,
    trainingLocation: null,
    injuries: [],
    onboardingCompletedAt: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
}

function assertValidInput(input: UserProfileInput): void {
  const invalid = (field: string, value: unknown) => new Error(`Valor inválido para ${field}: ${String(value)}`);
  if (input.sex != null && !SEXES.includes(input.sex)) throw invalid('sexo', input.sex);
  if (input.experience != null && !EXPERIENCE_LEVELS.includes(input.experience)) {
    throw invalid('experiencia', input.experience);
  }
  if (input.weightUnit !== undefined && !WEIGHT_UNITS.includes(input.weightUnit)) {
    throw invalid('unidad', input.weightUnit);
  }
  if (
    input.defaultRestSeconds !== undefined &&
    (!Number.isInteger(input.defaultRestSeconds) ||
      input.defaultRestSeconds < 0 ||
      input.defaultRestSeconds > MAX_REST_SECONDS)
  ) {
    throw invalid('descanso', input.defaultRestSeconds);
  }
  if (input.trainingLocation != null && !TRAINING_LOCATIONS.includes(input.trainingLocation)) {
    throw invalid('lugar de entrenamiento', input.trainingLocation);
  }
  if (input.injuries?.some((injury) => !INJURIES.includes(injury))) throw invalid('lesiones', input.injuries);
}

export class ProfileRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  /** El perfil del usuario, o null si todavía no tiene fila. */
  async get(userId: UUID): Promise<UserProfile | null> {
    const row = await this.db.getFirstAsync<UserProfileRow>(
      'SELECT * FROM user_profiles WHERE id = $id AND deleted_at IS NULL',
      { $id: userId },
    );
    return row ? mapUserProfile(row) : null;
  }

  /** Aplica los cambios sobre el perfil actual (o el default) y lo deja pendiente de sincronizar. */
  async update(userId: UUID, input: UserProfileInput): Promise<UserProfile> {
    assertValidInput(input);
    const current = (await this.get(userId)) ?? defaultProfile(userId);
    const now = nowISO();
    const next: UserProfile = {
      ...current,
      ...input,
      injuries: input.injuries ? [...new Set(input.injuries)] : current.injuries,
      updatedAt: now,
    };

    await this.db.runAsync(
      `INSERT INTO user_profiles
         (id, user_id, sex, experience, weight_unit, default_rest_seconds, rpe_enabled, training_location,
          injuries, onboarding_completed_at, created_at, updated_at, deleted_at, sync_status)
       VALUES
         ($id, $id, $sex, $experience, $weightUnit, $rest, $rpe, $location,
          $injuries, $onboarding, $createdAt, $now, NULL, 'pending')
       ON CONFLICT (id) DO UPDATE SET
         sex = excluded.sex,
         experience = excluded.experience,
         weight_unit = excluded.weight_unit,
         default_rest_seconds = excluded.default_rest_seconds,
         rpe_enabled = excluded.rpe_enabled,
         training_location = excluded.training_location,
         injuries = excluded.injuries,
         onboarding_completed_at = excluded.onboarding_completed_at,
         updated_at = excluded.updated_at,
         deleted_at = NULL,
         sync_status = 'pending'`,
      {
        $id: userId,
        $sex: next.sex,
        $experience: next.experience,
        $weightUnit: next.weightUnit,
        $rest: next.defaultRestSeconds,
        $rpe: toBit(next.rpeEnabled),
        $location: next.trainingLocation,
        $injuries: JSON.stringify(next.injuries),
        $onboarding: next.onboardingCompletedAt,
        $createdAt: current.createdAt,
        $now: now,
      },
    );
    return next;
  }
}
