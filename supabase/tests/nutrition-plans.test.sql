begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('72000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t72@example.test'),
       ('72000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t72@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T7.2', id from auth.users where id in (
 '72000000-0000-4000-8000-000000000001','72000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('72000000-0000-4000-8000-000000000003','Otra organización sintética','72000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','72000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('72000000-0000-4000-8000-000000000003','72000000-0000-4000-8000-000000000002','admin','72000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.nutrition_plans','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';

-- Documentos PDF del plan (registrados, subidos y confirmados).
select public.registrar_version_documento('72000000-0000-4000-8000-0000000000d1','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'plan','Plan v1','2026-12-01',null,null,null,100,'application/pdf',null);
select public.registrar_version_documento('72000000-0000-4000-8000-0000000000d2','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'plan','Plan v2','2026-12-10',null,null,null,100,'application/pdf',null);
select public.registrar_version_documento('72000000-0000-4000-8000-0000000000d3','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',
 'otro','Otro','2026-12-10',null,null,null,100,'application/pdf',null);
insert into storage.objects (bucket_id,name,metadata)
select 'patient-files',storage_path,'{"mimetype":"application/pdf","size":100}' from public.documents;
select public.confirmar_adjunto_consulta(id) from public.documents;

insert into public.nutrition_plans (id,organization_id,patient_id,title)
values ('72000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Plan de control');
insert into public.nutrition_plan_versions (id,organization_id,patient_id,plan_id,plan_date,objective,energy_kcal_day)
values ('72000000-0000-4000-8000-0000000000b1','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','72000000-0000-4000-8000-0000000000a1','2026-12-01','Descenso gradual',1800);
select results_eq($$select status,version_number from public.nutrition_plan_versions$$,$$values ('borrador',1)$$,
 'La primera versión nace en borrador, número 1');
select throws_ok($$insert into public.nutrition_plan_versions (organization_id,patient_id,plan_id,plan_date,status)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','72000000-0000-4000-8000-0000000000a1','2026-12-02','entregado')$$,
 '42501',null,'El alta no acepta estado del cliente');
select throws_ok($$insert into public.nutrition_plan_versions (organization_id,patient_id,plan_id,plan_date,external_pdf_document_id)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','72000000-0000-4000-8000-0000000000a1','2026-12-02','72000000-0000-4000-8000-0000000000d3')$$,
 '23514',null,'El PDF externo debe ser de tipo plan');
select throws_ok($$insert into public.nutrition_plan_versions (organization_id,patient_id,plan_id,plan_date,energy_kcal_day)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','72000000-0000-4000-8000-0000000000a1','2026-12-02',-5)$$,
 '23514',null,'Rechaza calorías negativas');

select throws_ok($$update public.nutrition_plan_versions set status='aprobado'$$,'42501',null,'No se cambia el estado por UPDATE');
select throws_ok($$update public.nutrition_plan_versions set delivered_document_id='72000000-0000-4000-8000-0000000000d1'$$,
 '42501',null,'No se escriben las columnas de entrega');
select lives_ok($$update public.nutrition_plan_versions set objective='Mantenimiento',indications='Indicaciones sintéticas'$$,
 'Se edita el contenido del borrador');
select lives_ok($$update public.nutrition_plan_versions set external_pdf_document_id='72000000-0000-4000-8000-0000000000d1'$$,
 'Se asocia el PDF externo');

select throws_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','aprobado')$$,
 '23514',null,'No se aprueba un borrador sin pasar por revisión');
select throws_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','entregado')$$,
 '22023',null,'La entrega no pasa por cambiar_estado_plan');
select lives_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','pendiente_revision')$$,'Pasa a revisión');
select lives_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','borrador')$$,'Vuelve a borrador');
select lives_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','pendiente_revision')$$,'Vuelve a revisión');
select lives_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','aprobado')$$,'Se aprueba');
select ok((select approved_at is not null and approved_by = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b' from public.nutrition_plan_versions),
 'Registra quién y cuándo aprobó');
select throws_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','borrador')$$,
 '23514',null,'Una versión aprobada no vuelve a borrador');
select throws_ok($$select public.marcar_plan_entregado('72000000-0000-4000-8000-0000000000b1','72000000-0000-4000-8000-0000000000d3')$$,
 '23514',null,'Solo se entrega un documento de tipo plan');

select lives_ok($$select public.marcar_plan_entregado('72000000-0000-4000-8000-0000000000b1','72000000-0000-4000-8000-0000000000d1')$$,
 'Se marca como entregado');
select results_eq($$select status,delivered_document_id from public.nutrition_plan_versions$$,
 $$values ('entregado','72000000-0000-4000-8000-0000000000d1'::uuid)$$,'Queda entregado con su PDF');
select ok((select delivered_at is not null from public.documents where id='72000000-0000-4000-8000-0000000000d1'),
 'El PDF queda marcado como entregado');
update public.nutrition_plan_versions set objective='Cambio tardío' where id='72000000-0000-4000-8000-0000000000b1';
select is((select objective from public.nutrition_plan_versions where id='72000000-0000-4000-8000-0000000000b1'),'Mantenimiento',
 'Una versión entregada no se edita (RLS)');
select is((select count(*) from public.documents where id='72000000-0000-4000-8000-0000000000d1' and archived_at is null),1::bigint,
 'El PDF existe');
update public.documents set archived_at=now(), title='Cambio' where id='72000000-0000-4000-8000-0000000000d1';
select is((select title from public.documents where id='72000000-0000-4000-8000-0000000000d1'),'Plan v1','El PDF entregado no se archiva ni se edita');
select throws_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','archivado')$$,
 '23514',null,'Una versión entregada no se archiva');

-- Versión 2: reemplaza a la entregada.
insert into public.nutrition_plan_versions (id,organization_id,patient_id,plan_id,plan_date,objective)
values ('72000000-0000-4000-8000-0000000000b2','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','72000000-0000-4000-8000-0000000000a1','2026-12-10','Ajuste');
select is((select version_number from public.nutrition_plan_versions where id='72000000-0000-4000-8000-0000000000b2'),2,
 'La versión siguiente es la 2');
select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b2','pendiente_revision');
select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b2','aprobado');
select throws_ok($$select public.marcar_plan_entregado('72000000-0000-4000-8000-0000000000b2','72000000-0000-4000-8000-0000000000d1')$$,
 '23514',null,'No reutiliza un PDF ya entregado');
select lives_ok($$select public.marcar_plan_entregado('72000000-0000-4000-8000-0000000000b2','72000000-0000-4000-8000-0000000000d2')$$,
 'Entrega la versión 2');
select results_eq($$select version_number,status,replaced_by_version_id from public.nutrition_plan_versions order by version_number$$,
 $$values (1,'reemplazado','72000000-0000-4000-8000-0000000000b2'::uuid),(2,'entregado',null::uuid)$$,
 'La anterior queda reemplazada y apunta a la nueva');
select is((select count(*) from public.nutrition_plan_versions where status='entregado'),1::bigint,'Una sola versión entregada vigente');
select throws_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b1','archivado')$$,
 '23514',null,'Una versión reemplazada tampoco se archiva');

reset role;
select is((select count(*) from public.audit_logs where table_name='nutrition_plan_versions' and action='deliver'),3::bigint,
 'Audita las entregas y el reemplazo');
select throws_ok($$update public.nutrition_plan_versions set objective='Directo' where id='72000000-0000-4000-8000-0000000000b2'$$,
 '23514',null,'Ni el dueño de la tabla edita una versión entregada');

set local role authenticated;
set local request.jwt.claim.sub = '72000000-0000-4000-8000-000000000001';
select is((select count(*) from public.nutrition_plans),0::bigint,'Administrativa no lee planes');
select is((select count(*) from public.nutrition_plan_versions),0::bigint,'Administrativa no lee versiones');
select throws_ok($$select public.cambiar_estado_plan('72000000-0000-4000-8000-0000000000b2','archivado')$$,
 '42501',null,'Administrativa no cambia estados');
select throws_ok($$insert into public.nutrition_plans (organization_id,patient_id,title)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Intento')$$,
 '42501',null,'Administrativa no crea planes');

set local request.jwt.claim.sub = '72000000-0000-4000-8000-000000000002';
select is((select count(*) from public.nutrition_plan_versions),0::bigint,'Otra organización no lee versiones');
select throws_ok($$select public.marcar_plan_entregado('72000000-0000-4000-8000-0000000000b2','72000000-0000-4000-8000-0000000000d2')$$,
 '42501',null,'Otra organización no entrega planes');
select * from finish();
rollback;
