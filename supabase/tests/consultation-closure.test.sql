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
 '88880000-0000-4000-8000-000000000035','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 '{"consultation_at":"2026-12-12T09:00:00-03:00","consultation_type":"primera","reason":"Motivo inicial"}',
 '{"weight_kg":80,"height_cm":180}'
), '88880000-0000-4000-8000-000000000035'::uuid, 'Guarda un borrador');
update public.consultations set protein_g_day=120,reference_weight_kg=80;
select is(public.finalizar_consulta('88880000-0000-4000-8000-000000000035'),
 '88880000-0000-4000-8000-000000000035'::uuid,'Finaliza por RPC');
select is((select status from public.consultations),'finalizada','Estado finalizado');
select throws_ok($$update public.body_measurements set weight_kg=81$$,'23514',null,'Mediciones en solo lectura');
select throws_ok($$select public.corregir_registro('consultations','88880000-0000-4000-8000-000000000035','{"reason":"Otro"}','Corto')$$,
 '22023',null,'Exige motivo');
select throws_ok($$select public.corregir_registro('consultations','88880000-0000-4000-8000-000000000035','{"status":"borrador"}','Motivo sintético suficiente')$$,
 '22023',null,'Rechaza campos de estado');
select lives_ok($$select public.corregir_registro('consultations','88880000-0000-4000-8000-000000000035',
 '{"protein_g_day":100}','Motivo sintético de corrección')$$,'Corrige con motivo');
select is((select protein_g_per_kg from public.consultations),1.25::numeric,'Corrección recalcula derivados');
select is((select reason from public.audit_logs where table_name='consultations' and action='correct'),
 'Motivo sintético de corrección','Motivo persistido en auditoría');
select ok(public.registrar_adjunto_consulta('88880000-0000-4000-8000-000000000037',
 '88880000-0000-4000-8000-000000000035','Adjunto sintético',42,'application/pdf') like
 '%/88880000-0000-4000-8000-000000000037.pdf','Ruta usa IDs');
select throws_ok($$select public.confirmar_adjunto_consulta('88880000-0000-4000-8000-000000000037')$$,
 '23514',null,'Requiere archivo antes de confirmar');
insert into storage.objects (bucket_id,name,metadata)
select storage_bucket,storage_path,'{"mimetype":"application/pdf","size":42}' from public.documents;
select is(public.confirmar_adjunto_consulta('88880000-0000-4000-8000-000000000037'),
 '88880000-0000-4000-8000-000000000037'::uuid,'Confirma el archivo con metadatos correctos');
set local request.jwt.claim.sub = '23000000-0000-4000-8000-000000000002';
select is((select count(*) from public.documents),0::bigint,'Otra organización no lee documentos');
select is((select count(*) from storage.objects where bucket_id='patient-files'),0::bigint,'Otra organización no lee archivos');
select throws_ok($$select public.finalizar_consulta('88880000-0000-4000-8000-000000000035')$$,
 '42501',null,'Otra organización no puede cerrar la consulta');
select throws_ok($$select public.registrar_adjunto_consulta('88880000-0000-4000-8000-000000000038',
 '88880000-0000-4000-8000-000000000035','Adjunto sintético',42,'application/pdf')$$,
 '42501',null,'Otra organización no registra archivos');
select * from finish();
rollback;
