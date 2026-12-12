create table public.medications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid not null,
  name text not null check (length(btrim(name)) > 0),
  dose text,
  frequency text,
  indication text,
  started_on date,
  ended_on date,
  replaces_id uuid unique,
  observations text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  check (ended_on >= started_on),
  check (replaces_id is null or replaces_id <> id),
  unique (organization_id, patient_id, id),
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict,
  foreign key (organization_id, patient_id, replaces_id) references public.medications(organization_id, patient_id, id) on delete restrict
);
create index medications_patient_ended_idx on public.medications (patient_id, ended_on);

create table public.supplements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid not null,
  name text not null check (length(btrim(name)) > 0),
  dose text,
  frequency text,
  indication text,
  started_on date,
  ended_on date,
  replaces_id uuid unique,
  observations text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  check (ended_on >= started_on),
  check (replaces_id is null or replaces_id <> id),
  unique (organization_id, patient_id, id),
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict,
  foreign key (organization_id, patient_id, replaces_id) references public.supplements(organization_id, patient_id, id) on delete restrict
);
create index supplements_patient_ended_idx on public.supplements (patient_id, ended_on);

create function private.guard_treatment_history()
returns trigger language plpgsql set search_path = '' as $$
declare
  prior_end date;
begin
  if tg_op = 'UPDATE' and old.ended_on is not null and new.ended_on is distinct from old.ended_on then
    raise exception 'La fecha de cierre ya registrada es inmutable' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' and new.replaces_id is not null then
    execute format('select ended_on from public.%I where id = $1 and organization_id = $2 and patient_id = $3', tg_table_name)
      into prior_end using new.replaces_id, new.organization_id, new.patient_id;
    if prior_end is null or new.started_on is distinct from prior_end then
      raise exception 'El reemplazo debe empezar en la fecha de cierre anterior' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_treatment_history() from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array['medications', 'supplements'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('alter table public.%I force row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update (ended_on, archived_at) on public.%I to authenticated', table_name);
    execute format('create policy clinical_select on public.%I for select to authenticated using (private.can_access_patient(patient_id))', table_name);
    execute format('create policy clinical_insert on public.%I for insert to authenticated with check (private.can_access_patient(patient_id))', table_name);
    execute format('create policy clinical_update on public.%I for update to authenticated using (private.can_access_patient(patient_id)) with check (private.can_access_patient(patient_id))', table_name);
    execute format('create trigger set_audit_columns before insert or update on public.%I for each row execute function private.set_audit_columns()', table_name);
    execute format('create trigger guard_treatment_history before insert or update on public.%I for each row execute function private.guard_treatment_history()', table_name);
    execute format('create trigger audit_row_change after insert or update on public.%I for each row execute function private.audit_row_change()', table_name);
  end loop;
end;
$$;

create function public.cerrar_tratamiento(
  p_table text, p_organization_id uuid, p_patient_id uuid, p_record_id uuid,
  p_ended_on date, p_replacement jsonb default null
)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  previous_id uuid;
  replacement_id uuid;
begin
  if p_table is null or p_table not in ('medications', 'supplements') or p_ended_on is null then
    raise exception 'Falta un tipo o fecha de cierre válidos' using errcode = '22023';
  end if;
  if not private.can_access_patient(p_patient_id) then
    raise exception 'No encontramos este tratamiento' using errcode = 'P0002';
  end if;

  execute format('update public.%I set ended_on = $1
    where organization_id = $2 and patient_id = $3 and id = $4 and ended_on is null and archived_at is null
    returning id', p_table)
    into previous_id using p_ended_on, p_organization_id, p_patient_id, p_record_id;

  if previous_id is null then
    raise exception 'No encontramos un tratamiento vigente' using errcode = 'P0002';
  end if;
  if p_replacement is null then return previous_id; end if;

  execute format('insert into public.%I
    (organization_id, patient_id, name, dose, frequency, indication, observations, started_on, replaces_id)
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id', p_table)
    into replacement_id using p_organization_id, p_patient_id, p_replacement ->> 'name',
      p_replacement ->> 'dose', p_replacement ->> 'frequency',
      p_replacement ->> 'indication', p_replacement ->> 'observations', p_ended_on, previous_id;
  return replacement_id;
end;
$$;
revoke all on function public.cerrar_tratamiento(text, uuid, uuid, uuid, date, jsonb) from public, anon, authenticated;
grant execute on function public.cerrar_tratamiento(text, uuid, uuid, uuid, date, jsonb) to authenticated;
