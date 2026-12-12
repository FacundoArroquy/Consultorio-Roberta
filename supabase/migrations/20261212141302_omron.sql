create table public.bioimpedance_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid unique,
  measured_on date not null,
  device_model text not null check (length(btrim(device_model)) > 0),
  weight_kg numeric not null check (weight_kg > 0 and weight_kg < 'Infinity'::numeric),
  body_fat_pct numeric check (body_fat_pct between 0 and 100),
  skeletal_muscle_pct numeric check (skeletal_muscle_pct between 0 and 100),
  visceral_fat_level numeric check (visceral_fat_level >= 0 and visceral_fat_level < 'Infinity'::numeric),
  measurement_conditions text,
  observations text,
  fat_mass_kg numeric generated always as (weight_kg * body_fat_pct * 0.01) stored,
  fat_free_mass_kg numeric generated always as (weight_kg - weight_kg * body_fat_pct * 0.01) stored,
  muscle_mass_kg numeric generated always as (null::numeric) stored,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, consultation_id) references public.consultations(patient_id,id)
);

create index bioimpedance_patient_date_idx on public.bioimpedance_assessments(patient_id,measured_on desc);
alter table public.bioimpedance_assessments enable row level security;
alter table public.bioimpedance_assessments force row level security;
revoke all on public.bioimpedance_assessments from public, anon, authenticated;
grant select on public.bioimpedance_assessments to authenticated;
grant insert (organization_id,patient_id,consultation_id,measured_on,device_model,weight_kg,body_fat_pct,
  skeletal_muscle_pct,visceral_fat_level,measurement_conditions,observations)
  on public.bioimpedance_assessments to authenticated;
grant update (measured_on,device_model,weight_kg,body_fat_pct,skeletal_muscle_pct,visceral_fat_level,
  measurement_conditions,observations) on public.bioimpedance_assessments to authenticated;

create policy clinical_select on public.bioimpedance_assessments for select to authenticated
  using (private.can_access_patient(patient_id));
create policy clinical_insert on public.bioimpedance_assessments for insert to authenticated
  with check (private.can_access_patient(patient_id));
create policy clinical_update on public.bioimpedance_assessments for update to authenticated
  using (private.can_access_patient(patient_id)) with check (private.can_access_patient(patient_id));

create function private.validate_omron_device()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.device_model is not distinct from old.device_model then return new; end if;
  if not exists (
    select 1 from public.organizations as org
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(org.bioimpedance_devices) = 'array' then org.bioimpedance_devices else '[]'::jsonb end
    ) as device
    where org.id = new.organization_id and device->>'model' = new.device_model
  ) then
    raise exception 'Modelo Omron sin configurar' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_omron_device() from public, anon, authenticated;
create trigger validate_omron_device before insert or update of device_model on public.bioimpedance_assessments
  for each row execute function private.validate_omron_device();
create trigger guard_finalized_children before insert or update on public.bioimpedance_assessments
  for each row execute function private.guard_finalized_children();
create trigger set_audit_columns before insert or update on public.bioimpedance_assessments
  for each row execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.bioimpedance_assessments
  for each row execute function private.audit_row_change();
