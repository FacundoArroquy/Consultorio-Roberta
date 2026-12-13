begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('88000000-0000-4000-8000-000000000001','authenticated','authenticated','nutri-t51@example.test'),
 ('88000000-0000-4000-8000-000000000002','authenticated','authenticated','admin-t51@example.test'),
 ('88000000-0000-4000-8000-000000000004','authenticated','authenticated','secre-t51@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T5.1',id from auth.users where id::text like '88000000-%';
insert into public.organizations (id,name,created_by)
values ('88000000-0000-4000-8000-000000000003','Organización sintética T5.1','88000000-0000-4000-8000-000000000002');
insert into public.organization_members (organization_id,user_id,role,created_by) values
 ('88000000-0000-4000-8000-000000000003','88000000-0000-4000-8000-000000000002','admin','88000000-0000-4000-8000-000000000002'),
 ('88000000-0000-4000-8000-000000000003','88000000-0000-4000-8000-000000000001','nutricionista','88000000-0000-4000-8000-000000000002'),
 ('88000000-0000-4000-8000-000000000003','88000000-0000-4000-8000-000000000004','administrativo','88000000-0000-4000-8000-000000000002');

set local role anon;
select throws_ok('select * from public.calculation_methods','42501',null,'Sin acceso anónimo');

set local role authenticated;
set local request.jwt.claim.sub = '88000000-0000-4000-8000-000000000002';
insert into public.calculation_methods (id,organization_id,code,name,version,author,year)
values ('88000000-0000-4000-8000-0000000000a1','88000000-0000-4000-8000-000000000003','metodo_sintetico','Método sintético','1','Autora Sintética',2001);
select is((select status from public.calculation_methods),'pendiente','Un método nuevo nace pendiente');
select throws_ok($$insert into public.calculation_methods (organization_id,code,name,version,status)
 values ('88000000-0000-4000-8000-000000000003','x_aprobado','Forzado','1','aprobado')$$,'42501',null,'No se crea con un estado del cliente');
select throws_ok($$insert into public.calculation_methods (organization_id,code,name,version)
 values ('88000000-0000-4000-8000-000000000003','metodo_sintetico','Repetido','1')$$,'23505',null,'No repite código y versión');
select lives_ok($$insert into public.calculation_methods (organization_id,code,name,version)
 values ('88000000-0000-4000-8000-000000000003','metodo_sintetico','Método sintético','2')$$,'Una versión nueva es otra fila');
select throws_ok($$insert into public.calculation_methods (organization_id,code,name,version) values ('88000000-0000-4000-8000-000000000003','Código Inválido','X','1')$$,
 '23514',null,'El código tiene formato de identificador');
select throws_ok($$update public.calculation_methods set status='aprobado'$$,'42501',null,'No se aprueba por UPDATE');
select lives_ok($$update public.calculation_methods set restrictions='Solo adultos' where id='88000000-0000-4000-8000-0000000000a1'$$,'Se editan los datos mientras está pendiente');
select lives_ok($$select public.cambiar_estado_metodo('88000000-0000-4000-8000-0000000000a1','validacion')$$,'Pasa a validación');
select throws_ok($$select public.cambiar_estado_metodo('88000000-0000-4000-8000-0000000000a1','aprobado')$$,'22023',null,'Aprobar no es un cambio de estado común');
select lives_ok($$select public.aprobar_metodo('88000000-0000-4000-8000-0000000000a1')$$,'La administradora aprueba');
select ok((select approved_on is not null and approved_by='88000000-0000-4000-8000-000000000002' from public.calculation_methods where id='88000000-0000-4000-8000-0000000000a1'),
 'Registra quién y cuándo aprobó');
update public.calculation_methods set restrictions='Cambio tardío' where id='88000000-0000-4000-8000-0000000000a1';
select is((select restrictions from public.calculation_methods where id='88000000-0000-4000-8000-0000000000a1'),'Solo adultos','Un método aprobado es inmutable');
select throws_ok($$select public.aprobar_metodo('88000000-0000-4000-8000-0000000000a1')$$,'23514',null,'No se aprueba dos veces');
select lives_ok($$select public.cambiar_estado_metodo('88000000-0000-4000-8000-0000000000a1','obsoleto')$$,'Un método aprobado pasa a obsoleto');
select throws_ok($$select public.cambiar_estado_metodo('88000000-0000-4000-8000-0000000000a1','pendiente')$$,'23514',null,'Un obsoleto no vuelve atrás');

reset role;
select cmp_ok((select count(*) from public.audit_logs where table_name='calculation_methods' and action='approve_method'),'=',1::bigint,'Audita la aprobación');

set local role authenticated;
set local request.jwt.claim.sub = '88000000-0000-4000-8000-000000000001';
select is((select count(*) from public.calculation_methods),2::bigint,'La nutricionista ve el registro');
select throws_ok($$select public.aprobar_metodo((select id from public.calculation_methods where version='2'))$$,'42501',null,'La nutricionista no aprueba');
select throws_ok($$insert into public.calculation_methods (organization_id,code,name,version) values ('88000000-0000-4000-8000-000000000003','otro','Otro','1')$$,
 '42501',null,'La nutricionista no crea métodos');
set local request.jwt.claim.sub = '88000000-0000-4000-8000-000000000004';
select is((select count(*) from public.calculation_methods),0::bigint,'Secretaría no ve el registro');
select * from finish();
rollback;
