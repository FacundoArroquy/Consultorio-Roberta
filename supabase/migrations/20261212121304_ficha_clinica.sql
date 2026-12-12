create table public.clinical_histories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict,
  sex text,
  consultation_reason text,
  referral text,
  expectations text,
  patient_goal text,
  family_work_context text,
  unique (patient_id)
);

create table public.patient_conditions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict,
  condition_type text not null check (condition_type in ('patologia','cirugia','internacion','alergia','intolerancia')),
  category text check (category in ('cardiovascular','diabetes','dislipidemia','hipertension','tiroidea','celiaquia','digestiva','hepatica','renal','autoinmune','otra')),
  description text not null check (length(btrim(description)) > 0),
  event_on date,
  is_active boolean,
  observations text,
  check (condition_type <> 'patologia' or category is not null)
);

create table public.family_histories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid not null,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict,
  relationship text,
  category text check (category in ('cardiovascular','diabetes','dislipidemia','hipertension','tiroidea','celiaquia','digestiva','hepatica','renal','autoinmune','otra')),
  description text not null check (length(btrim(description)) > 0),
  observations text
);

create index patient_conditions_patient_idx on public.patient_conditions (patient_id);
create index family_histories_patient_idx on public.family_histories (patient_id);

do $$
declare
  table_name text;
begin
  foreach table_name in array array['clinical_histories', 'patient_conditions', 'family_histories'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update on public.%I to authenticated', table_name);
    execute format('create policy clinical_select on public.%I for select to authenticated using (private.can_access_patient(patient_id))', table_name);
    execute format('create policy clinical_insert on public.%I for insert to authenticated with check (private.can_access_patient(patient_id))', table_name);
    execute format('create policy clinical_update on public.%I for update to authenticated using (private.can_access_patient(patient_id)) with check (private.can_access_patient(patient_id))', table_name);
    execute format('create trigger set_audit_columns before insert or update on public.%I for each row execute function private.set_audit_columns()', table_name);
    execute format('create trigger audit_row_change after insert or update on public.%I for each row execute function private.audit_row_change()', table_name);
  end loop;
end;
$$;
