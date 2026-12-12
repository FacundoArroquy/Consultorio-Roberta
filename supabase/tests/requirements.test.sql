begin;
create extension if not exists pgtap with schema extensions;
select plan(7);
set local role authenticated;
set local request.jwt.claim.sub = 'b6d789f5-8684-4e9c-971f-fce3f4a11a1b';
insert into public.consultations (organization_id,patient_id,consultation_at,consultation_type)
values ('212a2983-fe35-47ff-8cdc-bb7b69200328','e4fa956e-df74-4fbf-b1ec-4dad42d5b001',now(),'primera');
update public.consultations set energy_kcal_day=2000,protein_g_day=100,carbs_g_day=250,fat_g_day=60;
select is((select protein_pct_energy from public.consultations),20::numeric,'Proteínas 20%');
select is((select carbs_pct_energy from public.consultations),50::numeric,'Hidratos 50%');
select is((select fat_pct_energy from public.consultations),27::numeric,'Grasas 27%, conserva discrepancia');
select ok((select protein_g_per_kg is null from public.consultations),'Sin peso explícito no calcula gramos por kilo');
update public.consultations set reference_weight_kg=80,protein_g_day=120;
select is((select protein_g_per_kg from public.consultations),1.5::numeric,'120/80 = 1,5 g/kg');
select throws_ok($$update public.consultations set energy_kcal_day=0$$,'23514',null,'Rechaza VCT cero');
select throws_ok($$update public.consultations set reference_weight_kg=0$$,'23514',null,'Rechaza peso de referencia cero');
select * from finish();
rollback;
