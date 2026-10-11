-- Correcciones sugeridas por el linter de Supabase.

-- Seguridad (0011_function_search_path_mutable): fijar search_path para que la función
-- no dependa del path del rol que la ejecuta. clock_timestamp() vive en pg_catalog,
-- que siempre se resuelve aunque el search_path esté vacío.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;

-- Performance (0001_unindexed_foreign_keys): índices para FKs que se usan en joins y
-- en los chequeos de integridad al borrar.
create index if not exists idx_routine_exercises_exercise on public.routine_exercises (exercise_id);
create index if not exists idx_set_logs_routine_exercise on public.set_logs (routine_exercise_id);
