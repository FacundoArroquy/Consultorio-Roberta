begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('25000000-0000-4000-8000-000000000001','authenticated','authenticated','secretaria-t25@example.test'),
 ('25000000-0000-4000-8000-000000000002','authenticated','authenticated','otra-t25@example.test');
insert into public.profiles (id,full_name,created_by)
select id,'Perfil sintético T2.5',id from auth.users where id in
 ('25000000-0000-4000-8000-000000000001','25000000-0000-4000-8000-000000000002');
insert into public.organizations (id,name,created_by)
values ('25000000-0000-4000-8000-000000000003','Otra organización sintética','25000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','25000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('25000000-0000-4000-8000-000000000003','25000000-0000-4000-8000-000000000002','admin','25000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';

insert into public.medications (id,organization_id,patient_id,name,dose,started_on)
values ('25000000-0000-4000-8000-000000000010','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Medicación sintética','Dosis sintética anterior',date '2026-01-01');
insert into public.supplements (id,organization_id,patient_id,name,started_on)
values ('25000000-0000-4000-8000-000000000011','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Suplemento sintético',date '2026-01-01');

select throws_ok($$ update public.medications set dose = 'Otro texto sintético' $$,
 '42501','permission denied for table medications','No sobrescribe una dosis existente');
select throws_ok($$ select public.cerrar_tratamiento('medications','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','25000000-0000-4000-8000-000000000010',date '2026-02-01','{"name":""}') $$,
 '23514','new row for relation "medications" violates check constraint "medications_name_check"','Un reemplazo inválido revierte el cierre');
select is((select ended_on from public.medications),null::date,'La fila sigue vigente tras fallar el reemplazo');
select lives_ok($$ select public.cerrar_tratamiento('medications','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','25000000-0000-4000-8000-000000000010',date '2026-02-01',
 '{"name":"Medicación sintética","dose":"Dosis sintética nueva"}') $$,'Reemplaza con un registro nuevo y cierra el anterior');
select is((select dose from public.medications where ended_on is not null),'Dosis sintética anterior','Conserva la dosis anterior');
select is((select dose from public.medications where replaces_id = '25000000-0000-4000-8000-000000000010'),'Dosis sintética nueva','El historial enlaza el reemplazo');
select lives_ok($$ select public.cerrar_tratamiento('supplements','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','25000000-0000-4000-8000-000000000011',date '2026-02-01') $$,'Suspender registra la fecha de fin');
select is((select ended_on from public.supplements),date '2026-02-01','El suplemento se conserva en el historial');

set local request.jwt.claim.sub = '25000000-0000-4000-8000-000000000001';
select is((select count(*) from public.medications),0::bigint,'Secretaría no lee medicación');
select is((select count(*) from public.supplements),0::bigint,'Secretaría no lee suplementos');
set local request.jwt.claim.sub = '25000000-0000-4000-8000-000000000002';
select is((select count(*) from public.medications),0::bigint,'Otra organización no lee medicación');
select is((select count(*) from public.supplements),0::bigint,'Otra organización no lee suplementos');
select throws_ok($$ select public.cerrar_tratamiento('medications','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','25000000-0000-4000-8000-000000000010',date '2026-02-01') $$,
 'P0002','No encontramos este tratamiento','Otra organización no puede cerrar un tratamiento');

set local role anon;
select throws_ok('select * from public.medications','42501','permission denied for table medications','Anon no lee medicación');
select throws_ok('select * from public.supplements','42501','permission denied for table supplements','Anon no lee suplementos');
select * from finish();
rollback;
