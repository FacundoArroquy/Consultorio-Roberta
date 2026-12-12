begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('23000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t24@example.test'),
       ('23000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t24@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T2.4', id from auth.users where id in (
 '23000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('23000000-0000-4000-8000-000000000003','Otra organización sintética','23000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','23000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('23000000-0000-4000-8000-000000000003','23000000-0000-4000-8000-000000000002','admin','23000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.dietary_assessments (organization_id,patient_id,meals_per_day,recall_24h,sport)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',3,'Registro sintético','Actividad sintética');
select is((select meals_per_day from public.dietary_assessments),3,'Permite guardar la frecuencia');
select is((select count(*) from public.audit_logs where table_name='dietary_assessments'),1::bigint,'Anamnesis auditada');
select throws_ok($$insert into public.dietary_assessments (organization_id,patient_id,meals_per_day)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',13)$$,
 '23514','new row for relation "dietary_assessments" violates check constraint "dietary_assessments_meals_per_day_check"','Bloquea frecuencia fuera de rango');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000001';
select is((select count(*) from public.dietary_assessments),0::bigint,'Secretaría no lee anamnesis');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.dietary_assessments),0::bigint,'Otra organización no lee anamnesis');
select throws_ok($$insert into public.dietary_assessments (organization_id,patient_id)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001')$$,
 '42501','new row violates row-level security policy for table "dietary_assessments"','Otra organización no escribe anamnesis');
set local role anon;
select throws_ok('select * from public.dietary_assessments','42501','permission denied for table dietary_assessments','Anon no lee anamnesis');
select * from finish();
rollback;
