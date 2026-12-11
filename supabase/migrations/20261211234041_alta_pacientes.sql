create table public.patients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  first_name text not null check (length(btrim(first_name)) between 1 and 80),
  last_name text not null check (length(btrim(last_name)) between 1 and 80),
  birth_date date not null check (
    birth_date >= date '0001-01-01'
    and birth_date <= (now() at time zone 'America/Argentina/Buenos_Aires')::date
  ),
  national_id text check (national_id ~ '^[0-9]{7,8}$'),
  phone text,
  email text check (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  city text,
  address text,
  occupation text,
  health_insurance text,
  emergency_contact text,
  responsible_professional_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'activo' check (status in ('activo', 'seguimiento', 'alta', 'inactivo', 'archivado')),
  admitted_on date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  unique (organization_id, id)
);

alter table public.patients enable row level security;
revoke all on public.patients from public, anon, authenticated;
grant select on public.patients to authenticated;
-- El formulario genera el UUID una sola vez por intento para poder recuperar un alta
-- si se corta la conexión después del commit, incluso cuando la asignación se crea en AFTER INSERT.
grant insert (id, organization_id, first_name, last_name, birth_date, national_id,
  phone, email, city, address, occupation, health_insurance, emergency_contact,
  responsible_professional_id, status) on public.patients to authenticated;
grant update (first_name, last_name, birth_date, national_id, phone, email, city,
  address, occupation, health_insurance, emergency_contact, status, archived_at)
  on public.patients to authenticated;

alter table public.patient_assignments add constraint patient_assignments_patient_fk
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict;
alter table public.audit_logs add constraint audit_logs_patient_fk
  foreign key (organization_id, patient_id) references public.patients(organization_id, id) on delete restrict;
create index patient_assignments_patient_fk_idx on public.patient_assignments (organization_id, patient_id);
create index audit_logs_patient_fk_idx on public.audit_logs (organization_id, patient_id) where patient_id is not null;

create or replace function private.can_access_patient(patient uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.patients as p
    join public.organization_members as member on member.organization_id = p.organization_id
    where p.id = patient and member.user_id = (select auth.uid())
      and member.archived_at is null
      and (
        member.role = 'admin'
        or (member.role = 'nutricionista' and exists (
          select 1 from public.patient_assignments as assignment
          where assignment.organization_id = p.organization_id and assignment.patient_id = p.id
            and assignment.user_id = member.user_id and assignment.archived_at is null
        ))
      )
  );
$$;

create policy patients_select on public.patients for select to authenticated
  using (
    private.has_org_role(organization_id, array['admin', 'administrativo'])
    or private.can_access_patient(id)
  );

create policy patients_insert on public.patients for insert to authenticated
  with check (
    archived_at is null and status <> 'archivado' and (
      private.has_org_role(organization_id, array['admin', 'administrativo'])
      or (
        responsible_professional_id = (select auth.uid())
        and private.has_org_role(organization_id, array['nutricionista'])
      )
    )
  );

create policy patients_update on public.patients for update to authenticated
  using (
    private.has_org_role(organization_id, array['admin', 'administrativo'])
    or private.can_access_patient(id)
  )
  with check (
    private.has_org_role(organization_id, array['admin', 'administrativo'])
    or private.can_access_patient(id)
  );

create function private.guard_patient_archive()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (
    old.archived_at is distinct from new.archived_at
    or (old.status is distinct from new.status and 'archivado' in (old.status, new.status))
  ) and (select auth.uid()) is not null
    and not private.has_org_role(old.organization_id, array['admin', 'nutricionista']) then
    raise exception 'El rol no puede archivar ni restaurar pacientes' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function private.assign_responsible_on_patient_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.patient_assignments (
    organization_id, patient_id, user_id, assigned_by, created_by
  ) values (
    new.organization_id, new.id, new.responsible_professional_id, new.created_by, new.created_by
  );
  return new;
end;
$$;

revoke all on function private.assign_responsible_on_patient_insert(), private.guard_patient_archive()
  from public, anon, authenticated;

create trigger set_audit_columns before insert or update on public.patients
  for each row execute function private.set_audit_columns();
create trigger guard_patient_archive before update on public.patients
  for each row execute function private.guard_patient_archive();
create trigger assign_responsible_on_patient_insert after insert on public.patients
  for each row execute function private.assign_responsible_on_patient_insert();
create trigger audit_row_change after insert or update on public.patients
  for each row execute function private.audit_row_change();

create function private.edad_en_fecha(nacimiento date, referencia date)
returns integer language sql immutable strict set search_path = '' as $$
  select case when isfinite(nacimiento) and isfinite(referencia) and nacimiento <= referencia then
    extract(year from referencia)::integer - extract(year from nacimiento)::integer
      - case when (extract(month from referencia), extract(day from referencia))
        < (extract(month from nacimiento), extract(day from nacimiento)) then 1 else 0 end
  end;
$$;
revoke all on function private.edad_en_fecha(date, date) from public, anon;
grant execute on function private.edad_en_fecha(date, date) to authenticated;
