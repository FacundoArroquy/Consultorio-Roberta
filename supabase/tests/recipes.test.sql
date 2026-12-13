begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('85000000-0000-4000-8000-000000000001','authenticated','authenticated','secretaria-t85@example.test'),
 ('85000000-0000-4000-8000-000000000002','authenticated','authenticated','otra-t85@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T8.5',id from auth.users where id::text like '85000000-%';
insert into public.organizations (id,name,created_by)
values ('85000000-0000-4000-8000-000000000003','Otra organización sintética','85000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('212a2983-fe35-47ff-8cdc-bb7b69200328','85000000-0000-4000-8000-000000000001','administrativo','b6d789f5-8684-4e9c-971f-fce3f4a11a1b'),
 ('85000000-0000-4000-8000-000000000003','85000000-0000-4000-8000-000000000002','admin','85000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.recipes','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.recipes (id,organization_id,name,servings,allergens)
values ('85000000-0000-4000-8000-0000000000a1','212a2983-fe35-47ff-8cdc-bb7b69200328','Budín de avena',8,'{gluten}');
select is((select recipe_scope from public.recipes),'clinico','Una receta nueva es clínica por defecto');
select throws_ok($$insert into public.recipes (organization_id,name,recipe_scope) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','X','otro')$$,
 '23514',null,'Solo clínica o comercial');
select throws_ok($$insert into public.recipes (organization_id,name,energy_kcal_per_serving) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Sin fuente',120)$$,
 '23514',null,'Los datos nutricionales exigen fuente y validación');
select throws_ok($$insert into public.recipes (organization_id,name,nutrition_validated,nutrition_source) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Validada vacía',true,'Tabla')$$,
 '23514',null,'No se declara validación sin datos');
select lives_ok($$insert into public.recipes (organization_id,name,energy_kcal_per_serving,protein_g_per_serving,nutrition_source,nutrition_validated)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Con datos',150,6,'Cálculo con tabla de composición de alimentos',true)$$,'Acepta datos con fuente');
select throws_ok($$insert into public.recipes (organization_id,name,photo_paths) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Foto ajena','{85000000-0000-4000-8000-000000000003/recipes/a.jpg}')$$,
 '23514',null,'Las fotos deben ser de la organización');
select throws_ok($$insert into public.recipes (organization_id,name,servings) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Cero',0)$$,
 '23514',null,'Las porciones deben ser positivas');

select is(public.guardar_ingredientes_receta('85000000-0000-4000-8000-0000000000a1',
 '[{"name":"Avena","quantity":"200","unit":"g"},{"name":"Huevo","quantity":"2","unit":"unidad"},{"name":"Canela"}]'),3,'Guarda la lista de ingredientes');
select is(public.guardar_ingredientes_receta('85000000-0000-4000-8000-0000000000a1','[{"name":"Avena","quantity":"100","unit":"g"}]'),1,'Reemplaza la lista');
select is((select count(*) from public.recipe_ingredients),1::bigint,'Quedó solo la lista nueva');
select throws_ok($$select public.guardar_ingredientes_receta('85000000-0000-4000-8000-0000000000a1','[{"name":"Sal","quantity":"5"}]')$$,
 '23514',null,'Una cantidad exige unidad');
select throws_ok($$select public.guardar_ingredientes_receta('85000000-0000-4000-8000-0000000000a1','{}')$$,'22023',null,'Rechaza una lista mal formada');
select throws_ok($$insert into public.recipe_ingredients (organization_id,recipe_id,position,ingredient_name)
 values ('212a2983-fe35-47ff-8cdc-bb7b69200328','85000000-0000-4000-8000-0000000000a1',9,'Directo')$$,'42501',null,'Sin escritura directa de ingredientes');

update public.recipes set archived_at=now() where id='85000000-0000-4000-8000-0000000000a1';
select throws_ok($$select public.guardar_ingredientes_receta('85000000-0000-4000-8000-0000000000a1','[]')$$,'42501',null,'Una receta archivada no se modifica');

reset role;
select cmp_ok((select count(*) from public.audit_logs where table_name='recipes'),'>=',3::bigint,'Audita las recetas');

set local role authenticated;
set local request.jwt.claim.sub = '85000000-0000-4000-8000-000000000001';
select is((select count(*) from public.recipes),0::bigint,'Administrativa no ve recetas');
select is((select count(*) from public.recipe_ingredients),0::bigint,'Administrativa no ve ingredientes');
select throws_ok($$insert into public.recipes (organization_id,name) values ('212a2983-fe35-47ff-8cdc-bb7b69200328','Intento')$$,'42501',null,'Administrativa no crea recetas');

set local request.jwt.claim.sub = '85000000-0000-4000-8000-000000000002';
select is((select count(*) from public.recipes),0::bigint,'Otra organización no ve recetas');
select throws_ok($$select public.guardar_ingredientes_receta('85000000-0000-4000-8000-0000000000a1','[]')$$,'42501',null,'Otra organización no edita ingredientes');
select * from finish();
rollback;
