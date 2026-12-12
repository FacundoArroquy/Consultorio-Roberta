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
select is(public.guardar_consulta(
 '88880000-0000-4000-8000-000000000032','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 '{"consultation_at":"2026-12-12T09:00:00-03:00","consultation_type":"primera"}',
 '{"weight_kg":80,"height_cm":180,"waist_cm":80,"hip_cm":100}'
), '88880000-0000-4000-8000-000000000032'::uuid, 'Guarda consulta y medidas');
select ok(abs((select bmi from public.body_measurements) - 24.691358024691358) <= 0.000000001, 'IMC igual al caso TS');
select is((select waist_hip_ratio from public.body_measurements), 0.8::numeric, 'ICC igual al caso TS');
select is(private.age_on_date('2008-02-29','2026-02-28'), 17, 'Convención TS del 29/02');
select is(private.age_on_date('2008-02-29','2026-03-01'), 18, 'Cumple el 1 de marzo');
select throws_ok($$update public.consultations set status='finalizada'$$, '42501', null, 'No se puede finalizar por UPDATE');
select throws_ok($$update public.body_measurements set height_cm=0$$, '23514', null, 'Rechaza talla cero');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000001';
select is((select count(*) from public.consultations),0::bigint,'Secretaría no lee consultas');
select is((select count(*) from public.body_measurements),0::bigint,'Secretaría no lee mediciones');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.consultations),0::bigint,'Otra organización no lee consultas');
select is((select count(*) from public.body_measurements),0::bigint,'Otra organización no lee mediciones');
select throws_ok($$insert into public.body_measurements (organization_id,patient_id,weight_kg) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',80)$$,
 '42501',null,'Otra organización no escribe mediciones');
select * from finish();
rollback;
