begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';

insert into public.anthropometry_assessments (id,organization_id,patient_id,assessed_on)
values ('42000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328',
 'e4fa956e-df74-4fbf-b1ec-4dad42d5b001','2026-12-02');

insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,final_value,selection_procedure)
select a.organization_id,a.patient_id,a.id,s.site,s.v,'manual'
from public.anthropometry_assessments a, (values
 ('peso',80),('talla',180),('perimetro_cintura_minima',80),('perimetro_cadera_maxima',100),
 ('pliegue_triceps',10),('pliegue_subescapular',12),('pliegue_supraespinal',14),
 ('pliegue_abdominal',16),('pliegue_muslo_anterior',18),('pliegue_pantorrilla_medial',20)) as s(site,v);

select is((select round(bmi,1) from public.anthropometry_assessments),24.7,'IMC del caso base');
select is((select round(waist_hip_ratio,2) from public.anthropometry_assessments),0.80,'ICC del caso base');
select is((select sum_6_skinfolds_mm from public.anthropometry_assessments),90::numeric,'Σ6 = 90');
select is((select sum_8_skinfolds_mm from public.anthropometry_assessments),null,'Sin bíceps ni cresta, Σ8 es NULL');

insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,final_value,selection_procedure)
select organization_id,patient_id,id,'pliegue_biceps',8,'manual' from public.anthropometry_assessments;
select is((select sum_8_skinfolds_mm from public.anthropometry_assessments),null,'Falta la cresta: Σ8 sigue NULL');
insert into public.anthropometry_measurements (organization_id,patient_id,assessment_id,site,final_value,selection_procedure)
select organization_id,patient_id,id,'pliegue_cresta_iliaca',15,'manual' from public.anthropometry_assessments;
select is((select sum_8_skinfolds_mm from public.anthropometry_assessments),113::numeric,'Σ8 = 113');

update public.anthropometry_measurements set final_value = null where site = 'pliegue_abdominal';
select is((select sum_6_skinfolds_mm from public.anthropometry_assessments),null,'Sin un pliegue de Σ6, Σ6 es NULL');
select is((select sum_8_skinfolds_mm from public.anthropometry_assessments),null,'Y Σ8 también');

select * from finish();
rollback;
