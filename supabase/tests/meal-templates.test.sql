begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('83000000-0000-4000-8000-000000000001','authenticated','authenticated','secretaria-t83@example.test'),
 ('83000000-0000-4000-8000-000000000002','authenticated','authenticated','otra-t83@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T8.3',id from auth.users where id::text like '83000000-%';
insert into public.organizations (id,name,created_by)
values ('83000000-0000-4000-8000-000000000003','Otra organización sintética','83000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','83000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('83000000-0000-4000-8000-000000000003','83000000-0000-4000-8000-000000000002','admin','83000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.meal_templates','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.meal_templates (id,organization_id,name,objective,energy_kcal_day,tags)
values ('83000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328','Plan celíaco 1800','Sin TACC',1800,'{celiaquia,sin-tacc}');
select is((select version_number from public.meal_templates),1,'Un plan base nuevo es versión 1');
insert into public.meal_templates (id,organization_id,parent_template_id,name)
values ('83000000-0000-4000-8000-0000000000a2','212a2983-fe35-47ff-8cdc-bb7b69200328','83000000-0000-4000-8000-0000000000a1','Plan celíaco 1800 v2');
select is((select version_number from public.meal_templates where id='83000000-0000-4000-8000-0000000000a2'),2,'La versión derivada suma uno');
select throws_ok($$insert into public.meal_templates (organization_id,name) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','  ')$$,
 '23514',null,'Rechaza nombre vacío');
select throws_ok($$insert into public.meal_templates (organization_id,name,energy_kcal_day) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Negativo',-1)$$,
 '23514',null,'Rechaza calorías negativas');
select throws_ok($$insert into public.meal_templates (organization_id,name,storage_path)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Ruta ajena','83000000-0000-4000-8000-000000000003/meal_templates/x.pdf')$$,
 '23514',null,'La ruta del archivo debe ser de la organización');
select throws_ok($$insert into public.meal_templates (organization_id,name,version_number) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Forzada',9)$$,
 '42501',null,'La versión no se escribe desde el cliente');
select lives_ok($$update public.meal_templates set category='Celiaquía' where id='83000000-0000-4000-8000-0000000000a1'$$,'Se edita un plan base');
select lives_ok($$update public.meal_templates set archived_at=now() where id='83000000-0000-4000-8000-0000000000a2'$$,'Se archiva');
select ok(private.org_resource_org('212a2983-fe35-47ff-8cdc-bb7b69200328/meal_templates/83000000-0000-4000-8000-0000000000b1.pdf') is not null,'Ruta de recurso válida');
select ok(private.org_resource_org('212a2983-fe35-47ff-8cdc-bb7b69200328/otro/x.pdf') is null,'Ruta de recurso inválida');

-- Un plan de paciente puede partir de un plan base.
insert into public.nutrition_plans (id,organization_id,patient_id,title)
values ('83000000-0000-4000-8000-0000000000c1','212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Plan para paciente');
select lives_ok($$insert into public.nutrition_plan_versions (organization_id,patient_id,plan_id,plan_date,meal_template_id)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','83000000-0000-4000-8000-0000000000c1','2026-12-13','83000000-0000-4000-8000-0000000000a1')$$,
 'Una versión de plan referencia el plan base');

insert into storage.objects (bucket_id,name) values ('org-resources','212a2983-fe35-47ff-8cdc-bb7b69200328/meal_templates/83000000-0000-4000-8000-0000000000b1.pdf');
select is((select count(*) from storage.objects where bucket_id='org-resources'),1::bigint,'La profesional sube y lee archivos de recursos');

reset role;
select cmp_ok((select count(*) from public.audit_logs where table_name='meal_templates'),'>=',3::bigint,'Audita los planes base');

set local role authenticated;
set local request.jwt.claim.sub = '83000000-0000-4000-8000-000000000001';
select is((select count(*) from public.meal_templates),0::bigint,'Administrativa no ve planes base');
select is((select count(*) from storage.objects where bucket_id='org-resources'),0::bigint,'Administrativa no lee archivos de recursos');
select throws_ok($$insert into public.meal_templates (organization_id,name) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Intento')$$,
 '42501',null,'Administrativa no crea planes base');

set local request.jwt.claim.sub = '83000000-0000-4000-8000-000000000002';
select is((select count(*) from public.meal_templates),0::bigint,'Otra organización no ve planes base');
select is((select count(*) from storage.objects where bucket_id='org-resources'),0::bigint,'Otra organización no lee los archivos');
select throws_ok($$insert into storage.objects (bucket_id,name) values ('org-resources','212a2983-fe35-47ff-8cdc-bb7b69200328/meal_templates/83000000-0000-4000-8000-0000000000b2.pdf')$$,
 '42501',null,'Otra organización no sube a una ruta ajena');
select * from finish();
rollback;
