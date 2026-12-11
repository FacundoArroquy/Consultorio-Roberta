begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values
  ('00000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'otra-org@example.test'),
  ('00000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'administracion@example.test'),
  ('00000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'nutricion@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético', id from auth.users
where email in ('otra-org@example.test', 'administracion@example.test', 'nutricion@example.test');
insert into public.organizations (id, name, created_by)
values ('00000000-0000-4000-8000-000000000010', 'Otra organización',
  '00000000-0000-4000-8000-000000000001');
insert into public.organization_members (organization_id, user_id, role, created_by)
values
  ('00000000-0000-4000-8000-000000000010', '00000000-0000-4000-8000-000000000001',
    'admin', '00000000-0000-4000-8000-000000000001'),
  ('212a2983-fe35-47ff-8cdc-bb7b69200328', '00000000-0000-4000-8000-000000000002',
    'administrativo', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
  ('212a2983-fe35-47ff-8cdc-bb7b69200328', '00000000-0000-4000-8000-000000000003',
    'nutricionista', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b');

set local role anon;

select throws_ok(format('select * from public.%I', table_name), '42501',
  'permission denied for table ' || table_name, 'anon sin lectura en ' || table_name)
from unnest(array['legacy_patients', 'legacy_consultations', 'legacy_evolution_rows', 'legacy_events',
  'organizations', 'profiles', 'organization_members', 'patient_assignments', 'audit_logs']) as table_name;

select throws_ok(format('insert into public.%I default values', table_name), '42501',
  'permission denied for table ' || table_name, 'anon sin escritura en ' || table_name)
from unnest(array['legacy_patients', 'legacy_consultations', 'legacy_evolution_rows', 'legacy_events',
  'organizations', 'profiles', 'organization_members', 'patient_assignments', 'audit_logs']) as table_name;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';

select results_eq('select name from public.organizations', $$ values ('Otra organización'::text) $$,
  'El admin de otra organización solo lee su propia organización');
select is((select count(*) from public.profiles), 1::bigint, 'Sin perfiles cruzados');
select is((select count(*) from public.organization_members), 1::bigint, 'Sin membresías cruzadas');
select is((select count(*) from public.patient_assignments), 0::bigint, 'Sin asignaciones cruzadas');
select is((select count(*) from public.audit_logs), 1::bigint, 'Solo auditoría de su organización');
with updated as (
  update public.organizations set name = 'Fuera de alcance'
  where id = '212a2983-fe35-47ff-8cdc-bb7b69200328' returning id
) select is((select count(*) from updated), 0::bigint, 'Sin cambios en otra organización');
select throws_ok(
  $$ insert into public.organization_members (organization_id, user_id, role)
     values ('212a2983-fe35-47ff-8cdc-bb7b69200328', '00000000-0000-4000-8000-000000000001', 'admin') $$,
  '42501', 'new row violates row-level security policy for table "organization_members"',
  'Admin no puede agregar una membresía en otra organización'
);
select throws_ok(format('delete from public.%I', table_name), '42501',
  'permission denied for table ' || table_name, 'authenticated sin borrado físico en ' || table_name)
from unnest(array['organizations', 'profiles', 'organization_members', 'patient_assignments', 'audit_logs']) as table_name;

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select ok(private.is_org_member('212a2983-fe35-47ff-8cdc-bb7b69200328'), 'El administrativo es miembro');
select is((select count(*) from public.patient_assignments), 0::bigint, 'El administrativo no ve asignaciones');
select is((select count(*) from public.audit_logs), 0::bigint, 'El administrativo no ve auditoría');
select throws_ok(format('select * from public.%I', table_name), '42501',
  'permission denied for table ' || table_name, 'El administrativo no lee ' || table_name)
from unnest(array['legacy_patients', 'legacy_consultations', 'legacy_evolution_rows', 'legacy_events']) as table_name;
with updated as (
  update public.organization_members set role = 'admin'
  where user_id = (select auth.uid()) returning id
) select is((select count(*) from updated), 0::bigint, 'El administrativo no puede elevar su rol');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
select ok(not private.can_access_patient('00000000-0000-4000-8000-000000000020'),
  'Sin acceso clínico antes de que exista el nuevo modelo de pacientes');

set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select ok(private.has_org_role('212a2983-fe35-47ff-8cdc-bb7b69200328', array['admin']), 'Rol admin vigente');
select throws_ok(
  $$ insert into public.patient_assignments (organization_id, patient_id, user_id)
     values ('212a2983-fe35-47ff-8cdc-bb7b69200328', '00000000-0000-4000-8000-000000000020',
       '00000000-0000-4000-8000-000000000003') $$,
  '23503', 'Todavía no hay pacientes habilitados para asignar',
  'Las asignaciones se bloquean hasta que exista el nuevo modelo de pacientes'
);

reset role;
-- Relación transaccional con las columnas que consumen los helpers de T2.1.
create table public.patients (id uuid primary key, organization_id uuid not null);
alter table public.patients enable row level security;
revoke all on public.patients from public, anon, authenticated;
insert into public.patients values
  ('00000000-0000-4000-8000-000000000020', '212a2983-fe35-47ff-8cdc-bb7b69200328'),
  ('00000000-0000-4000-8000-000000000021', '212a2983-fe35-47ff-8cdc-bb7b69200328'),
  ('00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000010');

set local role authenticated;
select ok(private.can_access_patient('00000000-0000-4000-8000-000000000020'), 'Admin accede a su paciente');
select ok(not private.can_access_patient('00000000-0000-4000-8000-000000000022'),
  'Admin no accede a pacientes de otra organización');
select throws_ok(
  $$ insert into public.patient_assignments (organization_id, patient_id, user_id)
     values ('212a2983-fe35-47ff-8cdc-bb7b69200328', '00000000-0000-4000-8000-000000000020',
       '00000000-0000-4000-8000-000000000002') $$,
  '23514', 'El profesional debe ser miembro activo de la organización',
  'El administrativo no puede recibir asignaciones'
);
insert into public.patient_assignments (organization_id, patient_id, user_id)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328', '00000000-0000-4000-8000-000000000020',
  '00000000-0000-4000-8000-000000000003');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select is((select count(*) from public.patient_assignments), 0::bigint, 'Una asignación existente queda aislada');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
select is((select count(*) from public.patient_assignments), 1::bigint, 'Nutricionista lee su asignación');
select ok(private.can_access_patient('00000000-0000-4000-8000-000000000020'),
  'Nutricionista accede a su paciente asignado');
select ok(not private.can_access_patient('00000000-0000-4000-8000-000000000021'),
  'Nutricionista no accede al paciente sin asignar');

set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
update public.organization_members set archived_at = now()
where user_id = '00000000-0000-4000-8000-000000000003';

select is((
  select actor_id from public.audit_logs
  where organization_id = '212a2983-fe35-47ff-8cdc-bb7b69200328' and action = 'archive'
), 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'::uuid, 'Auditoría registra el actor del archivado');
select throws_ok('update public.audit_logs set reason = null', '42501',
  'permission denied for table audit_logs', 'El admin solo lee auditoría');

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
select ok(not private.is_org_member('212a2983-fe35-47ff-8cdc-bb7b69200328'),
  'La membresía archivada deja de autorizar');
select ok(not private.can_access_patient('00000000-0000-4000-8000-000000000020'),
  'La membresía archivada revoca el acceso aunque quede una asignación');

set local role service_role;
select is((select count(*) from public.legacy_patients), 3::bigint, 'La exportación conserva las filas legacy');

reset role;
select throws_ok('update public.audit_logs set reason = null', '55000',
  'La auditoría es inmutable', 'La auditoría no se puede editar por SQL');
select throws_ok('delete from public.audit_logs', '55000',
  'La auditoría es inmutable', 'La auditoría no se puede borrar por SQL');
select throws_ok('truncate public.audit_logs', '55000',
  'La auditoría es inmutable', 'La auditoría no se puede truncar por SQL');

select * from finish();
rollback;
