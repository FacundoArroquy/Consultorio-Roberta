-- Campos de las vistas del prototipo. Usan las mismas políticas RLS y auditoría de clinical_histories.
alter table public.clinical_histories
  add column ficha jsonb not null default '{}'::jsonb check (jsonb_typeof(ficha) = 'object'),
  add column evolucion jsonb not null default '[]'::jsonb check (jsonb_typeof(evolucion) = 'array'),
  add column intercambios jsonb not null default '{}'::jsonb check (jsonb_typeof(intercambios) = 'object'),
  add column laboratorio jsonb not null default '[]'::jsonb check (jsonb_typeof(laboratorio) = 'array');
