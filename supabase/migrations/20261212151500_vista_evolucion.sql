-- Evolución y Carnet no tienen tabla propia: leen una fila por consulta sin copiar datos.
create view public.v_patient_evolution with (security_invoker=true) as
select c.id as consultation_id,c.organization_id,c.patient_id,c.consultation_at,
 (c.consultation_at at time zone 'America/Argentina/Buenos_Aires')::date as consultation_on,
 c.consultation_type,c.status,c.observations,
 b.measured_on as body_measured_on,b.weight_kg,b.height_cm,b.bmi,b.waist_cm,b.hip_cm,b.waist_hip_ratio,
 o.measured_on as omron_measured_on,o.device_model as omron_device_model,o.body_fat_pct,
 o.skeletal_muscle_pct,o.visceral_fat_level,o.fat_mass_kg,o.fat_free_mass_kg
from public.consultations c
left join public.body_measurements b on b.consultation_id=c.id and b.archived_at is null
left join public.bioimpedance_assessments o on o.consultation_id=c.id and o.archived_at is null
where c.archived_at is null;
revoke all on public.v_patient_evolution from public,anon,authenticated;
grant select on public.v_patient_evolution to authenticated;
