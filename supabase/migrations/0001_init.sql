-- Overload Fit: esquema remoto (Supabase / Postgres).
-- Espeja src/db/schema.ts. Los IDs los genera el cliente (UUID v4) para soportar offline-first.

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.muscle_group as enum (
  'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms',
  'quads', 'hamstrings', 'glutes', 'calves', 'core', 'full_body'
);

create type public.equipment as enum (
  'barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'
);

create type public.split_template as enum (
  'upper_lower_4', 'push_pull_legs_3', 'push_pull_legs_6', 'full_body_3', 'custom'
);

-- ---------------------------------------------------------------------------
-- updated_at automático (server-side). El sync incremental se basa en esta columna.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------------
create table public.exercises (
  id                       uuid primary key,
  user_id                  uuid references auth.users (id) on delete cascade, -- null = catálogo base
  name                     text not null check (char_length(name) between 1 and 120),
  muscle_group             public.muscle_group not null,
  secondary_muscle_groups  public.muscle_group[] not null default '{}',
  equipment                public.equipment not null,
  is_custom                boolean not null default false,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  deleted_at               timestamptz,
  check (is_custom = (user_id is not null))
);
create index idx_exercises_user on public.exercises (user_id);
create index idx_exercises_muscle_group on public.exercises (muscle_group);

create table public.split_configs (
  id             uuid primary key,
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (char_length(name) between 1 and 80),
  template       public.split_template not null,
  days_per_week  smallint not null check (days_per_week between 1 and 7),
  is_active      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);
create index idx_split_configs_user on public.split_configs (user_id);
-- Un solo split activo (no borrado) por usuario.
create unique index uq_split_configs_one_active
  on public.split_configs (user_id) where is_active and deleted_at is null;

create table public.split_days (
  id          uuid primary key,
  split_id    uuid not null references public.split_configs (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  day_order   smallint not null check (day_order >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index idx_split_days_split on public.split_days (split_id, day_order);

create table public.routine_exercises (
  id                   uuid primary key,
  split_day_id         uuid not null references public.split_days (id) on delete cascade,
  exercise_id          uuid not null references public.exercises (id),
  position             smallint not null check (position >= 0),
  target_sets          smallint not null check (target_sets between 1 and 20),
  rep_range_min        smallint not null check (rep_range_min >= 1),
  rep_range_max        smallint not null,
  rest_seconds         integer not null default 90 check (rest_seconds >= 0),
  weight_increment_kg  numeric(5, 2) check (weight_increment_kg is null or weight_increment_kg > 0),
  notes                text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  deleted_at           timestamptz,
  check (rep_range_max >= rep_range_min)
);
create index idx_routine_exercises_day on public.routine_exercises (split_day_id, position);

create table public.workout_logs (
  id              uuid primary key,
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  split_day_id    uuid references public.split_days (id) on delete set null,
  split_day_name  text not null,
  started_at      timestamptz not null,
  finished_at     timestamptz,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  deleted_at      timestamptz,
  check (finished_at is null or finished_at >= started_at)
);
create index idx_workout_logs_user on public.workout_logs (user_id, started_at desc);
create index idx_workout_logs_day on public.workout_logs (split_day_id, started_at desc);

create table public.set_logs (
  id                   uuid primary key,
  workout_log_id       uuid not null references public.workout_logs (id) on delete cascade,
  exercise_id          uuid not null references public.exercises (id),
  routine_exercise_id  uuid references public.routine_exercises (id) on delete set null,
  set_number           smallint not null check (set_number >= 1),
  weight_kg            numeric(6, 2) not null default 0 check (weight_kg >= 0),
  reps                 smallint not null default 0 check (reps >= 0),
  is_completed         boolean not null default false,
  is_warmup            boolean not null default false,
  rpe                  numeric(3, 1) check (rpe is null or rpe between 1 and 10),
  completed_at         timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  deleted_at           timestamptz
);
create index idx_set_logs_workout on public.set_logs (workout_log_id, exercise_id, set_number);
create index idx_set_logs_exercise on public.set_logs (exercise_id);

-- Índices para el pull incremental (where updated_at > :last_pulled_at).
create index idx_exercises_updated on public.exercises (updated_at);
create index idx_split_configs_updated on public.split_configs (updated_at);
create index idx_split_days_updated on public.split_days (updated_at);
create index idx_routine_exercises_updated on public.routine_exercises (updated_at);
create index idx_workout_logs_updated on public.workout_logs (updated_at);
create index idx_set_logs_updated on public.set_logs (updated_at);

-- Triggers updated_at
create trigger trg_exercises_updated before update on public.exercises
  for each row execute function public.set_updated_at();
create trigger trg_split_configs_updated before update on public.split_configs
  for each row execute function public.set_updated_at();
create trigger trg_split_days_updated before update on public.split_days
  for each row execute function public.set_updated_at();
create trigger trg_routine_exercises_updated before update on public.routine_exercises
  for each row execute function public.set_updated_at();
create trigger trg_workout_logs_updated before update on public.workout_logs
  for each row execute function public.set_updated_at();
create trigger trg_set_logs_updated before update on public.set_logs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.exercises enable row level security;
alter table public.split_configs enable row level security;
alter table public.split_days enable row level security;
alter table public.routine_exercises enable row level security;
alter table public.workout_logs enable row level security;
alter table public.set_logs enable row level security;

-- Ejercicios: el catálogo base es de solo lectura; los custom son del dueño.
create policy exercises_select on public.exercises for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy exercises_insert on public.exercises for insert to authenticated
  with check (user_id = (select auth.uid()) and is_custom);
create policy exercises_update on public.exercises for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Tablas con user_id directo.
create policy split_configs_all on public.split_configs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy workout_logs_all on public.workout_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Tablas hijas: la propiedad se hereda del padre.
create policy split_days_all on public.split_days for all to authenticated
  using (exists (
    select 1 from public.split_configs s
    where s.id = split_id and s.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.split_configs s
    where s.id = split_id and s.user_id = (select auth.uid())
  ));

create policy routine_exercises_all on public.routine_exercises for all to authenticated
  using (exists (
    select 1 from public.split_days d
    join public.split_configs s on s.id = d.split_id
    where d.id = split_day_id and s.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.split_days d
    join public.split_configs s on s.id = d.split_id
    where d.id = split_day_id and s.user_id = (select auth.uid())
  ));

create policy set_logs_all on public.set_logs for all to authenticated
  using (exists (
    select 1 from public.workout_logs w
    where w.id = workout_log_id and w.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.workout_logs w
    where w.id = workout_log_id and w.user_id = (select auth.uid())
  ));

-- El cliente nunca hace DELETE físico: usa soft delete (deleted_at) para que el borrado
-- se propague a los otros dispositivos en el próximo pull.
