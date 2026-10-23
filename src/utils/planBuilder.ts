import { availableEquipment } from '../data/trainingConstraints';
import type { PlanDay, PlanTemplate } from '../data/planTemplates';
import type { Exercise, Injury, TrainingLocation, UUID } from '../types/types';
import { getExerciseAlternatives } from './exerciseAlternatives';
import { normalizeSupersetGroups } from './supersets';

export interface PlanAdaptation {
  dayName: string;
  /** Ejercicio del plan que no se puede hacer con el equipamiento disponible. */
  from: string;
  /** Con qué se reemplazó; null si no había alternativa y se quitó del día. */
  to: string | null;
}

export interface BuiltPlanExercise {
  exerciseId: UUID;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  supersetGroup: number | null;
}

export interface BuiltPlanDay {
  name: string;
  exercises: BuiltPlanExercise[];
}

export interface BuiltPlan {
  days: BuiltPlanDay[];
  adaptations: PlanAdaptation[];
}

/**
 * Convierte un plan en días con ejercicios concretos, adaptado a lo que el usuario puede hacer:
 * si un ejercicio necesita un equipamiento que no tiene, se reemplaza por la mejor alternativa
 * (la misma lógica que el reemplazo durante la sesión) o se quita si no hay ninguna.
 * Las series, el rango de repeticiones y el descanso se conservan.
 *
 * @param catalog ejercicios disponibles (el catálogo base y los propios del usuario).
 */
export function buildPlan(
  plan: PlanTemplate,
  catalog: readonly Exercise[],
  constraints: { trainingLocation: TrainingLocation | null; injuries: readonly Injury[] },
): BuiltPlan {
  const equipment = availableEquipment(constraints.trainingLocation);
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const adaptations: PlanAdaptation[] = [];

  const days = plan.days.map((day: PlanDay): BuiltPlanDay => {
    // Los ejercicios del día no se repiten: el reemplazo no puede ser uno que el plan ya incluye.
    const inDay = new Set(day.exercises.map((e) => e.exerciseId));
    const exercises: BuiltPlanExercise[] = [];

    for (const planned of day.exercises) {
      const original = byId.get(planned.exerciseId);
      if (!original) continue; // un ejercicio que ya no está en el catálogo se omite
      let chosen: Exercise | null = equipment.has(original.equipment) ? original : null;

      if (!chosen) {
        const [alternative] = getExerciseAlternatives(original, catalog, inDay, 1, {
          equipment,
          injuries: constraints.injuries,
        });
        chosen = alternative ?? null;
        adaptations.push({ dayName: day.name, from: original.name, to: chosen?.name ?? null });
        if (chosen) inDay.add(chosen.id);
      }
      if (!chosen) continue;

      exercises.push({
        exerciseId: chosen.id,
        targetSets: planned.sets,
        repRangeMin: planned.repRangeMin,
        repRangeMax: planned.repRangeMax,
        restSeconds: planned.restSeconds,
        supersetGroup: planned.supersetGroup ?? null,
      });
    }

    // Si un ejercicio de una superserie se reemplazó o se quitó, el grupo se repara.
    return { name: day.name, exercises: normalizeSupersetGroups(exercises) };
  });

  return { days, adaptations };
}
