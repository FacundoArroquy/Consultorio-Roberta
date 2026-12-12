begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- Usa la consulta real y la cuenta sintética del seed.
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.consultations (id, organization_id, patient_id, status, reason, finalized_at,
  consultation_at, consultation_type)
values ('00000000-0000-4000-8000-000000000040', '212a2983-fe35-47ff-8cdc-bb7b69200328',
  'e4fa956e-df74-4fbf-b1ec-4dad42d5b001', 'finalizada', 'Texto sintético', now(), now(), 'primera');

select is((select status from public.consultations), 'borrador', 'El alta fuerza el estado inicial');
select ok((select finalized_at is null from public.consultations), 'El alta limpia las columnas de cierre');

insert into public.body_measurements (organization_id, patient_id, consultation_id, observations)
select organization_id, patient_id, id, 'Medición sintética' from public.consultations;

select throws_ok($$ update public.consultations set status = 'finalizada' $$,
  '23514', 'Transición de estado no permitida', 'El cierre requiere la RPC correspondiente');

set local app.via_rpc = 'finalizar_consulta';
select lives_ok($$ update public.consultations set status = 'finalizada', finalized_at = now(), finalized_by = auth.uid() $$,
  'El cierre autorizado puede actualizar el estado y sus metadatos');
select throws_ok($$ update public.consultations set status = 'borrador' $$,
  '23514', 'Transición de estado no permitida', 'El cierre no puede revertirse');

reset app.via_rpc;
select throws_ok($$ update public.consultations set reason = 'Cambio sintético' $$,
  '23514', 'El registro cerrado es de solo lectura', 'Se bloquean los cambios de contenido después del cierre');
select throws_ok($$ update public.body_measurements set consultation_id = null $$,
  '23514', 'El registro padre no permite cambios', 'Se protege la medición aunque se la intente desvincular');

set local app.via_rpc = 'corregir_registro';
set local app.change_reason = 'Motivo sintético de corrección';

select lives_ok($$ update public.body_measurements set observations = 'Corrección sintética' $$,
  'La corrección autorizada puede actualizar la medición');

select * from finish();
rollback;
