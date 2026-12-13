begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('62000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t62@example.test'),
       ('62000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t62@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T6.2', id from auth.users where id in (
 '62000000-0000-4000-8000-000000000001','62000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('62000000-0000-4000-8000-000000000003','Otra organización sintética','62000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','62000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('62000000-0000-4000-8000-000000000003','62000000-0000-4000-8000-000000000002','admin','62000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.laboratory_studies (id,organization_id,patient_id,extracted_on)
values ('62000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-11-20');

select throws_ok($$select public.registrar_adjunto_estudio('62000000-0000-4000-8000-0000000000b1',
 '62000000-0000-4000-8000-0000000000a1','Informe',100,'text/html')$$,'23514',null,'Rechaza tipos de archivo no permitidos');
select is(public.registrar_adjunto_estudio('62000000-0000-4000-8000-0000000000b1',
 '62000000-0000-4000-8000-0000000000a1','  Informe del laboratorio  ',100,'application/pdf'),
 '212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/62000000-0000-4000-8000-0000000000b1.pdf',
 'La ruta usa solo identificadores');
select is(public.registrar_adjunto_estudio('62000000-0000-4000-8000-0000000000b1',
 '62000000-0000-4000-8000-0000000000a1','Informe del laboratorio',100,'application/pdf'),
 '212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/62000000-0000-4000-8000-0000000000b1.pdf',
 'Reintentar el mismo registro es idempotente');
select results_eq($$select document_type,document_date,confirmed_at is null from public.documents$$,
 $$values ('estudio','2026-11-20'::date,true)$$,'Queda como estudio, con la fecha de extracción y sin confirmar');
select throws_ok($$select public.registrar_adjunto_estudio('62000000-0000-4000-8000-0000000000b1',
 '62000000-0000-4000-8000-0000000000a1','Otro título',100,'application/pdf')$$,'42501',null,'No pisa un adjunto con otros datos');
select throws_ok($$select public.confirmar_adjunto_consulta('62000000-0000-4000-8000-0000000000b1')$$,
 '23514',null,'No confirma sin el archivo subido');

insert into storage.objects (bucket_id,name,metadata)
values ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/62000000-0000-4000-8000-0000000000b1.pdf',
 '{"mimetype":"application/pdf","size":100}');
select is(public.confirmar_adjunto_consulta('62000000-0000-4000-8000-0000000000b1'),
 '62000000-0000-4000-8000-0000000000b1'::uuid,'Confirma cuando el archivo coincide');
select ok((select confirmed_at is not null from public.documents),'Queda confirmado');
select throws_ok($$insert into public.documents (organization_id,patient_id,title,document_date,storage_path,size_bytes,mime_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','x','2026-11-20','x',1,'application/pdf')$$,
 '42501',null,'Sin INSERT directo');

select throws_ok($$select public.registrar_adjunto_estudio('62000000-0000-4000-8000-0000000000b2',
 '62000000-0000-4000-8000-0000000000a9','Inexistente',100,'application/pdf')$$,'42501',null,'No adjunta a un estudio inexistente');

reset role;
select throws_ok($$update public.documents set consultation_id=null,laboratory_study_id=null$$,'23514',null,
 'Un documento siempre pertenece a una consulta o a un estudio');
select is((select count(*) from public.audit_logs where table_name='documents' and action='insert'),1::bigint,'Audita el adjunto');

set local role authenticated;
set local request.jwt.claim.sub = '62000000-0000-4000-8000-000000000001';
select is((select count(*) from public.documents),0::bigint,'Administrativa no lee adjuntos de estudios');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Administrativa no lee el archivo');
select throws_ok($$select public.registrar_adjunto_estudio('62000000-0000-4000-8000-0000000000b3',
 '62000000-0000-4000-8000-0000000000a1','Intento',100,'application/pdf')$$,'42501',null,'Administrativa no adjunta');

set local request.jwt.claim.sub = '62000000-0000-4000-8000-000000000002';
select is((select count(*) from public.documents),0::bigint,'Otra organización no lee adjuntos');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Otra organización no lee el archivo');
select throws_ok($$select public.registrar_adjunto_estudio('62000000-0000-4000-8000-0000000000b4',
 '62000000-0000-4000-8000-0000000000a1','Intento',100,'application/pdf')$$,'42501',null,'Otra organización no adjunta');
select * from finish();
rollback;
