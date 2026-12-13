-- Derivados de antropometría: IMC, ICC, Σ6 y Σ8 se recalculan al guardar mediciones.
-- Si falta un dato el derivado queda NULL; nunca se completa con cero.
create function private.recalculate_anthropometry()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target_id uuid := coalesce(new.assessment_id, old.assessment_id);
  weight numeric; height numeric; waist numeric; hip numeric;
  sum6 numeric; sum8 numeric;
begin
  select
    max(final_value) filter (where site = 'peso'),
    max(final_value) filter (where site = 'talla'),
    max(final_value) filter (where site = 'perimetro_cintura_minima'),
    max(final_value) filter (where site = 'perimetro_cadera_maxima'),
    case when count(final_value) filter (where site in ('pliegue_triceps','pliegue_subescapular',
      'pliegue_supraespinal','pliegue_abdominal','pliegue_muslo_anterior','pliegue_pantorrilla_medial')) = 6
      then sum(final_value) filter (where site in ('pliegue_triceps','pliegue_subescapular',
      'pliegue_supraespinal','pliegue_abdominal','pliegue_muslo_anterior','pliegue_pantorrilla_medial')) end,
    case when count(final_value) filter (where site like 'pliegue\_%') = 8
      then sum(final_value) filter (where site like 'pliegue\_%') end
  into weight, height, waist, hip, sum6, sum8
  from public.anthropometry_measurements
  where assessment_id = target_id and archived_at is null;

  update public.anthropometry_assessments set
    bmi = weight / nullif((height / 100) ^ 2, 0),
    waist_hip_ratio = waist / nullif(hip, 0),
    sum_6_skinfolds_mm = sum6,
    sum_8_skinfolds_mm = sum8
  where id = target_id;
  return null;
end;
$$;
revoke execute on function private.recalculate_anthropometry() from public, anon, authenticated;
create trigger recalculate_anthropometry after insert or update on public.anthropometry_measurements
  for each row execute function private.recalculate_anthropometry();
