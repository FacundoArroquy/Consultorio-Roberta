begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('86000000-0000-4000-8000-000000000001','authenticated','authenticated','secretaria-t86@example.test'),
 ('86000000-0000-4000-8000-000000000002','authenticated','authenticated','otra-t86@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T8.6',id from auth.users where id::text like '86000000-%';
insert into public.organizations (id,name,created_by)
values ('86000000-0000-4000-8000-000000000003','Otra organización sintética','86000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','86000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('86000000-0000-4000-8000-000000000003','86000000-0000-4000-8000-000000000002','admin','86000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.library_resources','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
select lives_ok($$insert into public.library_resources (organization_id,title,category,reference,year,tags)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Guía de práctica clínica','guias','Autor. Título. Revista. 2020.',2020,'{celiaquia}')$$,
 'Guarda un recurso con su referencia');
select throws_ok($$insert into public.library_resources (organization_id,title,category,reference)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Categoría libre','otra','ref')$$,'23514',null,'La categoría es del catálogo');
select throws_ok($$insert into public.library_resources (organization_id,title,category)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Sin contenido','guias')$$,'23514',null,'Hace falta archivo, enlace o referencia');
select throws_ok($$insert into public.library_resources (organization_id,title,category,external_url)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Enlace inseguro','guias','http://ejemplo.test/x')$$,'23514',null,'El enlace externo debe ser https');
select throws_ok($$insert into public.library_resources (organization_id,title,category,storage_path)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Sin confirmar','guias','212a2983-fe35-47ff-8cdc-bb7b69200328/library/86000000-0000-4000-8000-0000000000b1.pdf')$$,
 '23514',null,'Un archivo exige confirmar que no tiene datos de pacientes');
select lives_ok($$insert into public.library_resources (organization_id,title,category,storage_path,no_patient_data_confirmed)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Con archivo','educacion','212a2983-fe35-47ff-8cdc-bb7b69200328/library/86000000-0000-4000-8000-0000000000b1.pdf',true)$$,
 'Acepta un archivo confirmado');
select throws_ok($$insert into public.library_resources (organization_id,title,category,storage_path,no_patient_data_confirmed)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Ruta ajena','educacion','86000000-0000-4000-8000-000000000003/library/x.pdf',true)$$,
 '23514',null,'La ruta debe ser de la organización');
select throws_ok($$update public.library_resources set storage_path='x'$$,'42501',null,'El archivo no se reemplaza');
select lives_ok($$update public.library_resources set tags='{guia}' where title='Con archivo'$$,'Se editan los metadatos');
select lives_ok($$update public.library_resources set archived_at=now() where title='Con archivo'$$,'Se archiva');

reset role;
select cmp_ok((select count(*) from public.audit_logs where table_name='library_resources'),'>=',3::bigint,'Audita la biblioteca');

set local role authenticated;
set local request.jwt.claim.sub = '86000000-0000-4000-8000-000000000001';
select is((select count(*) from public.library_resources),0::bigint,'Administrativa no ve la biblioteca');
select throws_ok($$insert into public.library_resources (organization_id,title,category,reference)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Intento','guias','ref')$$,'42501',null,'Administrativa no carga recursos');
set local request.jwt.claim.sub = '86000000-0000-4000-8000-000000000002';
select is((select count(*) from public.library_resources),0::bigint,'Otra organización no ve la biblioteca');
select * from finish();
rollback;
