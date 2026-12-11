begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Tablas transaccionales para verificar los triggers reutilizables antes de las fases clínicas.
create table public.consultations (
  id uuid primary key,
  organization_id uuid not null,
  patient_id uuid not null,
  status text not null,
  note text,
  finalized_at timestamptz,
  finalized_by uuid,
  archived_at timestamptz
);
alter table public.consultations enable row level security;
create trigger enforce_state_transition
before insert or update on public.consultations
for each row execute function private.enforce_state_transition();

create temporary table body_measurements (
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid,
  note text
);
create trigger guard_finalized_children
before insert or update on body_measurements
for each row execute function private.guard_finalized_children();

insert into public.consultations (id, organization_id, patient_id, status, note, finalized_at)
values ('00000000-0000-4000-8000-000000000040', '00000000-0000-4000-8000-000000000041',
  '00000000-0000-4000-8000-000000000042', 'finalizada', 'Texto sintético', now());

select is((select status from public.consultations), 'borrador', 'El alta fuerza el estado inicial');
select ok((select finalized_at is null from public.consultations), 'El alta limpia las columnas de cierre');

insert into body_measurements (organization_id, patient_id, consultation_id, note)
select organization_id, patient_id, id, 'Medición sintética' from public.consultations;

select throws_ok($$ update public.consultations set status = 'finalizada' $$,
  '23514', 'Transición de estado no permitida', 'El cierre requiere la RPC correspondiente');

set local app.via_rpc = 'finalizar_consulta';
select lives_ok($$ update public.consultations set status = 'finalizada', finalized_at = now() $$,
  'El cierre autorizado puede actualizar el estado y sus metadatos');
select throws_ok($$ update public.consultations set status = 'borrador' $$,
  '23514', 'Transición de estado no permitida', 'El cierre no puede revertirse');

reset app.via_rpc;
select throws_ok($$ update public.consultations set note = 'Cambio sintético' $$,
  '23514', 'El registro cerrado es de solo lectura', 'Se bloquean los cambios de contenido después del cierre');
select throws_ok($$ update body_measurements set consultation_id = null $$,
  '23514', 'El registro padre no permite cambios', 'Se protege la medición aunque se la intente desvincular');

set local app.via_rpc = 'corregir_registro';
select lives_ok($$ update body_measurements set note = 'Corrección sintética' $$,
  'La corrección autorizada puede actualizar la medición');

select * from finish();
rollback;
