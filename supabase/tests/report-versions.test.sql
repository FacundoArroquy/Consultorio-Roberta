begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('75000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t75@example.test'),
       ('75000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t75@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T7.5', id from auth.users where id in (
 '75000000-0000-4000-8000-000000000001','75000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('75000000-0000-4000-8000-000000000003','Otra organización sintética','75000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','75000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('75000000-0000-4000-8000-000000000003','75000000-0000-4000-8000-000000000002','admin','75000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.report_versions','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select ok(private.can_upload_report('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/informe-76000000-0000-4000-8000-000000000001.pdf'),
 'Puede subir un informe de su paciente');
select ok(not private.can_upload_report('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/otro.pdf'),
 'Rechaza rutas con otro formato');
select throws_ok($$select public.registrar_informe('76000000-0000-4000-8000-000000000001','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'carnet',42,repeat('a',64),'{}')$$,'22023',null,'Rechaza tipos de informe no previstos');
select throws_ok($$select public.registrar_informe('76000000-0000-4000-8000-000000000001','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'evolucion',42,repeat('a',64),'{}')$$,'23514',null,'Exige el archivo antes de registrar');

insert into storage.objects (bucket_id,name,metadata) values
 ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/informe-76000000-0000-4000-8000-000000000001.pdf','{"mimetype":"application/pdf","size":42}'),
 ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/informe-76000000-0000-4000-8000-000000000002.pdf','{"mimetype":"application/pdf","size":43}'),
 ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/informe-76000000-0000-4000-8000-000000000003.pdf','{"mimetype":"application/pdf","size":44}');
select is(public.registrar_informe('76000000-0000-4000-8000-000000000001','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'evolucion',42,repeat('a',64),'{}'),1,'La primera evolución es la versión 1');
select is(public.registrar_informe('76000000-0000-4000-8000-000000000001','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'evolucion',42,repeat('a',64),'{}'),1,'Reintentar no duplica la versión');
select is(public.registrar_informe('76000000-0000-4000-8000-000000000002','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'evolucion',43,repeat('b',64),'{}'),2,'Una corrección es otra versión');
select is(public.registrar_informe('76000000-0000-4000-8000-000000000003','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'comparativa_estudios',44,repeat('c',64),'{}'),1,'Cada tipo de informe numera por separado');
select throws_ok($$select public.registrar_informe('76000000-0000-4000-8000-000000000003','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'evolucion',44,repeat('c',64),'{}')$$,'42501',null,'No reutiliza una versión con otro tipo');
select is((select count(*) from storage.objects where bucket_id='patient-files'),3::bigint,'Lee los archivos de sus versiones');
select throws_ok($$update public.report_versions set snapshot='{}'$$,'42501',null,'Sin UPDATE para usuarios');
select throws_ok($$delete from public.report_versions$$,'42501',null,'Sin DELETE para usuarios');

reset role;
select throws_ok($$update public.report_versions set snapshot='{}'$$,'55000',null,'Ni el dueño de la tabla la modifica');
select throws_ok($$delete from public.report_versions$$,'55000',null,'Ni el dueño de la tabla borra versiones');
select is((select count(*) from public.audit_logs where table_name='report_versions' and action='insert'),3::bigint,'Cada versión queda auditada');

set local role authenticated;
set local request.jwt.claim.sub = '75000000-0000-4000-8000-000000000001';
select is((select count(*) from public.report_versions),0::bigint,'Administrativa no lee informes');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Administrativa no lee los PDF');
select throws_ok($$select public.registrar_informe('76000000-0000-4000-8000-000000000004','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'evolucion',42,repeat('a',64),'{}')$$,'42501',null,'Administrativa no registra informes');

set local request.jwt.claim.sub = '75000000-0000-4000-8000-000000000002';
select is((select count(*) from public.report_versions),0::bigint,'Otra organización no lee informes');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Otra organización no lee los PDF');
select throws_ok($$select public.registrar_informe('76000000-0000-4000-8000-000000000001','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'evolucion',42,repeat('a',64),'{}')$$,'42501',null,'Otra organización no registra ni reutiliza versiones');
select ok(not private.can_upload_report('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/informe-76000000-0000-4000-8000-000000000005.pdf'),
 'Otra organización no sube PDF');
select * from finish();
rollback;
