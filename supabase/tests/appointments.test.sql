begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('81000000-0000-4000-8000-000000000001','authenticated','authenticated','secretaria-t81@example.test'),
 ('81000000-0000-4000-8000-000000000002','authenticated','authenticated','otra-t81@example.test'),
 ('81000000-0000-4000-8000-000000000004','authenticated','authenticated','nutri-t81@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T8.1',id from auth.users where id::text like '81000000-%';
insert into public.organizations (id,name,created_by)
values ('81000000-0000-4000-8000-000000000003','Otra organización sintética','81000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','81000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','81000000-0000-4000-8000-000000000004','nutricionista','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('81000000-0000-4000-8000-000000000003','81000000-0000-4000-8000-000000000002','admin','81000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.appointments','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.appointments (id,organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type)
values ('81000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b','2026-12-20 13:00+00','2026-12-20 13:45+00','control');
select is((select status from public.appointments),'programado','El turno nace programado');
select throws_ok($$insert into public.appointments (organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
 '2026-12-20 13:30+00','2026-12-20 14:00+00','control')$$,'23P01',null,'Rechaza turnos superpuestos del mismo profesional');
select lives_ok($$insert into public.appointments (organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
 '2026-12-20 13:45+00','2026-12-20 14:30+00','control')$$,'Turnos consecutivos no se superponen');
select throws_ok($$insert into public.appointments (organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
 '2026-12-21 13:00+00','2026-12-21 12:00+00','control')$$,'23514',null,'El fin debe ser posterior al inicio');
select throws_ok($$insert into public.appointments (organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','81000000-0000-4000-8000-000000000001',
 '2026-12-22 13:00+00','2026-12-22 14:00+00','control')$$,'42501',null,'El profesional debe ser admin o nutricionista de la organización');
select lives_ok($$update public.appointments set status='cancelado' where id='81000000-0000-4000-8000-0000000000a1'$$,'Se cancela un turno');
select lives_ok($$insert into public.appointments (organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
 '2026-12-20 13:00+00','2026-12-20 13:30+00','primera')$$,'El horario de un turno cancelado queda libre');
select throws_ok($$update public.appointments set organization_id='81000000-0000-4000-8000-000000000003'$$,'42501',null,'No se cambia la organización');

reset role;
select cmp_ok((select count(*) from public.audit_logs where table_name='appointments'),'>=',3::bigint,'Audita los turnos');
update public.organization_members set role='nutricionista' where user_id='b6d789f5-8684-4e9c-971f-fce3f4a11a1b' and false;

set local role authenticated;
set local request.jwt.claim.sub = '81000000-0000-4000-8000-000000000001';
select is((select count(*) from public.appointments),3::bigint,'Administrativa ve la agenda de la organización');
select lives_ok($$insert into public.appointments (organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type,notes)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
 '2026-12-23 13:00+00','2026-12-23 13:45+00','control','Llega con su madre')$$,'Administrativa agenda turnos');

set local request.jwt.claim.sub = '81000000-0000-4000-8000-000000000004';
select is((select count(*) from public.appointments),0::bigint,'Nutricionista sin asignación no ve turnos ajenos');
select throws_ok($$insert into public.appointments (organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','81000000-0000-4000-8000-000000000004',
 '2026-12-24 13:00+00','2026-12-24 13:45+00','control')$$,'42501',null,'Nutricionista no agenda pacientes que no tiene asignados');

set local request.jwt.claim.sub = '81000000-0000-4000-8000-000000000002';
select is((select count(*) from public.appointments),0::bigint,'Otra organización no ve turnos');
select * from finish();
rollback;
