// Genera supabase/seed.sql a partir del catálogo de la app (src/db/seedExercises.ts),
// para que los IDs del catálogo sean idénticos en el teléfono y en Supabase.
//
// Uso: npm run seed:generate
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const { SEED_EXERCISES } = (await import(
  pathToFileURL(resolve(root, 'src/db/seedExercises.ts')).href
)) as typeof import('../src/db/seedExercises');

const quote = (value: string) => `'${value.replace(/'/g, "''")}'`;

const rows = SEED_EXERCISES.map(
  (e) =>
    `  (${quote(e.id)}, ${quote(e.name)}, ${quote(e.muscleGroup)}, ` +
    `${quote(`{${e.secondaryMuscleGroups.join(',')}}`)}, ${quote(e.equipment)})`,
);

const sql = `-- Catálogo base de ejercicios (user_id null, is_custom false).
-- GENERADO desde src/db/seedExercises.ts: los IDs deben coincidir con el seed local.
insert into public.exercises (id, name, muscle_group, secondary_muscle_groups, equipment)
values
${rows.join(',\n')}
on conflict (id) do update set
  name = excluded.name,
  muscle_group = excluded.muscle_group,
  secondary_muscle_groups = excluded.secondary_muscle_groups,
  equipment = excluded.equipment;
`;

writeFileSync(resolve(root, 'supabase/seed.sql'), sql);
console.log(`supabase/seed.sql generado con ${rows.length} ejercicios.`);
