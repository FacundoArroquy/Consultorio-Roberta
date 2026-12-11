begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
  ('10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t21@example.test'),
  ('10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'nutri-t21@example.test'),
  ('10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'otra-org-t21@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Profesional sintético T2.1', id from auth.users where email like '%-t21@example.test';

insert into public.organizations (id, name, created_by)
values ('10000000-0000-4000-8000-000000000010', 'Organización sintética ajena',
  '10000000-0000-4000-8000-000000000003');
insert into public.organization_members (organization_id, user_id, role, created_by)
values
  ('212a2983-fe35-47ff-8cdc-bb7b69200328', '10000000-0000-4000-8000-000000000001',
    'administrativo', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
  ('212a2983-fe35-47ff-8cdc-bb7b69200328', '10000000-0000-4000-8000-000000000002',
    'nutricionista', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
  ('10000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000003',
    'admin', '10000000-0000-4000-8000-000000000003');

select is(private.edad_en_fecha(date '2008-12-12', date '2026-12-11'), 17, 'CALC-018 antes del cumpleaños');
select is(private.edad_en_fecha(date '2008-12-12', date '2026-12-12'), 18, 'CALC-018 el día del cumpleaños');
select is(private.edad_en_fecha(date '2000-02-29', date '2025-02-28'), 24, 'Bisiesto antes del 1 de marzo');
select is(private.edad_en_fecha(date '2000-02-29', date '2025-03-01'), 25, 'Bisiesto desde el 1 de marzo');
select is(private.edad_en_fecha(date '2030-01-01', date '2026-12-11'), null::integer, 'Fecha futura sin edad');
select is((select count(*) from public.patients), 3::bigint, 'Tres fichas sintéticas en el seed');

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000001';

select lives_ok($$
  insert into public.patients (id, organization_id, first_name, last_name, birth_date, responsible_professional_id)
  values ('10000000-0000-4000-8000-000000000020', '212a2983-fe35-47ff-8cdc-bb7b69200328',
    'Paciente T21', 'Sintético', date '1990-01-23', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b')
$$, 'La secretaria da el alta sin DNI ni teléfono');

select results_eq($$
  select national_id, phone, status from public.patients where id = '10000000-0000-4000-8000-000000000020'
$$, $$ values (null::text, null::text, 'activo'::text) $$, 'Datos opcionales y estado por defecto');

select throws_ok($$
  update public.patients set archived_at = now() where id = '10000000-0000-4000-8000-000000000020'
$$, '42501', 'El rol no puede archivar ni restaurar pacientes', 'Secretaría no archiva pacientes');
select throws_ok($$
  insert into public.patients (organization_id, first_name, last_name, birth_date, responsible_professional_id)
  values ('212a2983-fe35-47ff-8cdc-bb7b69200328', 'Paciente T21', 'Sintético',
    date '1990-01-23', '10000000-0000-4000-8000-000000000003')
$$, '23514', 'El profesional debe ser miembro activo de la organización', 'No admite responsable de otra organización');

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000003';
select is((select count(*) from public.patients), 0::bigint, 'Otra organización no ve fichas ajenas');
select throws_ok($$
  insert into public.patients (organization_id, first_name, last_name, birth_date, responsible_professional_id)
  values ('212a2983-fe35-47ff-8cdc-bb7b69200328', 'Paciente T21', 'Sintético',
    date '1990-01-23', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b')
$$, '42501', 'new row violates row-level security policy for table "patients"', 'Otra organización no da altas ajenas');

set local request.jwt.claim.sub = '10000000-0000-4000-8000-000000000002';
select is((select count(*) from public.patients), 0::bigint, 'Nutricionista no ve pacientes sin asignación');
select throws_ok($$
  insert into public.patients (organization_id, first_name, last_name, birth_date, responsible_professional_id)
  values ('212a2983-fe35-47ff-8cdc-bb7b69200328', 'Paciente T21', 'Sintético',
    date '1990-01-23', 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b')
$$, '42501', 'new row violates row-level security policy for table "patients"', 'Nutricionista solo da altas propias');

select lives_ok($$
  insert into public.patients (id, organization_id, first_name, last_name, birth_date, responsible_professional_id)
  values ('10000000-0000-4000-8000-000000000021', '212a2983-fe35-47ff-8cdc-bb7b69200328',
    'Paciente T21', 'Sintético', date '1990-01-23', '10000000-0000-4000-8000-000000000002')
$$, 'Nutricionista da el alta con el mismo nombre y sin DNI');
select is((select count(*) from public.patients), 1::bigint, 'Nutricionista puede leer el paciente recién asignado');

set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select results_eq($$
  select user_id, assigned_by from public.patient_assignments
  where patient_id = '10000000-0000-4000-8000-000000000020'
$$, $$ values ('b6d789f5-8684-4e9c-971f-fce3f4a11a1b'::uuid, '10000000-0000-4000-8000-000000000001'::uuid) $$,
  'El alta genera asignación al responsable con el actor correcto');
select is((
  select actor_id from public.audit_logs where patient_id = '10000000-0000-4000-8000-000000000020'
    and table_name = 'patients' and action = 'insert'
), '10000000-0000-4000-8000-000000000001'::uuid, 'El alta se audita con el actor correcto');
select is((select count(*) from public.patients where first_name = 'Paciente T21'), 2::bigint,
  'Nombre repetido permitido y alta con responsable inválido revertida');
select throws_ok('delete from public.patients', '42501', 'permission denied for table patients',
  'Sin borrado físico de pacientes');

select * from finish();
rollback;
