begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (id, aud, role, email) values
 ('93000000-0000-4000-8000-000000000001','authenticated','authenticated','admin-t93@example.test'),
 ('93000000-0000-4000-8000-000000000002','authenticated','authenticated','nutri-t93@example.test'),
 ('93000000-0000-4000-8000-000000000003','authenticated','authenticated','nutri-sin-t93@example.test'),
 ('93000000-0000-4000-8000-000000000004','authenticated','authenticated','admin-otra-t93@example.test');
insert into public.profiles (id, full_name, created_by)
select id,'Perfil sintético T9.3',id from auth.users where id::text like '93000000-%';
insert into public.organizations (id,name,created_by) values
 ('93000000-0000-4000-8000-0000000000a0','Organización sintética T9.3','93000000-0000-4000-8000-000000000001'),
 ('93000000-0000-4000-8000-0000000000b0','Otra organización T9.3','93000000-0000-4000-8000-000000000004');
insert into public.organization_members (id,organization_id,user_id,role,created_by) values
 ('93000000-0000-4000-8000-0000000000a1','93000000-0000-4000-8000-0000000000a0','93000000-0000-4000-8000-000000000001','admin','93000000-0000-4000-8000-000000000001'),
 ('93000000-0000-4000-8000-0000000000a2','93000000-0000-4000-8000-0000000000a0','93000000-0000-4000-8000-000000000002','nutricionista','93000000-0000-4000-8000-000000000001'),
 ('93000000-0000-4000-8000-0000000000a3','93000000-0000-4000-8000-0000000000a0','93000000-0000-4000-8000-000000000003','nutricionista','93000000-0000-4000-8000-000000000001'),
 ('93000000-0000-4000-8000-0000000000b1','93000000-0000-4000-8000-0000000000b0','93000000-0000-4000-8000-000000000004','admin','93000000-0000-4000-8000-000000000004');
insert into public.patients (id,organization_id,first_name,last_name,birth_date,responsible_professional_id,created_by)
values ('93000000-0000-4000-8000-0000000000c1','93000000-0000-4000-8000-0000000000a0','Paciente','Sintético','1990-01-01',
 '93000000-0000-4000-8000-000000000002','93000000-0000-4000-8000-000000000001');
insert into public.consultations (id,organization_id,patient_id,professional_id,consultation_at,consultation_type,reason,created_by)
values ('93000000-0000-4000-8000-0000000000d1','93000000-0000-4000-8000-0000000000a0','93000000-0000-4000-8000-0000000000c1','93000000-0000-4000-8000-000000000002',
 now(),'primera','Motivo clínico sintético','93000000-0000-4000-8000-000000000002');

set local role authenticated;
set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000001';
select ok((select count(*) from public.audit_log_summary) > 0, 'La admin ve el resumen de auditoría');
select is((select count(*) from information_schema.columns where table_name='audit_log_summary' and column_name in ('old_values','new_values')),
 0::bigint, 'La vista no expone valores clínicos');
select is((select count(*) from public.audit_log_summary where organization_id='93000000-0000-4000-8000-0000000000b0'),0::bigint,
 'No ve auditoría de otra organización');

select lives_ok($$select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')$$,'La admin exporta la historia');
select is((select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')->'consultations'->0->>'reason'),
 'Motivo clínico sintético','La exportación incluye las consultas');
select is((select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')->'patient'->>'last_name'),'Sintético',
 'La exportación incluye al paciente');
select ok(not ((select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')) ? 'audit_logs'),
 'La exportación no incluye la auditoría');
select is((select count(*) from public.audit_log_summary where action='export' and patient_id='93000000-0000-4000-8000-0000000000c1'),
 4::bigint,'Cada exportación queda auditada');

set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000002';
select lives_ok($$select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')$$,'La nutricionista asignada exporta');
select is((select count(*) from public.audit_log_summary),0::bigint,'La nutricionista no ve la auditoría');

set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000003';
select throws_ok($$select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')$$,'42501',null,
 'Una nutricionista sin asignación no exporta');

set local request.jwt.claim.sub = '93000000-0000-4000-8000-000000000004';
select throws_ok($$select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')$$,'42501',null,
 'Otra organización no exporta');

reset role;
set local role anon;
select throws_ok($$select public.exportar_historia_clinica('93000000-0000-4000-8000-0000000000c1')$$,'42501',null,
 'Sin sesión no se exporta');
reset role;
select is((select count(*) from public.audit_logs where action='export' and actor_id='93000000-0000-4000-8000-000000000002'),1::bigint,
 'Se audita el actor de la exportación');

select * from finish();
rollback;
