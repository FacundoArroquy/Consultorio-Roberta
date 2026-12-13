create table public.anthropometry_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid,
  assessed_on date not null,
  evaluation_number int check (evaluation_number > 0),
  subject_number text,
  measurer_name text,
  recorder_name text,
  sport text,
  position text,
  activity_level text check (activity_level in ('A','B','C','D','E')),
  menstruation text,
  equipment text,
  calibration text,
  technical_quality text,
  observations text,
  age_years_at_assessment numeric,
  bmi numeric,
  waist_hip_ratio numeric,
  sum_6_skinfolds_mm numeric,
  sum_8_skinfolds_mm numeric,
  status text not null default 'borrador' check (status in ('borrador','finalizada')),
  finalized_at timestamptz,
  finalized_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  check ((status = 'finalizada' and finalized_at is not null and finalized_by is not null)
      or (status = 'borrador' and finalized_at is null and finalized_by is null)),
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, consultation_id) references public.consultations(patient_id,id),
  unique (patient_id, id)
);

create table public.anthropometry_measurements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  assessment_id uuid not null,
  site text not null check (site in (
    'peso','talla','talla_sentada',
    'pliegue_triceps','pliegue_subescapular','pliegue_biceps','pliegue_cresta_iliaca',
    'pliegue_supraespinal','pliegue_abdominal','pliegue_muslo_anterior','pliegue_pantorrilla_medial',
    'perimetro_brazo_relajado','perimetro_brazo_flexionado_contraido','perimetro_cintura_minima',
    'perimetro_cadera_maxima','perimetro_pantorrilla_maxima','perimetro_muslo_medio',
    'diametro_humero_biepicondilar','diametro_femur_biepicondilar')),
  measurement_kind text generated always as (case
    when site in ('peso','talla','talla_sentada') then 'basica'
    when site like 'pliegue\_%' then 'pliegue'
    when site like 'perimetro\_%' then 'perimetro'
    else 'diametro' end) stored,
  unit text generated always as (case
    when site = 'peso' then 'kg'
    when site like 'pliegue\_%' then 'mm'
    else 'cm' end) stored,
  value_1 numeric check (value_1 > 0 and value_1 < 'Infinity'::numeric),
  value_2 numeric check (value_2 > 0 and value_2 < 'Infinity'::numeric),
  value_3 numeric check (value_3 > 0 and value_3 < 'Infinity'::numeric),
  final_value numeric check (final_value > 0 and final_value < 'Infinity'::numeric),
  selection_procedure text check (selection_procedure = 'manual'),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, assessment_id) references public.anthropometry_assessments(patient_id,id),
  unique (assessment_id, site)
);

create table public.anthropometry_results (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  assessment_id uuid not null,
  result_type text not null check (result_type in (
    'masa_muscular_esqueletica','masa_adiposa','masa_grasa','masa_libre_grasa',
    'masa_osea','masa_residual','masa_piel','perimetro_corregido')),
  site text check (site in (
    'perimetro_brazo_relajado','perimetro_brazo_flexionado_contraido','perimetro_cintura_minima',
    'perimetro_cadera_maxima','perimetro_pantorrilla_maxima','perimetro_muslo_medio')),
  value numeric not null check (value > 0 and value < 'Infinity'::numeric),
  unit text not null check (unit in ('kg','%','cm')),
  origin text not null check (origin in ('interno','externo')),
  -- La FK a calculation_methods se agrega cuando exista esa tabla (T5.1).
  calculation_method_id uuid,
  method_name text,
  method_version text not null check (length(btrim(method_version)) > 0),
  source text,
  inputs_snapshot jsonb,
  observations text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  check ((result_type = 'perimetro_corregido') = (site is not null)),
  check ((result_type = 'perimetro_corregido' and unit = 'cm')
      or (result_type <> 'perimetro_corregido' and unit in ('kg','%'))),
  check (origin <> 'interno' or calculation_method_id is not null),
  check (origin <> 'externo' or calculation_method_id is not null or nullif(btrim(method_name),'') is not null),
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, assessment_id) references public.anthropometry_assessments(patient_id,id)
);

create index anthropometry_assessments_patient_date_idx
  on public.anthropometry_assessments(patient_id, assessed_on desc);
create index anthropometry_assessments_consultation_idx
  on public.anthropometry_assessments(consultation_id) where consultation_id is not null;
create index anthropometry_results_patient_type_idx
  on public.anthropometry_results(patient_id, result_type);
create index anthropometry_results_assessment_idx on public.anthropometry_results(assessment_id);
create unique index anthropometry_results_unique_idx on public.anthropometry_results(
  assessment_id, result_type, coalesce(site,''), origin,
  coalesce(calculation_method_id::text, btrim(method_name)), method_version) where archived_at is null;

do $$
declare relation_name text;
begin
  foreach relation_name in array array['anthropometry_assessments','anthropometry_measurements','anthropometry_results'] loop
    execute format('alter table public.%I enable row level security',relation_name);
    execute format('alter table public.%I force row level security',relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated',relation_name);
    execute format('grant select on public.%I to authenticated',relation_name);
    execute format('create policy clinical_select on public.%I for select to authenticated using (private.can_access_patient(patient_id))',relation_name);
    execute format('create trigger set_audit_columns before insert or update on public.%I for each row execute function private.set_audit_columns()',relation_name);
    execute format('create trigger audit_row_change after insert or update on public.%I for each row execute function private.audit_row_change()',relation_name);
  end loop;
end;
$$;

grant insert (id,organization_id,patient_id,consultation_id,assessed_on,evaluation_number,subject_number,
  measurer_name,recorder_name,sport,position,activity_level,menstruation,equipment,calibration,
  technical_quality,observations) on public.anthropometry_assessments to authenticated;
grant update (consultation_id,assessed_on,evaluation_number,subject_number,measurer_name,recorder_name,
  sport,position,activity_level,menstruation,equipment,calibration,technical_quality,observations)
  on public.anthropometry_assessments to authenticated;
grant insert (organization_id,patient_id,assessment_id,site,value_1,value_2,value_3,final_value,selection_procedure)
  on public.anthropometry_measurements to authenticated;
grant update (site,value_1,value_2,value_3,final_value,selection_procedure)
  on public.anthropometry_measurements to authenticated;
grant insert (organization_id,patient_id,assessment_id,result_type,site,value,unit,origin,calculation_method_id,
  method_name,method_version,source,inputs_snapshot,observations) on public.anthropometry_results to authenticated;
grant update (result_type,site,value,unit,origin,calculation_method_id,method_name,method_version,source,
  inputs_snapshot,observations) on public.anthropometry_results to authenticated;

create policy clinical_insert on public.anthropometry_assessments for insert to authenticated
  with check (private.can_access_patient(patient_id));
create policy draft_update on public.anthropometry_assessments for update to authenticated
  using (status = 'borrador' and archived_at is null and private.can_access_patient(patient_id))
  with check (status = 'borrador' and archived_at is null and private.can_access_patient(patient_id));
create policy clinical_insert on public.anthropometry_measurements for insert to authenticated
  with check (private.can_access_patient(patient_id));
create policy clinical_update on public.anthropometry_measurements for update to authenticated
  using (private.can_access_patient(patient_id)) with check (private.can_access_patient(patient_id));
-- Hasta que T5.1 valide métodos aprobados, solo se cargan resultados externos.
create policy clinical_insert on public.anthropometry_results for insert to authenticated
  with check (private.can_access_patient(patient_id) and origin = 'externo');
create policy clinical_update on public.anthropometry_results for update to authenticated
  using (private.can_access_patient(patient_id))
  with check (private.can_access_patient(patient_id) and origin = 'externo');

create trigger enforce_state_transition before insert or update on public.anthropometry_assessments
  for each row execute function private.enforce_state_transition();
create trigger guard_finalized_children before insert or update on public.anthropometry_measurements
  for each row execute function private.guard_finalized_children();
create trigger guard_finalized_children before insert or update on public.anthropometry_results
  for each row execute function private.guard_finalized_children();

create function public.finalizar_antropometria(p_assessment_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.anthropometry_assessments;
begin
  select * into target from public.anthropometry_assessments
    where id=p_assessment_id and archived_at is null and private.can_access_patient(patient_id)
    for update;
  if not found then raise exception 'Evaluación inaccesible' using errcode='42501'; end if;
  if target.status = 'finalizada' then return target.id; end if;
  perform set_config('app.via_rpc','finalizar_antropometria',true);
  update public.anthropometry_assessments set status='finalizada',finalized_at=now(),finalized_by=auth.uid()
    where id=target.id;
  perform set_config('app.via_rpc','',true);
  return target.id;
end;
$$;
revoke all on function public.finalizar_antropometria(uuid) from public,anon;
grant execute on function public.finalizar_antropometria(uuid) to authenticated;
