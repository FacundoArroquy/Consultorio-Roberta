create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  professional_id uuid not null default auth.uid() references public.profiles(id),
  consultation_at timestamptz not null,
  consultation_type text not null check (consultation_type in ('primera','control','antropometria','combinada','otro')),
  reason text,
  clinical_evolution text,
  symptoms text,
  adherence text,
  difficulties text,
  changes text,
  indications text,
  next_control_on date,
  observations text,
  age_years_at_consultation numeric,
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
  check (next_control_on >= (consultation_at at time zone 'America/Argentina/Buenos_Aires')::date),
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  unique (patient_id,id)
);

create table public.body_measurements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid unique,
  measured_on date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  weight_kg numeric check (weight_kg > 0 and weight_kg < 'Infinity'::numeric),
  height_cm numeric check (height_cm > 0 and height_cm < 'Infinity'::numeric),
  waist_cm numeric check (waist_cm > 0 and waist_cm < 'Infinity'::numeric),
  hip_cm numeric check (hip_cm > 0 and hip_cm < 'Infinity'::numeric),
  systolic_mmhg int check (systolic_mmhg > 0),
  diastolic_mmhg int check (diastolic_mmhg > 0),
  heart_rate_bpm int check (heart_rate_bpm > 0),
  observations text,
  bmi numeric generated always as (weight_kg / nullif((height_cm * 0.01) ^ 2, 0)) stored,
  waist_hip_ratio numeric generated always as (waist_cm / nullif(hip_cm, 0)) stored,
  age_years_at_measurement numeric,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, consultation_id) references public.consultations(patient_id,id),
  check (systolic_mmhg > diastolic_mmhg)
);

alter table public.dietary_assessments add column consultation_id uuid;
alter table public.dietary_assessments add foreign key (patient_id, consultation_id)
  references public.consultations(patient_id,id);

create index clinical_consultations_patient_date_idx on public.consultations(patient_id,consultation_at desc);
create index body_measurements_patient_date_idx on public.body_measurements(patient_id,measured_on desc);

do $$
declare relation_name text;
begin
  foreach relation_name in array array['consultations','body_measurements'] loop
    execute format('alter table public.%I enable row level security',relation_name);
    execute format('alter table public.%I force row level security',relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated',relation_name);
    execute format('grant select on public.%I to authenticated',relation_name);
    execute format('create policy clinical_select on public.%I for select to authenticated using (private.can_access_patient(patient_id))',relation_name);
    execute format('create policy clinical_insert on public.%I for insert to authenticated with check (private.can_access_patient(patient_id))',relation_name);
    execute format('create trigger set_audit_columns before insert or update on public.%I for each row execute function private.set_audit_columns()',relation_name);
    execute format('create trigger audit_row_change after insert or update on public.%I for each row execute function private.audit_row_change()',relation_name);
  end loop;
end;
$$;

grant insert (id, organization_id, patient_id, consultation_at, consultation_type, reason,
  clinical_evolution,symptoms,adherence,difficulties,changes,indications,next_control_on,observations)
  on public.consultations to authenticated;
grant update (consultation_at, consultation_type, reason, clinical_evolution,symptoms,adherence,
  difficulties,changes,indications,next_control_on,observations) on public.consultations to authenticated;
grant insert (organization_id,patient_id,consultation_id,measured_on,weight_kg,height_cm,
  waist_cm,hip_cm,systolic_mmhg,diastolic_mmhg,heart_rate_bpm,observations) on public.body_measurements to authenticated;
grant update (measured_on,weight_kg,height_cm,waist_cm,hip_cm,systolic_mmhg,
  diastolic_mmhg,heart_rate_bpm,observations) on public.body_measurements to authenticated;

create policy draft_update on public.consultations for update to authenticated
  using (status = 'borrador' and archived_at is null and private.can_access_patient(patient_id))
  with check (status = 'borrador' and archived_at is null and private.can_access_patient(patient_id));
create policy clinical_update on public.body_measurements for update to authenticated
  using (private.can_access_patient(patient_id)) with check (private.can_access_patient(patient_id));

create function private.age_on_date(birth date, clinical_date date)
returns integer language sql immutable strict set search_path = '' as $$
  select case when birth <= clinical_date then extract(year from age(clinical_date, birth))::integer end
$$;

create function private.set_consultation_age()
returns trigger language plpgsql set search_path = '' as $$
declare birth date;
begin
  select birth_date into birth from public.patients where id = new.patient_id;
  if tg_table_name = 'consultations' then
    new.age_years_at_consultation := private.age_on_date(birth, (new.consultation_at at time zone 'America/Argentina/Buenos_Aires')::date);
  else
    new.age_years_at_measurement := private.age_on_date(birth, new.measured_on);
  end if;
  return new;
end;
$$;

revoke execute on function private.age_on_date(date,date),private.set_consultation_age() from public,anon;
grant execute on function private.age_on_date(date,date) to authenticated;
create trigger enforce_state_transition before insert or update on public.consultations
  for each row execute function private.enforce_state_transition();
create trigger guard_finalized_children before insert or update on public.body_measurements
  for each row execute function private.guard_finalized_children();
create trigger set_age before insert or update of consultation_at on public.consultations
  for each row execute function private.set_consultation_age();
create trigger set_age before insert or update of measured_on on public.body_measurements
  for each row execute function private.set_consultation_age();

create function public.guardar_consulta(p_id uuid, p_organization_id uuid, p_patient_id uuid, p_content jsonb, p_measurements jsonb)
returns uuid language plpgsql set search_path = '' as $$
declare
  content public.consultations := jsonb_populate_record(null::public.consultations, p_content);
  measurements public.body_measurements;
begin
  insert into public.consultations (id,organization_id,patient_id,consultation_at,consultation_type,
    reason,clinical_evolution,symptoms,adherence,difficulties,changes,indications,next_control_on,observations)
  values (p_id,p_organization_id,p_patient_id,content.consultation_at,content.consultation_type,
    content.reason,content.clinical_evolution,content.symptoms,content.adherence,content.difficulties,
    content.changes,content.indications,content.next_control_on,content.observations)
  on conflict (id) do update set consultation_at=excluded.consultation_at,
    consultation_type=excluded.consultation_type,reason=excluded.reason,clinical_evolution=excluded.clinical_evolution,
    symptoms=excluded.symptoms,adherence=excluded.adherence,difficulties=excluded.difficulties,
    changes=excluded.changes,indications=excluded.indications,next_control_on=excluded.next_control_on,
    observations=excluded.observations
  where consultations.organization_id=p_organization_id and consultations.patient_id=p_patient_id;
  if not found then raise exception 'Consulta inaccesible' using errcode='42501'; end if;

  if p_measurements is not null then
    measurements := jsonb_populate_record(null::public.body_measurements,p_measurements);
    insert into public.body_measurements (organization_id,patient_id,consultation_id,measured_on,
      weight_kg,height_cm,waist_cm,hip_cm,systolic_mmhg,diastolic_mmhg,heart_rate_bpm,observations)
    values (p_organization_id,p_patient_id,p_id,(content.consultation_at at time zone 'America/Argentina/Buenos_Aires')::date,
      measurements.weight_kg,measurements.height_cm,measurements.waist_cm,measurements.hip_cm,
      measurements.systolic_mmhg,measurements.diastolic_mmhg,measurements.heart_rate_bpm,measurements.observations)
    on conflict (consultation_id) do update set measured_on=excluded.measured_on, weight_kg=excluded.weight_kg,
      height_cm=excluded.height_cm,waist_cm=excluded.waist_cm,hip_cm=excluded.hip_cm,
      systolic_mmhg=excluded.systolic_mmhg,diastolic_mmhg=excluded.diastolic_mmhg,
      heart_rate_bpm=excluded.heart_rate_bpm,observations=excluded.observations;
  end if;
  return p_id;
end;
$$;
revoke execute on function public.guardar_consulta(uuid,uuid,uuid,jsonb,jsonb) from public,anon;
grant execute on function public.guardar_consulta(uuid,uuid,uuid,jsonb,jsonb) to authenticated;
