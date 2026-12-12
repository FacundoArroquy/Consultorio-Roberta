create table public.dietary_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid not null,
  assessed_on date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  meals_per_day integer check (meals_per_day between 0 and 12),
  meal_schedule text,
  breakfast text,
  lunch text,
  afternoon_snack text,
  dinner text,
  snacks text,
  fruits text,
  vegetables text,
  meats text,
  dairy text,
  cereals text,
  legumes text,
  beverages text,
  hydration text,
  alcohol text,
  preferences text,
  dislikes text,
  restrictions text,
  eating_out text,
  food_organization text,
  barriers text,
  recall_24h text,
  sport text,
  sport_position text,
  activity_frequency text,
  activity_duration text,
  activity_intensity text,
  activity_schedule text,
  competitions text,
  sleep text,
  rest text,
  stress text,
  smoking text,
  free_text text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict
);

create index dietary_assessments_patient_date_idx on public.dietary_assessments (patient_id, assessed_on desc);

alter table public.dietary_assessments enable row level security;
alter table public.dietary_assessments force row level security;
revoke all on public.dietary_assessments from public, anon, authenticated;
grant select, insert, update on public.dietary_assessments to authenticated;
create policy dietary_assessments_select on public.dietary_assessments for select to authenticated
  using (private.can_access_patient(patient_id));
create policy dietary_assessments_insert on public.dietary_assessments for insert to authenticated
  with check (private.can_access_patient(patient_id));
create policy dietary_assessments_update on public.dietary_assessments for update to authenticated
  using (private.can_access_patient(patient_id)) with check (private.can_access_patient(patient_id));

create trigger set_audit_columns before insert or update on public.dietary_assessments
  for each row execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.dietary_assessments
  for each row execute function private.audit_row_change();
