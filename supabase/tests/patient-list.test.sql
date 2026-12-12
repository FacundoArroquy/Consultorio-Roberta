begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
  ('22000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'otra-t22@example.test'),
  ('22000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'secretaria-t22@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T2.2', id from auth.users where email in ('otra-t22@example.test', 'secretaria-t22@example.test');
insert into public.organizations (id, name, created_by)
values ('22000000-0000-4000-8000-000000000003', 'Otra organización sintética',
  '22000000-0000-4000-8000-000000000001');
insert into public.organization_members (organization_id, user_id, role, created_by)
values ('22000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000001', 'admin',
  '22000000-0000-4000-8000-000000000001'),
  ('212a2983-fe35-47ff-8cdc-bb7b69200328', '22000000-0000-4000-8000-000000000002', 'administrativo',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b');
update public.patients set national_id = '98765432', phone = '000-000'
where id = 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001';

set local role anon;
select throws_ok('select * from public.v_patient_list', '42501', 'permission denied for view v_patient_list', 'Vista sin acceso anónimo');
select throws_ok($$select public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328')$$,
  '42501', 'permission denied for function listar_pacientes', 'RPC sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = '22000000-0000-4000-8000-000000000001';
select is((select count(*) from public.v_patient_list), 0::bigint, 'Vista respeta RLS entre organizaciones');
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328', p_search => '98765432')), 0::bigint,
  'Búsqueda no muestra un DNI ajeno');
select is((select count(*) from public.buscar_duplicados_paciente(
  '212a2983-fe35-47ff-8cdc-bb7b69200328', 'Paciente Uno', 'Sintético', date '1990-01-01', '98765432'
)), 0::bigint, 'Duplicados no revelan fichas ajenas');

set local request.jwt.claim.sub = '22000000-0000-4000-8000-000000000002';
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328')), 3::bigint, 'Secretaría puede listar datos administrativos');
select throws_ok($$select public.cambiar_archivo_paciente(
  '212a2983-fe35-47ff-8cdc-bb7b69200328', 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001', true)$$,
  '42501', 'El rol no puede archivar ni restaurar pacientes', 'Secretaría no puede archivar');

set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328', p_search => '98.765.432')), 1::bigint,
  'Encuentra el DNI con separadores');
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328', p_search => 'SINTÉTICO PACIENTE UNO')), 1::bigint,
  'Encuentra nombre y apellido en orden inverso');
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328', p_search => '%%')), 0::bigint,
  'La búsqueda interpreta el término literalmente');
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328',
  p_professional_id => 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b')), 3::bigint, 'Filtro de profesional');
select is((select count(*) from public.buscar_duplicados_paciente(
  '212a2983-fe35-47ff-8cdc-bb7b69200328', ' PACIENTE  UNO ', 'sintético', date '1990-01-01'
)), 1::bigint, 'Nombre normalizado y fecha advierten duplicados');
select is((select count(*) from public.buscar_duplicados_paciente(
  '212a2983-fe35-47ff-8cdc-bb7b69200328', 'Otro nombre', 'Sintético', date '1990-01-02', '98765432'
)), 1::bigint, 'DNI advierte duplicados sin coincidir el nombre');
select is((select count(*) from public.buscar_duplicados_paciente(
  '212a2983-fe35-47ff-8cdc-bb7b69200328', 'Paciente Uno', 'Sintético', date '1990-01-01', '98765432',
  'e4fa956e-df74-4fbf-b1ec-4dad42d5b001'
)), 0::bigint, 'Editar no compara la ficha consigo misma');

select lives_ok($$select public.cambiar_archivo_paciente(
  '212a2983-fe35-47ff-8cdc-bb7b69200328', 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001', true)$$, 'Archiva un paciente');
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328')), 2::bigint,
  'El paciente desaparece del listado activo');
select is((select count(*) from public.listar_pacientes('212a2983-fe35-47ff-8cdc-bb7b69200328', 'archivado')), 1::bigint,
  'El paciente aparece entre archivados');
select lives_ok($$select public.cambiar_archivo_paciente(
  '212a2983-fe35-47ff-8cdc-bb7b69200328', 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001', false)$$, 'Restaura un paciente');
select is((select phone from public.patients where id = 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001'), '000-000',
  'Restaurar conserva los datos administrativos');
select is((select count(*) from public.audit_logs where patient_id = 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001'
  and action in ('archive', 'restore')), 2::bigint, 'Archivado y restauración quedan auditados');

select * from finish();
rollback;
