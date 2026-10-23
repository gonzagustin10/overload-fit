-- Perfil del usuario (una fila por usuario, id = user_id) y registros de peso corporal.
-- Espeja MIGRATION_002 de src/db/schema.ts.

create table public.user_profiles (
  id                       uuid primary key references auth.users (id) on delete cascade,
  user_id                  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sex                      text check (sex is null or sex in ('male', 'female')),
  experience               text check (experience is null or experience in ('never', 'beginner', 'intermediate', 'advanced')),
  weight_unit              text not null default 'kg' check (weight_unit in ('kg', 'lb')),
  default_rest_seconds     integer not null default 90 check (default_rest_seconds between 0 and 600),
  rpe_enabled              boolean not null default false,
  training_location        text check (
                             training_location is null
                             or training_location in ('commercial_gym', 'small_gym', 'home_dumbbells', 'bodyweight')
                           ),
  injuries                 text[] not null default '{}'
                           check (injuries <@ array['back', 'knee', 'hip', 'shoulder', 'elbow', 'wrist']::text[]),
  onboarding_completed_at  timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  deleted_at               timestamptz,
  check (id = user_id)
);
create index idx_user_profiles_updated on public.user_profiles (updated_at);

-- Sin unique por fecha a propósito: dos dispositivos offline pueden registrar el mismo día;
-- el cliente se queda con el último modificado (ver BodyWeightRepository).
create table public.body_weight_logs (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  logged_on   date not null,
  weight_kg   numeric(5, 2) not null check (weight_kg > 0 and weight_kg < 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index idx_body_weight_logs_user on public.body_weight_logs (user_id, logged_on);
create index idx_body_weight_logs_updated on public.body_weight_logs (updated_at);

create trigger trg_user_profiles_updated before insert or update on public.user_profiles
  for each row execute function public.set_updated_at();
create trigger trg_body_weight_logs_updated before insert or update on public.body_weight_logs
  for each row execute function public.set_updated_at();

alter table public.user_profiles enable row level security;
alter table public.body_weight_logs enable row level security;

create policy user_profiles_all on public.user_profiles for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy body_weight_logs_all on public.body_weight_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
