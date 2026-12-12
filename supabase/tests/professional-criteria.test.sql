begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('23000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t27@example.test'),
       ('23000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t27@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T2.7', id from auth.users where id in (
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
update public.clinical_histories
set nutritional_diagnosis = 'Diagnóstico sintético', priorities = 'Prioridad sintética',
    strategy = 'Estrategia sintética', professional_objectives = 'Objetivo sintético',
    observations = 'Observación sintética';
select is((select nutritional_diagnosis from public.clinical_histories), 'Diagnóstico sintético', 'Guarda el texto profesional');
select is((select consultation_reason from public.clinical_histories), 'Motivo sintético', 'Conserva el motivo original');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000001';
select is((select count(nutritional_diagnosis) from public.clinical_histories), 0::bigint, 'Secretaría no lee el criterio');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(nutritional_diagnosis) from public.clinical_histories), 0::bigint, 'Otra organización no lee el criterio');
with changed as (update public.clinical_histories set priorities = 'Texto sintético' returning id)
select is((select count(*) from changed), 0::bigint, 'Otra organización no modifica el criterio');
select * from finish();
rollback;
