-- updated_at lo fija SIEMPRE el servidor, también en INSERT.
--
-- El pull incremental de cada dispositivo pide "updated_at > último cursor". Si un INSERT
-- conservara el updated_at que manda el cliente (reloj del teléfono, o una fila creada
-- offline hace días), quedaría "en el pasado" y los demás dispositivos nunca la bajarían.

drop trigger if exists trg_exercises_updated on public.exercises;
drop trigger if exists trg_split_configs_updated on public.split_configs;
drop trigger if exists trg_split_days_updated on public.split_days;
drop trigger if exists trg_routine_exercises_updated on public.routine_exercises;
drop trigger if exists trg_workout_logs_updated on public.workout_logs;
drop trigger if exists trg_set_logs_updated on public.set_logs;

create trigger trg_exercises_updated before insert or update on public.exercises
  for each row execute function public.set_updated_at();
create trigger trg_split_configs_updated before insert or update on public.split_configs
  for each row execute function public.set_updated_at();
create trigger trg_split_days_updated before insert or update on public.split_days
  for each row execute function public.set_updated_at();
create trigger trg_routine_exercises_updated before insert or update on public.routine_exercises
  for each row execute function public.set_updated_at();
create trigger trg_workout_logs_updated before insert or update on public.workout_logs
  for each row execute function public.set_updated_at();
create trigger trg_set_logs_updated before insert or update on public.set_logs
  for each row execute function public.set_updated_at();

-- now() es la hora de inicio de la transacción: dos filas del mismo upsert comparten
-- updated_at. clock_timestamp() da un orden estable dentro del lote.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end;
$$;
