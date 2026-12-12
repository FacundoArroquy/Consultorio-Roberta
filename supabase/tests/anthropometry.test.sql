begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email)
values ('41000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'secretaria-t41@example.test'),
       ('41000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'otra-t41@example.test');
insert into public.profiles (id, full_name, created_by)
select id, 'Perfil sintético T4.1', id from auth.users where id in (
 '41000000-0000-4000-8000-000000000001','41000000-0000-4000-8000-000000000002');
insert into public.organizations (id, name, created_by)
values ('41000000-0000-4000-8000-000000000003','Otra organización sintética','41000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','41000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('41000000-0000-4000-8000-000000000003','41000000-0000-4000-8000-000000000002','admin','41000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';

select throws_ok($$insert into public.anthropometry_assessments (organization_id,patient_id,assessed_on,status)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-12-01','finalizada')$$,
 '42501',null,'El alta no acepta estado ni cierre del cliente');
insert into public.anthropometry_assessments (id,organization_id,patient_id,assessed_on,evaluation_number,
 measurer_name,activity_level)
values ('41000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-12-01',1,'Medidora sintética','C');
select is((select status from public.anthropometry_assessments),'borrador','El alta queda en borrador');
select ok((select finalized_at is null and bmi is null from public.anthropometry_assessments),
 'El alta deja vacíos cierre y derivados');

insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,value_1,value_2,value_3,final_value,selection_procedure)
select organization_id,patient_id,id,s.site,s.v,s.v+0.2,null,s.v+0.1,'manual'
from public.anthropometry_assessments,
 (values ('peso',72.35),('pliegue_triceps',12.5),('perimetro_cintura_minima',78),('diametro_femur_biepicondilar',9.4)) as s(site,v);
select is((select count(*) from public.anthropometry_measurements),4::bigint,'Guarda mediciones por sitio');
select results_eq($$select site,measurement_kind,unit from public.anthropometry_measurements order by site$$,
 $$values ('diametro_femur_biepicondilar','diametro','cm'),('perimetro_cintura_minima','perimetro','cm'),
   ('peso','basica','kg'),('pliegue_triceps','pliegue','mm')$$,'Tipo y unidad se derivan del sitio');
select throws_ok($$insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,value_1)
 select organization_id,patient_id,id,'peso',70 from public.anthropometry_assessments$$,
 '23505',null,'Un sitio por evaluación');
select throws_ok($$insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,value_1)
 select organization_id,patient_id,id,'pliegue_inventado',5 from public.anthropometry_assessments$$,
 '23514',null,'Rechaza sitio fuera del catálogo');
select throws_ok($$update public.anthropometry_measurements set value_1=0 where site='peso'$$,'23514',null,'Rechaza valor cero');
select throws_ok($$update public.anthropometry_measurements set value_2=-1 where site='peso'$$,'23514',null,'Rechaza valor negativo');
select throws_ok($$update public.anthropometry_measurements set selection_procedure='media' where site='peso'$$,
 '23514',null,'Solo selección manual hasta validar el protocolo');
select throws_ok($$update public.anthropometry_measurements set measurement_kind='pliegue' where site='peso'$$,
 '428C9',null,'El tipo es derivado y no se escribe');
select throws_ok($$update public.anthropometry_assessments set activity_level='Z'$$,'23514',null,'Rechaza actividad fuera de A-E');
select throws_ok($$update public.anthropometry_assessments set bmi=20$$,'42501',null,'Los derivados no se escriben desde el cliente');
select throws_ok($$update public.anthropometry_assessments set status='finalizada'$$,'42501',null,'No se finaliza por UPDATE');

insert into public.anthropometry_results (organization_id,patient_id,assessment_id,result_type,value,unit,origin,method_name,method_version,source)
select organization_id,patient_id,id,'masa_adiposa',18.4,'kg','externo','Método externo sintético','1','Informe sintético'
from public.anthropometry_assessments;
insert into public.anthropometry_results (organization_id,patient_id,assessment_id,result_type,value,unit,origin,method_name,method_version)
select organization_id,patient_id,id,'masa_grasa',14.1,'kg','externo','Método externo sintético','1'
from public.anthropometry_assessments;
select is((select count(*) from public.anthropometry_results),2::bigint,'Masa adiposa y masa grasa son resultados distintos');
select throws_ok($$insert into public.anthropometry_results (organization_id,patient_id,assessment_id,result_type,value,unit,origin,method_name,method_version)
 select organization_id,patient_id,id,'masa_adiposa',19,'kg','externo','Método externo sintético','1' from public.anthropometry_assessments$$,
 '23505',null,'No duplica el mismo resultado con el mismo método y versión');
select throws_ok($$insert into public.anthropometry_results (organization_id,patient_id,assessment_id,result_type,value,unit,origin,method_version)
 select organization_id,patient_id,id,'masa_osea',9,'kg','externo','1' from public.anthropometry_assessments$$,
 '23514',null,'El resultado externo exige método');
select throws_ok($$insert into public.anthropometry_results (organization_id,patient_id,assessment_id,result_type,value,unit,origin,calculation_method_id,method_version)
 select organization_id,patient_id,id,'masa_osea',9,'kg','interno','41000000-0000-4000-8000-0000000000b1','1' from public.anthropometry_assessments$$,
 '42501',null,'Sin métodos aprobados no se cargan resultados internos');
select throws_ok($$insert into public.anthropometry_results (organization_id,patient_id,assessment_id,result_type,value,unit,origin,method_name,method_version)
 select organization_id,patient_id,id,'masa_osea',9,'cm','externo','Método externo sintético','1' from public.anthropometry_assessments$$,
 '23514',null,'Rechaza unidad incompatible');
select throws_ok($$insert into public.anthropometry_results (organization_id,patient_id,assessment_id,result_type,value,unit,origin,method_name,method_version)
 select organization_id,patient_id,id,'perimetro_corregido',30,'cm','externo','Método externo sintético','1' from public.anthropometry_assessments$$,
 '23514',null,'El perímetro corregido exige sitio');
select throws_ok($$update public.anthropometry_results set value=0$$,'23514',null,'Rechaza resultado cero');

select is((select count(*) from public.audit_logs where table_name like 'anthropometry\_%' and action='insert'),7::bigint,
 'Audita las altas de las tres tablas');

select is(public.finalizar_antropometria('41000000-0000-4000-8000-0000000000a1'),'41000000-0000-4000-8000-0000000000a1'::uuid,'Finaliza la evaluación');
select is((select status from public.anthropometry_assessments),'finalizada','Queda finalizada');
select is((select count(*) from public.audit_logs where table_name='anthropometry_assessments' and action='finalize'),1::bigint,'Audita el cierre');
update public.anthropometry_assessments set observations='Cambio';
select is((select observations from public.anthropometry_assessments),null,'Evaluación finalizada en solo lectura');
select throws_ok($$update public.anthropometry_measurements set value_1=60 where site='peso'$$,'23514',null,'Mediciones finalizadas en solo lectura');
select throws_ok($$insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,value_1)
 select organization_id,patient_id,id,'talla',170 from public.anthropometry_assessments$$,'23514',null,'No agrega mediciones a una evaluación finalizada');
select throws_ok($$update public.anthropometry_results set observations='Cambio'$$,'23514',null,'Resultados finalizados en solo lectura');

set local request.jwt.claim.sub = '41000000-0000-4000-8000-000000000001';
select is((select count(*) from public.anthropometry_assessments),0::bigint,'Administrativo no lee evaluaciones');
select is((select count(*) from public.anthropometry_measurements),0::bigint,'Administrativo no lee mediciones');
select is((select count(*) from public.anthropometry_results),0::bigint,'Administrativo no lee resultados');
select throws_ok($$insert into public.anthropometry_assessments (organization_id,patient_id,assessed_on)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-12-02')$$,
 '42501',null,'Administrativo no crea evaluaciones');

set local request.jwt.claim.sub = '41000000-0000-4000-8000-000000000002';
select is((select count(*) from public.anthropometry_assessments),0::bigint,'Otra organización no lee evaluaciones');
select is((select count(*) from public.anthropometry_measurements),0::bigint,'Otra organización no lee mediciones');
select is((select count(*) from public.anthropometry_results),0::bigint,'Otra organización no lee resultados');
select throws_ok($$insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,value_1)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','41000000-0000-4000-8000-0000000000a1','talla',170)$$,
 '23514',null,'Otra organización no escribe mediciones');
select throws_ok($$select public.finalizar_antropometria('41000000-0000-4000-8000-0000000000a1')$$,
 '42501',null,'Otra organización no finaliza evaluaciones');

reset role;
set local role anon;
select throws_ok($$select count(*) from public.anthropometry_assessments$$,'42501',null,'Anónimo sin acceso a evaluaciones');
select throws_ok($$select count(*) from public.anthropometry_measurements$$,'42501',null,'Anónimo sin acceso a mediciones');
select throws_ok($$select count(*) from public.anthropometry_results$$,'42501',null,'Anónimo sin acceso a resultados');
select throws_ok($$select public.finalizar_antropometria('41000000-0000-4000-8000-0000000000a1')$$,'42501',null,'Anónimo no finaliza');

select * from finish();
rollback;
