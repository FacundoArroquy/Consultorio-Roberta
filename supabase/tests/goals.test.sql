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
insert into public.body_measurements (organization_id,patient_id,measured_on,weight_kg)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-10-01',85),
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-10-15',80);
insert into public.clinical_goals(organization_id,patient_id,indicator,goal_kind,unit,target_value,defined_on)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','peso','cuantitativo','kg',75,'2026-10-01');
select is((select initial_value from public.v_goal_progress),85::numeric,'Primer peso');
select is((select latest_value from public.v_goal_progress),80::numeric,'Último peso en kg');
select is((select latest_on from public.v_goal_progress),'2026-10-15'::date,'Fecha del último peso');
select is((select distance from public.v_goal_progress),5::numeric,'Distancia sin juicio automático');
select is((select status from public.clinical_goals),'activo','Conserva el estado elegido');
select throws_ok($$update public.clinical_goals set unit='cm'$$,'23514',null,'Impide unidad incompatible');
update public.clinical_goals set target_value=null,target_min=75,target_max=80;
select ok((select distance is null from public.v_goal_progress),'El rango no tiene fórmula de distancia');
update public.clinical_goals set goal_kind='cualitativo',unit=null,target_min=null,target_max=null,qualitative_target='Objetivo sintético';
select ok((select latest_value is null from public.v_goal_progress),'El objetivo cualitativo no calcula progreso');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.clinical_goals),0::bigint,'Otra organización no lee objetivos');
select is((select count(*) from public.v_goal_progress),0::bigint,'La vista respeta RLS');
select throws_ok($$insert into public.clinical_goals (organization_id,patient_id,indicator,goal_kind,qualitative_target,defined_on)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','hábitos','cualitativo','Sintético','2026-10-01')$$,
 '42501',null,'Otra organización no escribe objetivos');
select * from finish();
rollback;
