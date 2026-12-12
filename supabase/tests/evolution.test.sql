begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('23000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t37@example.test'),
       ('23000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t37@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T3.7', id from auth.users where id in (
 '23000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('23000000-0000-4000-8000-000000000003','Otra organización sintética','23000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','23000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('23000000-0000-4000-8000-000000000003','23000000-0000-4000-8000-000000000002','admin','23000000-0000-4000-8000-000000000002');
update public.organizations set bioimpedance_devices='[{"model":"Omron sintético","muscle_pct_compatible":false}]'
where id='212a2983-fe35-47ff-8cdc-bb7b69200328';

set local role anon;
select throws_ok('select * from public.v_patient_evolution','42501','permission denied for view v_patient_evolution','Vista sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select public.guardar_consulta('88880000-0000-4000-8000-000000000071','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','{"consultation_at":"2026-10-01T09:00:00-03:00","consultation_type":"primera"}',
 '{"weight_kg":85,"height_cm":180,"waist_cm":90}');
select is((select count(*) from public.v_patient_evolution),1::bigint,'La primera consulta aparece sola');
select public.guardar_consulta('88880000-0000-4000-8000-000000000071','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','{"consultation_at":"2026-10-01T09:00:00-03:00","consultation_type":"primera"}',
 '{"weight_kg":85,"height_cm":180,"waist_cm":90}');
select is((select count(*) from public.v_patient_evolution),1::bigint,'Guardar otra vez no duplica registros');
select is((select consultation_on from public.v_patient_evolution),'2026-10-01'::date,'Fecha civil de Buenos Aires');
select ok((select body_fat_pct is null and omron_device_model is null and fat_mass_kg is null from public.v_patient_evolution),
 'Sin Omron, los datos de bioimpedancia quedan vacíos');

select public.guardar_consulta('88880000-0000-4000-8000-000000000072','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','{"consultation_at":"2026-10-15T09:00:00-03:00","consultation_type":"control"}',
 '{"weight_kg":82,"height_cm":180}');
insert into public.bioimpedance_assessments (organization_id,patient_id,consultation_id,measured_on,device_model,
 weight_kg,body_fat_pct,skeletal_muscle_pct,visceral_fat_level)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 '88880000-0000-4000-8000-000000000072','2026-10-15','Omron sintético',81.5,30,35,9);
select is((select count(*) from public.v_patient_evolution),2::bigint,'Una fila por consulta, con o sin Omron');
select is((select weight_kg from public.v_patient_evolution where consultation_id='88880000-0000-4000-8000-000000000072'),
 82::numeric,'El peso de antropometría no se mezcla con el peso asociado a Omron');
select is((select fat_mass_kg from public.v_patient_evolution where consultation_id='88880000-0000-4000-8000-000000000072'),
 24.45::numeric,'Masa grasa de la estimación Omron');
select is((select omron_device_model from public.v_patient_evolution where consultation_id='88880000-0000-4000-8000-000000000072'),
 'Omron sintético','Conserva el equipo para no mezclar métodos');
select ok((select waist_cm is null from public.v_patient_evolution where consultation_id='88880000-0000-4000-8000-000000000072'),
 'Un faltante queda vacío, nunca en cero');
select is((select array_agg(consultation_id order by consultation_at) from public.v_patient_evolution),
 array['88880000-0000-4000-8000-000000000071','88880000-0000-4000-8000-000000000072']::uuid[],
 'Se pueden ordenar cronológicamente');

reset role;
update public.consultations set archived_at=now() where id='88880000-0000-4000-8000-000000000072';
set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select is((select count(*) from public.v_patient_evolution),1::bigint,'Una consulta archivada no aparece');

set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000001';
select is((select count(*) from public.v_patient_evolution),0::bigint,'Secretaría no lee datos clínicos');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.v_patient_evolution),0::bigint,'Otra organización no lee la evolución');
select * from finish();
rollback;
