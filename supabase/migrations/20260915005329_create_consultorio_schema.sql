create extension if not exists pgcrypto;

create table if not exists public.patients (
  id text primary key,
  name text not null,
  ficha_base jsonb not null default '{}'::jsonb,
  ficha jsonb not null default '{}'::jsonb,
  plan jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.consultations (
  id text primary key,
  patient_id text not null references public.patients(id) on delete cascade,
  consultation_date date,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.evolution_rows (
  id text primary key,
  patient_id text not null references public.patients(id) on delete cascade,
  row_order integer not null default 0,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id text primary key,
  patient_id text references public.patients(id) on delete set null,
  title text not null,
  link text,
  start_at timestamptz,
  end_at timestamptz,
  duration_minutes integer,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists consultations_patient_date_idx
  on public.consultations (patient_id, consultation_date desc);

create index if not exists evolution_rows_patient_order_idx
  on public.evolution_rows (patient_id, row_order);

create index if not exists events_start_at_idx
  on public.events (start_at);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_patients_updated_at on public.patients;
create trigger set_patients_updated_at
before update on public.patients
for each row execute function public.set_updated_at();

drop trigger if exists set_consultations_updated_at on public.consultations;
create trigger set_consultations_updated_at
before update on public.consultations
for each row execute function public.set_updated_at();

drop trigger if exists set_evolution_rows_updated_at on public.evolution_rows;
create trigger set_evolution_rows_updated_at
before update on public.evolution_rows
for each row execute function public.set_updated_at();

drop trigger if exists set_events_updated_at on public.events;
create trigger set_events_updated_at
before update on public.events
for each row execute function public.set_updated_at();

alter table public.patients enable row level security;
alter table public.consultations enable row level security;
alter table public.evolution_rows enable row level security;
alter table public.events enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.patients to anon, authenticated;
grant select, insert, update, delete on public.consultations to anon, authenticated;
grant select, insert, update, delete on public.evolution_rows to anon, authenticated;
grant select, insert, update, delete on public.events to anon, authenticated;

drop policy if exists "public patients access" on public.patients;
create policy "public patients access"
on public.patients
for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "public consultations access" on public.consultations;
create policy "public consultations access"
on public.consultations
for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "public evolution rows access" on public.evolution_rows;
create policy "public evolution rows access"
on public.evolution_rows
for all
to anon, authenticated
using (true)
with check (true);

drop policy if exists "public events access" on public.events;
create policy "public events access"
on public.events
for all
to anon, authenticated
using (true)
with check (true);
