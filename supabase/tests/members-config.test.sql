begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('87000000-0000-4000-8000-000000000001','authenticated','authenticated','nutri-t87@example.test'),
 ('87000000-0000-4000-8000-000000000002','authenticated','authenticated','admin2-t87@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T8.7',id from auth.users where id::text like '87000000-%';
insert into public.organizations (id,name,created_by)
values ('87000000-0000-4000-8000-000000000003','Organización sintética T8.7','87000000-0000-4000-8000-000000000002');
insert into public.organization_members (id,organization_id,user_id,role,created_by) values
 ('87000000-0000-4000-8000-0000000000a1','87000000-0000-4000-8000-000000000003','87000000-0000-4000-8000-000000000002','admin','87000000-0000-4000-8000-000000000002'),
 ('87000000-0000-4000-8000-0000000000a2','87000000-0000-4000-8000-000000000003','87000000-0000-4000-8000-000000000001','nutricionista','87000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = '87000000-0000-4000-8000-000000000002';
select throws_ok($$update public.organization_members set role='nutricionista' where id='87000000-0000-4000-8000-0000000000a1'$$,
 '23514',null,'No se degrada a la única administradora');
select throws_ok($$update public.organization_members set archived_at=now() where id='87000000-0000-4000-8000-0000000000a1'$$,
 '23514',null,'No se desactiva a la única administradora');
select lives_ok($$update public.organization_members set role='administrativo' where id='87000000-0000-4000-8000-0000000000a2'$$,
 'Se cambia el rol de otra integrante');
select lives_ok($$update public.organization_members set archived_at=now() where id='87000000-0000-4000-8000-0000000000a2'$$,
 'Se desactiva a otra integrante');
select lives_ok($$update public.organizations set default_appointment_minutes=30,
 report_header='{"professional":"Lic. Prueba"}' where id='87000000-0000-4000-8000-000000000003'$$,
 'La administradora configura el consultorio');
select is((select default_appointment_minutes from public.organizations where id='87000000-0000-4000-8000-000000000003'),30,
 'Se guardó la duración de turnos');

reset role;
update public.organization_members set role='admin', archived_at=null where id='87000000-0000-4000-8000-0000000000a2';
set local role authenticated;
set local request.jwt.claim.sub = '87000000-0000-4000-8000-000000000002';
select lives_ok($$update public.organization_members set role='nutricionista' where id='87000000-0000-4000-8000-0000000000a1'$$,
 'Con otra administradora activa sí se puede cambiar el rol');

reset role;
update public.organization_members set role='admin' where id='87000000-0000-4000-8000-0000000000a1';
update public.organization_members set role='nutricionista' where id='87000000-0000-4000-8000-0000000000a2';
set local role authenticated;
set local request.jwt.claim.sub = '87000000-0000-4000-8000-000000000001';
update public.organizations set name='Cambio no autorizado' where id='87000000-0000-4000-8000-000000000003';
select is((select name from public.organizations where id='87000000-0000-4000-8000-000000000003'),'Organización sintética T8.7',
 'Quien no es administradora no cambia el consultorio');
select * from finish();
rollback;
