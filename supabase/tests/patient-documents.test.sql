begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('71000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t71@example.test'),
       ('71000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t71@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T7.1', id from auth.users where id in (
 '71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('71000000-0000-4000-8000-000000000003','Otra organización sintética','71000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','71000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('71000000-0000-4000-8000-000000000003','71000000-0000-4000-8000-000000000002','admin','71000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';

select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b1',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','carnet','Carnet','2026-11-20',null,null,null,100,'application/pdf',null)$$,
 '23514',null,'Los documentos generados por el sistema no se suben a mano');
select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b1',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','derivacion','Derivación','2026-11-20',null,null,null,100,'text/plain',null)$$,
 '23514',null,'Rechaza tipos de archivo no permitidos');
select is(public.registrar_version_documento('71000000-0000-4000-8000-0000000000b1',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','derivacion','  Derivación a cardiología ','2026-11-20',null,null,'Urgente',100,'application/pdf',null),
 '212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/71000000-0000-4000-8000-0000000000b1.pdf',
 'La ruta usa solo identificadores');
select results_eq($$select version_number,document_type,observations from public.documents$$,
 $$values (1,'derivacion','Urgente')$$,'La primera versión es la 1');
select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b2',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','derivacion','Derivación v2','2026-11-21',null,null,null,100,'application/pdf',
 '71000000-0000-4000-8000-0000000000b1')$$,'42501',null,'No versiona un documento sin confirmar');

insert into storage.objects (bucket_id,name,metadata)
values ('patient-files','212a2983-fe35-47ff-8cdc-bb7b69200328/e4fa956e-df74-4fbf-b1ec-4dad42d5b001/71000000-0000-4000-8000-0000000000b1.pdf',
 '{"mimetype":"application/pdf","size":100}');
select public.confirmar_adjunto_consulta('71000000-0000-4000-8000-0000000000b1');

select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b2',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','otro','Otro tipo','2026-11-21',null,null,null,100,'application/pdf',
 '71000000-0000-4000-8000-0000000000b1')$$,'42501',null,'Una versión nueva mantiene el tipo');
select lives_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b2',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','derivacion','Derivación v2','2026-11-21',null,null,null,100,'application/pdf',
 '71000000-0000-4000-8000-0000000000b1')$$,'Sube una versión nueva sobre la confirmada');
select is((select version_number from public.documents where id='71000000-0000-4000-8000-0000000000b2'),2,
 'La versión nueva es la 2');
select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b3',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','derivacion','Bifurcación','2026-11-22',null,null,null,100,'application/pdf',
 '71000000-0000-4000-8000-0000000000b1')$$,'23505',null,'Una versión solo tiene un reemplazo');
select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b4',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','adjunto_consulta','Sin consulta','2026-11-22',null,null,null,100,'application/pdf',null)$$,
 '23514',null,'Un adjunto de consulta exige consulta');
select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b5',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','estudio','Estudio inexistente','2026-11-22',null,'71000000-0000-4000-8000-0000000000ff',null,100,'application/pdf',null)$$,
 '42501',null,'No asocia un estudio inexistente');

select lives_ok($$update public.documents set title='Derivación a cardiología (corregida)',observations='Revisada'
 where id='71000000-0000-4000-8000-0000000000b1'$$,'Edita título y observaciones');
select throws_ok($$update public.documents set storage_path='x' where id='71000000-0000-4000-8000-0000000000b1'$$,
 '42501',null,'No cambia la ruta del archivo');
select throws_ok($$update public.documents set version_number=9 where id='71000000-0000-4000-8000-0000000000b1'$$,
 '42501',null,'No cambia la versión a mano');
select lives_ok($$update public.documents set archived_at=now() where id='71000000-0000-4000-8000-0000000000b2'$$,
 'Archiva un documento');
select is((select count(*) from public.documents where archived_at is null),1::bigint,'El archivado deja de listarse como activo');

reset role;
select is((select count(*) from public.audit_logs where table_name='documents' and action='archive'),1::bigint,'Audita el archivado');

set local role authenticated;
set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000001';
select is((select count(*) from public.documents),0::bigint,'Administrativa no lee documentos');
select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b6',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','otro','Intento','2026-11-22',null,null,null,100,'application/pdf',null)$$,
 '42501',null,'Administrativa no sube documentos');

set local request.jwt.claim.sub = '71000000-0000-4000-8000-000000000002';
select is((select count(*) from public.documents),0::bigint,'Otra organización no lee documentos');
select throws_ok($$select public.registrar_version_documento('71000000-0000-4000-8000-0000000000b7',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','otro','Intento','2026-11-22',null,null,null,100,'application/pdf',null)$$,
 '42501',null,'Otra organización no sube documentos');
update public.documents set title='Pisado';
reset role;
select is((select count(*) from public.documents where title='Pisado'),0::bigint,'Otra organización no edita documentos');
select * from finish();
rollback;
