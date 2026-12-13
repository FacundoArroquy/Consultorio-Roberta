-- Agenda de turnos. Las notas son administrativas: las ve también el rol administrativo.
create extension if not exists btree_gist with schema extensions;

create function private.is_professional_of_org(org uuid, member_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members as member
    where member.organization_id = org and member.user_id = member_user
      and member.archived_at is null and member.role in ('admin','nutricionista')
  );
$$;
revoke all on function private.is_professional_of_org(uuid,uuid) from public,anon;
grant execute on function private.is_professional_of_org(uuid,uuid) to authenticated;

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  professional_id uuid not null references public.profiles(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  appointment_type text not null check (appointment_type in ('primera','control','antropometria','combinada','otro')),
  status text not null default 'programado' check (status in ('programado','confirmado','realizado','ausente','cancelado')),
  notes text check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '12 hours'),
  -- Un mismo profesional no puede tener dos turnos vigentes superpuestos.
  constraint appointments_no_overlap exclude using gist (
    professional_id with =, tstzrange(starts_at, ends_at) with &&
  ) where (status <> 'cancelado' and archived_at is null)
);
create index appointments_org_starts_idx on public.appointments(organization_id, starts_at);
create index appointments_patient_starts_idx on public.appointments(patient_id, starts_at);

alter table public.appointments enable row level security;
alter table public.appointments force row level security;
revoke all on public.appointments from public,anon,authenticated;
grant select on public.appointments to authenticated;
grant insert (id,organization_id,patient_id,professional_id,starts_at,ends_at,appointment_type,status,notes)
  on public.appointments to authenticated;
grant update (professional_id,starts_at,ends_at,appointment_type,status,notes,archived_at)
  on public.appointments to authenticated;

-- admin y administrativo: toda la organización; nutricionista: sus turnos o los de sus pacientes asignados.
create function private.can_access_appointment(org uuid, patient uuid, professional uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_org_role(org, array['admin','administrativo'])
    or (private.has_org_role(org, array['nutricionista'])
      and (professional = (select auth.uid()) or private.can_access_patient(patient)));
$$;
revoke all on function private.can_access_appointment(uuid,uuid,uuid) from public,anon;
grant execute on function private.can_access_appointment(uuid,uuid,uuid) to authenticated;

create policy appointments_select on public.appointments for select to authenticated
  using (private.can_access_appointment(organization_id,patient_id,professional_id));
create policy appointments_insert on public.appointments for insert to authenticated
  with check (archived_at is null
    and private.can_access_appointment(organization_id,patient_id,professional_id)
    and (private.has_org_role(organization_id, array['admin','administrativo'])
      or private.can_access_patient(patient_id))
    and private.is_professional_of_org(organization_id,professional_id));
create policy appointments_update on public.appointments for update to authenticated
  using (private.can_access_appointment(organization_id,patient_id,professional_id) and archived_at is null)
  with check (private.can_access_appointment(organization_id,patient_id,professional_id)
    and private.is_professional_of_org(organization_id,professional_id));

create trigger set_audit_columns before insert or update on public.appointments
  for each row execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.appointments
  for each row execute function private.audit_row_change();
