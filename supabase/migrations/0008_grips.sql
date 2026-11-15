-- Agarre (prono/supino/neutro/mixto) y ancho (cerrado/medio/ancho). Espeja MIGRATION_005 de
-- src/db/schema.ts. En routine_exercises es el agarre planificado; en set_logs, el realizado.
-- NULL = sin especificar (todo lo registrado antes y lo que los dispositivos con una versión
-- anterior de la app suben sin estos campos).

alter table public.routine_exercises
  add column grip text
  check (grip is null or grip in ('pronated', 'supinated', 'neutral', 'mixed')),
  add column grip_width text
  check (grip_width is null or grip_width in ('narrow', 'medium', 'wide'));

alter table public.set_logs
  add column grip text
  check (grip is null or grip in ('pronated', 'supinated', 'neutral', 'mixed')),
  add column grip_width text
  check (grip_width is null or grip_width in ('narrow', 'medium', 'wide'));
