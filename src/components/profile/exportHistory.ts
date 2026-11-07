import { Share } from 'react-native';

import { getRepositories } from '../../db/repositories';
import { requireUserId } from '../../store/useAuthStore';
import type { WeightUnit, WorkoutDetail } from '../../types/types';
import { buildHistoryCsv } from '../../utils/historyExport';

const PAGE = 200;

/** Trae todas las sesiones (por páginas) y las comparte como texto CSV con la hoja nativa. */
export async function exportHistoryCsv(unit: WeightUnit): Promise<'shared' | 'empty'> {
  const { workouts: repo } = await getRepositories();
  const userId = requireUserId();
  const all: WorkoutDetail[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const page = await repo.getWorkoutLogs(userId, PAGE, offset);
    all.push(...page);
    if (page.length < PAGE) break;
  }
  if (all.length === 0) return 'empty';
  await Share.share({ title: 'Historial de Overload', message: buildHistoryCsv(all, unit) });
  return 'shared';
}
