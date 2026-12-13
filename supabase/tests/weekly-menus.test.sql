begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('84000000-0000-4000-8000-000000000001','authenticated','authenticated','secretaria-t84@example.test'),
 ('84000000-0000-4000-8000-000000000002','authenticated','authenticated','otra-t84@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T8.4',id from auth.users where id::text like '84000000-%';
insert into public.organizations (id,name,created_by)
values ('84000000-0000-4000-8000-000000000003','Otra organización sintética','84000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','84000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('84000000-0000-4000-8000-000000000003','84000000-0000-4000-8000-000000000002','admin','84000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.weekly_menus','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.weekly_menus (id,organization_id,name,hide_quantities,tags)
values ('84000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328','Menú complementario',true,'{semana}');
select is((select hide_quantities from public.weekly_menus),true,'Guarda el menú sin cantidades visibles');
select throws_ok($$insert into public.weekly_menus (organization_id,name) values ('212a2983-fe35-47ff-8cdc-bb7b69200328',' ')$$,
 '23514',null,'Rechaza nombre vacío');
insert into public.weekly_menu_items (organization_id,weekly_menu_id,day_of_week,meal_type,preparation)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','84000000-0000-4000-8000-0000000000a1',1,'desayuno','Tostadas con queso');
select throws_ok($$insert into public.weekly_menu_items (organization_id,weekly_menu_id,day_of_week,meal_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','84000000-0000-4000-8000-0000000000a1',1,'desayuno')$$,
 '23505',null,'Una sola celda por día y comida');
select throws_ok($$insert into public.weekly_menu_items (organization_id,weekly_menu_id,day_of_week,meal_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','84000000-0000-4000-8000-0000000000a1',8,'cena')$$,
 '23514',null,'El día va de 1 a 7');
select throws_ok($$insert into public.weekly_menu_items (organization_id,weekly_menu_id,day_of_week,meal_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','84000000-0000-4000-8000-0000000000a1',2,'brunch')$$,
 '23514',null,'Tipo de comida inválido');
select lives_ok($$update public.weekly_menu_items set ingredients='Pan, queso' where day_of_week=1$$,'Se edita una celda');
select throws_ok($$update public.weekly_menu_items set day_of_week=3$$,'42501',null,'No se mueve una celda');

insert into public.nutrition_plans (id,organization_id,patient_id,title)
values ('84000000-0000-4000-8000-0000000000c1','212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','Plan con menú');
select lives_ok($$insert into public.nutrition_plan_versions (organization_id,patient_id,plan_id,plan_date,weekly_menu_id)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001','84000000-0000-4000-8000-0000000000c1','2026-12-13','84000000-0000-4000-8000-0000000000a1')$$,
 'Un plan de paciente referencia el menú');

update public.weekly_menus set archived_at=now();
select throws_ok($$insert into public.weekly_menu_items (organization_id,weekly_menu_id,day_of_week,meal_type)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','84000000-0000-4000-8000-0000000000a1',3,'cena')$$,
 '42501',null,'Un menú archivado no admite celdas nuevas');
delete from public.weekly_menu_items;
select is((select count(*) from public.weekly_menu_items),1::bigint,'Un menú archivado no permite borrar celdas');

reset role;
select cmp_ok((select count(*) from public.audit_logs where table_name='weekly_menus'),'>=',2::bigint,'Audita los menús');

set local role authenticated;
set local request.jwt.claim.sub = '84000000-0000-4000-8000-000000000001';
select is((select count(*) from public.weekly_menus),0::bigint,'Administrativa no ve menús');
select is((select count(*) from public.weekly_menu_items),0::bigint,'Administrativa no ve celdas');
select throws_ok($$insert into public.weekly_menus (organization_id,name) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Intento')$$,
 '42501',null,'Administrativa no crea menús');

set local request.jwt.claim.sub = '84000000-0000-4000-8000-000000000002';
select is((select count(*) from public.weekly_menus),0::bigint,'Otra organización no ve menús');
select is((select count(*) from public.weekly_menu_items),0::bigint,'Otra organización no ve celdas');
select * from finish();
rollback;
