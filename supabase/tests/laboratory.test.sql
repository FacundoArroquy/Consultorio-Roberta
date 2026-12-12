begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('61000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t61@example.test'),
       ('61000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t61@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T6.1', id from auth.users where id in (
 '61000000-0000-4000-8000-000000000001','61000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('61000000-0000-4000-8000-000000000003','Otra organización sintética','61000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','61000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('61000000-0000-4000-8000-000000000003','61000000-0000-4000-8000-000000000002','admin','61000000-0000-4000-8000-000000000002');

select is((select count(*) from public.laboratory_analytes where organization_id='61000000-0000-4000-8000-000000000003'),
 (select count(*) from public.laboratory_analytes where organization_id='212a2983-fe35-47ff-8cdc-bb7b69200328'),
 'Una organización nueva recibe el mismo catálogo inicial');
select ok((select count(*) from public.laboratory_analytes where organization_id='212a2983-fe35-47ff-8cdc-bb7b69200328') >= 50,
 'El catálogo inicial tiene los analitos esperados');
select is((select count(*) from public.laboratory_analytes where is_derived),0::bigint,'Sin derivados hasta T6.4');

set local role anon;
select throws_ok('select * from public.laboratory_studies','42501',null,'Sin acceso anónimo a estudios');
select throws_ok('select * from public.laboratory_analytes','42501',null,'Sin acceso anónimo al catálogo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';

insert into public.laboratory_studies (id,organization_id,patient_id,extracted_on,reported_on,laboratory_name)
values ('61000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-11-20','2026-11-22','Laboratorio sintético');
select throws_ok($$insert into public.laboratory_studies (organization_id,patient_id,extracted_on,reported_on)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-11-20','2026-11-19')$$,
 '23514',null,'El informe no es anterior a la extracción');

create temp table analyte as select
 (select id from public.laboratory_analytes where code='glucemia' and organization_id='212a2983-fe35-47ff-8cdc-bb7b69200328') as glucose,
 (select id from public.laboratory_analytes where code='antiendomisio_iga' and organization_id='212a2983-fe35-47ff-8cdc-bb7b69200328') as ema,
 (select id from public.laboratory_analytes where code='glucemia' and organization_id='61000000-0000-4000-8000-000000000003') as foreign_glucose;
grant select on analyte to authenticated;

insert into public.laboratory_results (organization_id,patient_id,study_id,analyte_id,numeric_value,unit,reference_low,reference_high)
select '212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','61000000-0000-4000-8000-0000000000a1',glucose,92.5,'mg/dL',70,100
from analyte;
select is((select numeric_value from public.laboratory_results),92.5::numeric,'Guarda el valor tal como se informó');
select is((select origin from public.laboratory_results),'informado','El origen es informado');
insert into public.laboratory_results (organization_id,patient_id,study_id,analyte_id,qualitative_value)
select '212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','61000000-0000-4000-8000-0000000000a1',ema,'Negativo'
from analyte;
select is((select count(*) from public.laboratory_results),2::bigint,'Guarda resultados numéricos y cualitativos');

select throws_ok($$insert into public.laboratory_results (organization_id,patient_id,study_id,analyte_id,numeric_value,unit)
 select '212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','61000000-0000-4000-8000-0000000000a1',glucose,90,'mg/dL' from analyte$$,
 '23505',null,'Un analito por estudio');
select throws_ok($$update public.laboratory_results set qualitative_value='Positivo' where numeric_value is not null$$,
 '23514',null,'No acepta valor numérico y cualitativo a la vez');
select throws_ok($$update public.laboratory_results set unit=null where numeric_value is not null$$,
 '23514',null,'El valor numérico exige unidad');
select throws_ok($$update public.laboratory_results set numeric_value=-1 where numeric_value is not null$$,
 '23514',null,'Rechaza valores negativos');
select throws_ok($$update public.laboratory_results set comparator='=' where numeric_value is not null$$,
 '23514',null,'El operador es < o >');
select lives_ok($$update public.laboratory_results set comparator='<',numeric_value=2 where numeric_value is not null$$,
 'Acepta resultados informados con < o >');
select throws_ok($$update public.laboratory_results set comparator='<' where qualitative_value is not null$$,
 '23514',null,'El operador solo aplica a valores numéricos');
select throws_ok($$update public.laboratory_results set reference_low=200 where numeric_value is not null$$,
 '23514',null,'Límite inferior no supera al superior');
select throws_ok($$insert into public.laboratory_results (organization_id,patient_id,study_id,analyte_id,numeric_value,unit)
 select '212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','61000000-0000-4000-8000-0000000000a1',ema,1,'U/mL' from analyte$$,
 '23514',null,'Un analito cualitativo no acepta valor numérico');
select throws_ok($$insert into public.laboratory_results (organization_id,patient_id,study_id,analyte_id,numeric_value,unit)
 select '212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','61000000-0000-4000-8000-0000000000a1',foreign_glucose,90,'mg/dL' from analyte$$,
 '23503',null,'No usa analitos de otra organización');
select throws_ok($$insert into public.laboratory_results (organization_id,patient_id,study_id,analyte_id,numeric_value,unit,origin)
 select '212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','61000000-0000-4000-8000-0000000000a1',glucose,90,'mg/dL','calculado' from analyte$$,
 '42501',null,'Los resultados calculados quedan bloqueados');

select lives_ok($$insert into public.laboratory_analytes (organization_id,code,name,result_kind,default_unit,is_custom)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','analito_propio','Analito propio','numerico','mg/dL',true)$$,
 'Permite un analito personalizado');
select throws_ok($$insert into public.laboratory_analytes (organization_id,code,name,result_kind,is_custom)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','falso_base','Falso del catálogo','numerico',false)$$,
 '42501',null,'No agrega analitos al catálogo base');
select throws_ok($$update public.laboratory_analytes set name='Otro nombre'$$,'42501',null,'No edita el catálogo');
select throws_ok($$insert into public.laboratory_analytes (organization_id,code,name,result_kind,is_custom)
 values ('61000000-0000-4000-8000-000000000003','ajeno','Ajeno','numerico',true)$$,
 '42501',null,'No crea analitos en otra organización');

reset role;
select is((select count(*) from public.audit_logs where table_name='laboratory_results' and action='insert'),2::bigint,'Audita los resultados');
select is((select count(*) from public.audit_logs where table_name='laboratory_studies' and action='insert'),1::bigint,'Audita el estudio');
select is((select count(*) from public.audit_logs where table_name='laboratory_analytes'),1::bigint,'Audita solo los analitos personalizados');

set local role authenticated;
set local request.jwt.claim.sub = '61000000-0000-4000-8000-000000000001';
select is((select count(*) from public.laboratory_studies),0::bigint,'Administrativa no lee estudios');
select is((select count(*) from public.laboratory_results),0::bigint,'Administrativa no lee resultados');
select is((select count(*) from public.laboratory_analytes),0::bigint,'Administrativa no lee el catálogo');
select throws_ok($$insert into public.laboratory_studies (organization_id,patient_id,extracted_on)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-11-20')$$,
 '42501',null,'Administrativa no crea estudios');

set local request.jwt.claim.sub = '61000000-0000-4000-8000-000000000002';
select is((select count(*) from public.laboratory_studies),0::bigint,'Otra organización no lee estudios');
select is((select count(*) from public.laboratory_results),0::bigint,'Otra organización no lee resultados');
select is((select count(*) from public.laboratory_analytes where organization_id='212a2983-fe35-47ff-8cdc-bb7b69200328'),0::bigint,
 'Otra organización no lee el catálogo ajeno');
select throws_ok($$insert into public.laboratory_studies (organization_id,patient_id,extracted_on)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-11-20')$$,
 '42501',null,'Otra organización no crea estudios');
select * from finish();
rollback;
