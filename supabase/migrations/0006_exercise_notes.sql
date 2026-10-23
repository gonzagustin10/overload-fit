-- Nota del usuario por ejercicio. Espeja MIGRATION_003 de src/db/schema.ts.
-- Sin unique (user_id, exercise_id) a propósito: dos dispositivos offline pueden crear la suya;
-- el cliente se queda con la última modificada (ver ExerciseNoteRepository).

create table public.exercise_notes (
  id           uuid primary key,
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id),
  note         text not null check (char_length(note) between 1 and 500),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);
create index idx_exercise_notes_user on public.exercise_notes (user_id, exercise_id);
create index idx_exercise_notes_exercise on public.exercise_notes (exercise_id);
create index idx_exercise_notes_updated on public.exercise_notes (updated_at);

create trigger trg_exercise_notes_updated before insert or update on public.exercise_notes
  for each row execute function public.set_updated_at();

alter table public.exercise_notes enable row level security;

create policy exercise_notes_all on public.exercise_notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
