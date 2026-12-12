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

update public.organizations set bioimpedance_devices='[{"model":"Omron sintético","muscle_pct_compatible":false}]'
where id='212a2983-fe35-47ff-8cdc-bb7b69200328';
set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.bioimpedance_assessments (organization_id,patient_id,measured_on,device_model,
 weight_kg,body_fat_pct,skeletal_muscle_pct,visceral_fat_level)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 '2026-10-01','Omron sintético',72.35,31.7,35,9);
select is((select fat_mass_kg from public.bioimpedance_assessments),22.93495::numeric,'Masa grasa sin redondeo');
select is((select fat_free_mass_kg from public.bioimpedance_assessments),49.41505::numeric,'Masa libre sin redondeo intermedio');
select ok((select muscle_mass_kg is null and visceral_fat_level=9 from public.bioimpedance_assessments),'Conserva el nivel visceral y bloquea masa muscular');
select throws_ok($$update public.bioimpedance_assessments set device_model='Otro equipo'$$,'23514',null,'Rechaza equipo sin configurar');
select throws_ok($$update public.bioimpedance_assessments set body_fat_pct=120$$,'23514',null,'Rechaza porcentaje fuera de rango');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000001';
select is((select count(*) from public.bioimpedance_assessments),0::bigint,'Secretaría no lee Omron');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.bioimpedance_assessments),0::bigint,'Otra organización no lee Omron');
select throws_ok($$insert into public.bioimpedance_assessments (organization_id,patient_id,measured_on,device_model,weight_kg)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-10-01','Omron sintético',72.35)$$,
 '23514',null,'Otra organización no puede usar el modelo ni escribir en el paciente');
select * from finish();
rollback;
