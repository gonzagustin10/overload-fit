-- Tipo de serie y superseries. Espeja MIGRATION_004 de src/db/schema.ts.
-- is_warmup se mantiene (= set_type 'warmup') para compatibilidad con versiones anteriores
-- de la app, que solo conocen is_warmup.

alter table public.set_logs
  add column set_type text not null default 'normal'
  check (set_type in ('normal', 'warmup', 'drop', 'failure'));

-- Las series de calentamiento ya registradas pasan a set_type 'warmup'. El trigger de
-- updated_at les pone fecha nueva: los dispositivos las vuelven a bajar (con el mismo contenido).
update public.set_logs set set_type = 'warmup' where is_warmup and set_type <> 'warmup';

alter table public.routine_exercises
  add column superset_group smallint
  check (superset_group is null or superset_group >= 1);
