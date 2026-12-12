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
insert into public.clinical_histories (organization_id,patient_id,consultation_reason)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Motivo sintético');
insert into public.patient_conditions (organization_id,patient_id,condition_type,description)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','alergia','Antecedente sintético');
insert into public.family_histories (organization_id,patient_id,description)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Antecedente familiar sintético');

select is((select count(*) from public.audit_logs where action='insert' and table_name in ('clinical_histories','patient_conditions','family_histories')), 3::bigint, 'Las tres secciones se auditan');
select throws_ok($$insert into public.patient_conditions (organization_id,patient_id,condition_type,description)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','patologia','Sintético')$$,
 '23514', 'new row for relation "patient_conditions" violates check constraint "patient_conditions_check"', 'Patología requiere categoría');

set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000001';
select is((select count(*) from public.clinical_histories),0::bigint,'Secretaría no ve motivo');
select is((select count(*) from public.patient_conditions),0::bigint,'Secretaría no ve antecedentes');
select is((select count(*) from public.family_histories),0::bigint,'Secretaría no ve antecedentes familiares');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.clinical_histories),0::bigint,'Otra organización no ve motivo');
select is((select count(*) from public.patient_conditions),0::bigint,'Otra organización no ve antecedentes');
select is((select count(*) from public.family_histories),0::bigint,'Otra organización no ve antecedentes familiares');
select throws_ok($$insert into public.family_histories (organization_id,patient_id,description)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Sintético')$$,
 '42501','new row violates row-level security policy for table "family_histories"','Otra organización no escribe antecedentes');

set local role anon;
select throws_ok('select * from public.clinical_histories','42501','permission denied for table clinical_histories','Anon sin ficha clínica');
select throws_ok('select * from public.patient_conditions','42501','permission denied for table patient_conditions','Anon sin antecedentes');
select throws_ok('select * from public.family_histories','42501','permission denied for table family_histories','Anon sin antecedentes familiares');

select * from finish();
rollback;
