begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('23000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t38@example.test'),
       ('23000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t38@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T3.8', id from auth.users where id in (
 '23000000-0000-4000-8000-000000000001','23000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('23000000-0000-4000-8000-000000000003','Otra organización sintética','23000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','23000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('23000000-0000-4000-8000-000000000003','23000000-0000-4000-8000-000000000002','admin','23000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.carnet_versions','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select ok(private.can_upload_carnet('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/carnet-88880000-0000-4000-8000-000000000081.pdf'),
 'Puede subir un carnet de su paciente');
select ok(not private.can_upload_carnet('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/otro.pdf'),
 'Rechaza rutas con otro formato');
select throws_ok($$select public.registrar_carnet('88880000-0000-4000-8000-000000000081','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 42,repeat('a',64),'{"filas":[]}')$$,'23514',null,'Exige el archivo antes de registrar');

insert into storage.objects (bucket_id,name,metadata)
values ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/carnet-88880000-0000-4000-8000-000000000081.pdf',
 '{"mimetype":"application/pdf","size":42}');
select is(public.registrar_carnet('88880000-0000-4000-8000-000000000081','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 42,repeat('a',64),'{"filas":[]}'),1,'La primera versión es la 1');
select is(public.registrar_carnet('88880000-0000-4000-8000-000000000081','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 42,repeat('a',64),'{"filas":[]}'),1,'Reintentar no duplica la versión');
insert into storage.objects (bucket_id,name,metadata)
values ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/carnet-88880000-0000-4000-8000-000000000082.pdf',
 '{"mimetype":"application/pdf","size":43}');
select is(public.registrar_carnet('88880000-0000-4000-8000-000000000082','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 43,repeat('b',64),'{"filas":[]}'),2,'Generar de nuevo crea otra versión');
select is((select count(*) from public.carnet_versions),2::bigint,'Ambas versiones quedan guardadas');
select is((select count(*) from storage.objects where bucket_id='patient-files'),2::bigint,'Lee los archivos de sus versiones');
select throws_ok($$update public.carnet_versions set snapshot='{}'$$,'42501',null,'Sin UPDATE para usuarios');
select throws_ok($$delete from public.carnet_versions$$,'42501',null,'Sin DELETE para usuarios');
select throws_ok($$insert into public.carnet_versions (organization_id,patient_id,version_number,storage_path,size_bytes,checksum_sha256,snapshot)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',9,'x',1,repeat('c',64),'{}')$$,
 '42501',null,'Sin INSERT directo');

reset role;
select throws_ok($$update public.carnet_versions set snapshot='{}'$$,'55000',null,'Ni siquiera el dueño de la tabla la modifica');
select throws_ok($$delete from public.carnet_versions$$,'55000',null,'Ni siquiera el dueño de la tabla borra versiones');
select is((select count(*) from public.audit_logs where table_name='carnet_versions' and action='insert'),2::bigint,'Cada versión queda auditada');

set local role authenticated;
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000001';
select is((select count(*) from public.carnet_versions),0::bigint,'Secretaría no lee carnets');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Secretaría no lee los PDF');
select throws_ok($$select public.registrar_carnet('88880000-0000-4000-8000-000000000083','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 42,repeat('a',64),'{}')$$,'42501',null,'Secretaría no registra carnets');
select ok(not private.can_upload_carnet('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/carnet-88880000-0000-4000-8000-000000000083.pdf'),
 'Secretaría no sube PDF clínicos');

set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.carnet_versions),0::bigint,'Otra organización no lee carnets');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Otra organización no lee los PDF');
select throws_ok($$select public.registrar_carnet('88880000-0000-4000-8000-000000000081','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 42,repeat('a',64),'{}')$$,'42501',null,'Otra organización no registra ni reutiliza versiones');
select ok(not private.can_upload_carnet('212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/carnet-88880000-0000-4000-8000-000000000084.pdf'),
 'Otra organización no sube PDF');
select * from finish();
rollback;
