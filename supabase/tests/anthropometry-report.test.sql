begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('43000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t47@example.test'),
       ('43000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t47@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T4.7', id from auth.users where id in (
 '43000000-0000-4000-8000-000000000001','43000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('43000000-0000-4000-8000-000000000003','Otra organización sintética','43000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','43000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('43000000-0000-4000-8000-000000000003','43000000-0000-4000-8000-000000000002','admin','43000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.anthropometry_report_versions','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.anthropometry_assessments (id,organization_id,patient_id,assessed_on) values
 ('43000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-12-03'),
 ('43000000-0000-4000-8000-0000000000a2','212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-12-04');
select public.finalizar_antropometria('43000000-0000-4000-8000-0000000000a1');

select ok(private.can_upload_anthropometry_report('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/antropometria-77770000-0000-4000-8000-000000000001.pdf'),
 'Puede subir un informe de su paciente');
select ok(not private.can_upload_anthropometry_report('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/otro.pdf'),
 'Rechaza rutas con otro formato');
select throws_ok($$select public.registrar_informe_antropometria('77770000-0000-4000-8000-000000000001',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','43000000-0000-4000-8000-0000000000a1',42,repeat('a',64),'{}')$$,
 '23514',null,'Exige el archivo antes de registrar');

insert into storage.objects (bucket_id,name,metadata)
values ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/antropometria-77770000-0000-4000-8000-000000000001.pdf',
 '{"mimetype":"application/pdf","size":42}');
select is(public.registrar_informe_antropometria('77770000-0000-4000-8000-000000000001',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','43000000-0000-4000-8000-0000000000a1',42,repeat('a',64),'{}'),1,'La primera versión es la 1');
select is(public.registrar_informe_antropometria('77770000-0000-4000-8000-000000000001',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','43000000-0000-4000-8000-0000000000a1',42,repeat('a',64),'{}'),1,'Reintentar no duplica la versión');
insert into storage.objects (bucket_id,name,metadata)
values ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/antropometria-77770000-0000-4000-8000-000000000002.pdf',
 '{"mimetype":"application/pdf","size":43}');
select is(public.registrar_informe_antropometria('77770000-0000-4000-8000-000000000002',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','43000000-0000-4000-8000-0000000000a1',43,repeat('b',64),'{}'),2,'Una corrección es otra versión');
select is((select count(*) from public.anthropometry_report_versions),2::bigint,'Ambas versiones quedan guardadas');
select throws_ok($$select public.registrar_informe_antropometria('77770000-0000-4000-8000-000000000003',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','43000000-0000-4000-8000-0000000000a2',44,repeat('c',64),'{}')$$,
 '23514',null,'No entrega informes de evaluaciones en borrador');
select throws_ok($$update public.anthropometry_report_versions set snapshot='{}'$$,'42501',null,'Sin UPDATE para usuarios');
select throws_ok($$delete from public.anthropometry_report_versions$$,'42501',null,'Sin DELETE para usuarios');

reset role;
select throws_ok($$update public.anthropometry_report_versions set snapshot='{}'$$,'55000',null,'Ni el dueño de la tabla la modifica');
select throws_ok($$delete from public.anthropometry_report_versions$$,'55000',null,'Ni el dueño de la tabla borra versiones');
select is((select count(*) from public.audit_logs where table_name='anthropometry_report_versions' and action='insert'),2::bigint,'Cada versión queda auditada');

set local role authenticated;
set local request.jwt.claim.sub = '43000000-0000-4000-8000-000000000001';
select is((select count(*) from public.anthropometry_report_versions),0::bigint,'Secretaría no lee informes');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Secretaría no lee los PDF');
select throws_ok($$select public.registrar_informe_antropometria('77770000-0000-4000-8000-000000000004',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','43000000-0000-4000-8000-0000000000a1',42,repeat('a',64),'{}')$$,
 '42501',null,'Secretaría no registra informes');

set local request.jwt.claim.sub = '43000000-0000-4000-8000-000000000002';
select is((select count(*) from public.anthropometry_report_versions),0::bigint,'Otra organización no lee informes');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Otra organización no lee los PDF');
select throws_ok($$select public.registrar_informe_antropometria('77770000-0000-4000-8000-000000000001',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','43000000-0000-4000-8000-0000000000a1',42,repeat('a',64),'{}')$$,
 '42501',null,'Otra organización no registra ni reutiliza versiones');
select * from finish();
rollback;
