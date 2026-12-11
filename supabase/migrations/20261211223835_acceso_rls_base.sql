create schema private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

drop policy "public patients access" on public.patients;
drop policy "public consultations access" on public.consultations;
drop policy "public evolution rows access" on public.evolution_rows;
drop policy "public events access" on public.events;

alter table public.patients rename to legacy_patients;
alter table public.consultations rename to legacy_consultations;
alter table public.evolution_rows rename to legacy_evolution_rows;
alter table public.events rename to legacy_events;

revoke all on public.legacy_patients, public.legacy_consultations,
  public.legacy_evolution_rows, public.legacy_events from public, anon, authenticated, service_role;
grant select on public.legacy_patients, public.legacy_consultations,
  public.legacy_evolution_rows, public.legacy_events to service_role;
alter function public.set_updated_at() set schema private;
alter function private.set_updated_at() set search_path = '';
revoke all on function private.set_updated_at() from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  full_name text not null,
  professional_title text,
  license_number text,
  isak_level text,
  signature_storage_path text,
  created_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz
);
alter table public.profiles enable row level security;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  timezone text not null default 'America/Argentina/Buenos_Aires',
  logo_storage_path text,
  report_header jsonb,
  default_appointment_minutes integer check (default_appointment_minutes > 0),
  working_hours jsonb,
  unit_preferences jsonb,
  bioimpedance_devices jsonb,
  created_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz
);
alter table public.organizations enable row level security;

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete restrict,
  role text not null check (role in ('admin', 'nutricionista', 'administrativo')),
  created_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz,
  unique (organization_id, user_id)
);
alter table public.organization_members enable row level security;
create index organization_members_active_user_idx
  on public.organization_members (user_id, organization_id) where archived_at is null;

-- T2.1 crea patients y agrega las dos referencias compuestas al paciente.
create table public.patient_assignments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete restrict,
  assigned_at timestamptz not null default now(),
  assigned_by uuid not null default auth.uid() references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id) on delete restrict,
  updated_at timestamptz,
  updated_by uuid references public.profiles(id) on delete restrict,
  archived_at timestamptz
);
alter table public.patient_assignments enable row level security;
create unique index patient_assignments_active_patient_user_idx
  on public.patient_assignments (patient_id, user_id) where archived_at is null;
create index patient_assignments_active_user_idx
  on public.patient_assignments (user_id, patient_id) where archived_at is null;

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  patient_id uuid,
  actor_id uuid references public.profiles(id) on delete restrict,
  occurred_at timestamptz not null default now(),
  action text not null check (action in (
    'insert', 'update', 'archive', 'restore', 'finalize', 'correct',
    'approve_method', 'deliver', 'register_document', 'export', 'assign', 'unassign'
  )),
  table_name text not null,
  record_id uuid not null,
  changed_columns text[],
  old_values jsonb,
  new_values jsonb,
  reason text,
  check (action <> 'correct' or coalesce(length(btrim(reason)), 0) >= 10)
);
alter table public.audit_logs enable row level security;
create index audit_logs_org_occurred_idx on public.audit_logs (organization_id, occurred_at desc);
create index audit_logs_patient_occurred_idx on public.audit_logs (patient_id, occurred_at desc);
create index audit_logs_record_idx on public.audit_logs (table_name, record_id);

revoke all on public.profiles, public.organizations, public.organization_members,
  public.patient_assignments, public.audit_logs from public, anon, authenticated;
grant select on public.profiles, public.organizations, public.organization_members,
  public.patient_assignments, public.audit_logs to authenticated;
grant update (full_name, professional_title, license_number, isak_level, signature_storage_path)
  on public.profiles to authenticated;
grant update (name, timezone, logo_storage_path, report_header, default_appointment_minutes,
  working_hours, unit_preferences, bioimpedance_devices) on public.organizations to authenticated;
grant insert (organization_id, user_id, role), update (role, archived_at)
  on public.organization_members to authenticated;
grant insert (organization_id, patient_id, user_id), update (archived_at)
  on public.patient_assignments to authenticated;

create function private.has_org_role(org uuid, roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members as member
    where member.organization_id = org and member.user_id = (select auth.uid())
      and member.archived_at is null and member.role = any(roles)
  );
$$;

create function private.current_user_org_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select member.organization_id from public.organization_members as member
  where member.user_id = (select auth.uid()) and member.archived_at is null;
$$;

create function private.is_org_member(org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.current_user_org_ids() as id where id = org);
$$;

create function private.can_access_patient(patient uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
declare
  patient_table regclass := pg_catalog.to_regclass('public.patients');
  allowed boolean;
begin
  if patient_table is null or (select auth.uid()) is null then
    return false;
  end if;

  -- La consulta se prepara recién cuando T2.1 crea la relación.
  execute format($lookup$select exists (
    select 1 from %s as p
    join public.organization_members as member on member.organization_id = p.organization_id
    where p.id = $1 and member.user_id = (select auth.uid())
      and member.archived_at is null
      and (member.role = 'admin' or (member.role = 'nutricionista' and exists (
        select 1 from public.patient_assignments as assignment
        where assignment.organization_id = p.organization_id and assignment.patient_id = p.id
          and assignment.user_id = member.user_id and assignment.archived_at is null
      )))
  )$lookup$, patient_table) into allowed using patient;
  return allowed;
end;
$$;

create function private.can_view_profile(profile uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select profile = (select auth.uid()) or exists (
    select 1 from public.organization_members as member
    where member.user_id = profile and member.archived_at is null
      and member.organization_id in (select private.current_user_org_ids())
  );
$$;

create policy profiles_select on public.profiles for select to authenticated
  using (private.can_view_profile(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy organizations_select on public.organizations for select to authenticated
  using (id in (select private.current_user_org_ids()));
create policy organizations_update on public.organizations for update to authenticated
  using (private.has_org_role(id, array['admin']))
  with check (private.has_org_role(id, array['admin']));

create policy organization_members_select on public.organization_members for select to authenticated
  using (organization_id in (select private.current_user_org_ids()));
create policy organization_members_insert on public.organization_members for insert to authenticated
  with check (private.has_org_role(organization_id, array['admin']));
create policy organization_members_update on public.organization_members for update to authenticated
  using (private.has_org_role(organization_id, array['admin']))
  with check (private.has_org_role(organization_id, array['admin']));

create policy patient_assignments_select on public.patient_assignments for select to authenticated
  using (private.has_org_role(organization_id, array['admin']) or (
    user_id = (select auth.uid()) and private.has_org_role(organization_id, array['nutricionista'])
  ));
create policy patient_assignments_insert on public.patient_assignments for insert to authenticated
  with check (private.has_org_role(organization_id, array['admin']));
create policy patient_assignments_update on public.patient_assignments for update to authenticated
  using (private.has_org_role(organization_id, array['admin']))
  with check (private.has_org_role(organization_id, array['admin']));

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (private.has_org_role(organization_id, array['admin']));

create function private.set_audit_columns()
returns trigger language plpgsql set search_path = '' as $$
declare
  actor uuid := (select auth.uid());
  before_row jsonb;
  after_row jsonb;
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := coalesce(actor, new.created_by);
  else
    before_row := to_jsonb(old);
    after_row := to_jsonb(new);
    if before_row -> 'id' is distinct from after_row -> 'id'
      or before_row -> 'organization_id' is distinct from after_row -> 'organization_id'
      or before_row -> 'patient_id' is distinct from after_row -> 'patient_id'
      or old.created_at is distinct from new.created_at
      or old.created_by is distinct from new.created_by then
      raise exception 'No se pueden modificar los identificadores ni los datos de creación'
        using errcode = '23514';
    end if;
  end if;

  new.updated_at := now();
  new.updated_by := actor;
  return new;
end;
$$;

create function private.validate_assignment()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  patient_table regclass := pg_catalog.to_regclass('public.patients');
  patient_exists boolean;
begin
  if tg_op = 'UPDATE' then
    if new.user_id is distinct from old.user_id or new.assigned_at is distinct from old.assigned_at
      or new.assigned_by is distinct from old.assigned_by then
      raise exception 'Una reasignación requiere una nueva fila' using errcode = '23514';
    end if;
    if new.archived_at is not null then
      return new;
    end if;
  end if;

  if patient_table is null then
    raise exception 'Todavía no hay pacientes habilitados para asignar' using errcode = '23503';
  end if;
  execute format($lookup$select exists (
    select 1 from %s as patient
    where patient.id = $1 and patient.organization_id = $2
  )$lookup$, patient_table) into patient_exists using new.patient_id, new.organization_id;
  if not patient_exists then
    raise exception 'El paciente no pertenece a la organización' using errcode = '23503';
  end if;
  if not exists (
    select 1 from public.organization_members as member
    where member.organization_id = new.organization_id and member.user_id = new.user_id
      and member.archived_at is null and member.role in ('admin', 'nutricionista')
    for share
  ) then
    raise exception 'El profesional debe ser miembro activo de la organización' using errcode = '23514';
  end if;

  return new;
end;
$$;

create function private.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  before_row jsonb;
  after_row jsonb := to_jsonb(new);
  columns text[];
  audit_action text;
  rpc text := current_setting('app.via_rpc', true);
begin
  if tg_op = 'INSERT' then
    audit_action := case when tg_table_name = 'patient_assignments' then 'assign' else 'insert' end;
  else
    before_row := to_jsonb(old);
    select array_agg(field.key order by field.key) into columns
    from jsonb_each(after_row) as field
    where field.value is distinct from before_row -> field.key
      and field.key not in ('updated_at', 'updated_by');
    if columns is null then
      return new;
    end if;

    audit_action := case
      when old.archived_at is null and new.archived_at is not null then
        case when tg_table_name = 'patient_assignments' then 'unassign' else 'archive' end
      when old.archived_at is not null and new.archived_at is null then 'restore'
      when rpc = 'corregir_registro' then 'correct'
      when rpc in ('finalizar_consulta', 'finalizar_antropometria') then 'finalize'
      when rpc = 'aprobar_metodo' then 'approve_method'
      when rpc = 'marcar_plan_entregado' then 'deliver'
      else 'update'
    end;
  end if;

  insert into public.audit_logs (
    organization_id, patient_id, actor_id, action, table_name, record_id,
    changed_columns, old_values, new_values, reason
  ) values (
    (after_row ->> 'organization_id')::uuid,
    case when tg_table_name = 'patients' then new.id else (after_row ->> 'patient_id')::uuid end,
    (select auth.uid()), audit_action, tg_table_name, new.id,
    columns,
    case when tg_op = 'UPDATE' then (select jsonb_object_agg(key, value)
      from jsonb_each(before_row) where key = any(columns)) end,
    case when tg_op = 'INSERT' then after_row else (select jsonb_object_agg(key, value)
      from jsonb_each(after_row) where key = any(columns)) end,
    nullif(current_setting('app.change_reason', true), '')
  );
  return new;
end;
$$;

create function private.prevent_audit_mutation()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'La auditoría es inmutable' using errcode = '55000';
end;
$$;

create trigger set_audit_columns before insert or update on public.profiles
  for each row execute function private.set_audit_columns();
create trigger set_audit_columns before insert or update on public.organizations
  for each row execute function private.set_audit_columns();
create trigger set_audit_columns before insert or update on public.organization_members
  for each row execute function private.set_audit_columns();
create trigger set_audit_columns before insert or update on public.patient_assignments
  for each row execute function private.set_audit_columns();
-- Validar después de aplicar RLS evita revelar datos de otra organización mediante errores.
create trigger validate_assignment after insert or update on public.patient_assignments
  for each row execute function private.validate_assignment();
create trigger audit_row_change after insert or update on public.organization_members
  for each row execute function private.audit_row_change();
create trigger audit_row_change after insert or update on public.patient_assignments
  for each row execute function private.audit_row_change();

create trigger prevent_audit_row_mutation before update or delete on public.audit_logs
  for each row execute function private.prevent_audit_mutation();
create trigger prevent_audit_truncate before truncate on public.audit_logs
  for each statement execute function private.prevent_audit_mutation();

create function private.enforce_state_transition()
returns trigger language plpgsql set search_path = '' as $$
declare
  initial_status text;
  protected_columns text[];
  closed_statuses text[];
  rpc text := current_setting('app.via_rpc', true);
  before_row jsonb;
  after_row jsonb := to_jsonb(new);
  archive_only boolean;
  valid_transition boolean;
begin
  case tg_table_name
    when 'consultations', 'anthropometry_assessments' then
      initial_status := 'borrador';
      protected_columns := array['finalized_at', 'finalized_by'];
      closed_statuses := array['finalizada'];
    when 'calculation_methods' then
      initial_status := 'pendiente';
      protected_columns := array['approved_on', 'approved_by'];
      closed_statuses := array['aprobado', 'obsoleto'];
    when 'nutrition_plan_versions' then
      initial_status := 'borrador';
      protected_columns := array['approved_at', 'approved_by', 'delivered_at', 'delivered_by',
        'delivered_document_id', 'replaced_by_version_id'];
      closed_statuses := array['entregado', 'reemplazado', 'archivado'];
    else
      raise exception 'Tabla sin máquina de estados: %', tg_table_name;
  end case;

  if tg_op = 'INSERT' then
    return jsonb_populate_record(new, (after_row - protected_columns)
      || jsonb_build_object('status', initial_status)
      || (select jsonb_object_agg(column_name, null::text) from unnest(protected_columns) as column_name));
  end if;

  before_row := to_jsonb(old);
  if new.status is distinct from old.status then
    select exists (
      select 1 from (values
        ('consultations', 'borrador', 'finalizada', 'finalizar_consulta'),
        ('anthropometry_assessments', 'borrador', 'finalizada', 'finalizar_antropometria'),
        ('calculation_methods', 'pendiente', 'validacion', 'cambiar_estado_metodo'),
        ('calculation_methods', 'validacion', 'pendiente', 'cambiar_estado_metodo'),
        ('calculation_methods', 'pendiente', 'aprobado', 'aprobar_metodo'),
        ('calculation_methods', 'validacion', 'aprobado', 'aprobar_metodo'),
        ('calculation_methods', 'pendiente', 'obsoleto', 'cambiar_estado_metodo'),
        ('calculation_methods', 'validacion', 'obsoleto', 'cambiar_estado_metodo'),
        ('calculation_methods', 'aprobado', 'obsoleto', 'cambiar_estado_metodo'),
        ('nutrition_plan_versions', 'borrador', 'pendiente_revision', 'cambiar_estado_plan'),
        ('nutrition_plan_versions', 'pendiente_revision', 'borrador', 'cambiar_estado_plan'),
        ('nutrition_plan_versions', 'pendiente_revision', 'aprobado', 'cambiar_estado_plan'),
        ('nutrition_plan_versions', 'borrador', 'archivado', 'cambiar_estado_plan'),
        ('nutrition_plan_versions', 'pendiente_revision', 'archivado', 'cambiar_estado_plan'),
        ('nutrition_plan_versions', 'aprobado', 'archivado', 'cambiar_estado_plan'),
        ('nutrition_plan_versions', 'aprobado', 'entregado', 'marcar_plan_entregado'),
        ('nutrition_plan_versions', 'entregado', 'reemplazado', 'marcar_plan_entregado')
      ) as transition(table_name, source, destination, authorized_rpc)
      where transition.table_name = tg_table_name and transition.source = old.status::text
        and transition.destination = new.status::text and transition.authorized_rpc = rpc
    ) into valid_transition;
    if not valid_transition then
      raise exception 'Transición de estado no permitida' using errcode = '23514';
    end if;
    if (after_row - protected_columns - array['status', 'updated_at', 'updated_by'])
      is distinct from (before_row - protected_columns - array['status', 'updated_at', 'updated_by']) then
      raise exception 'La transición solo puede modificar el estado y sus metadatos' using errcode = '23514';
    end if;
    return new;
  end if;

  if exists (
    select 1 from unnest(protected_columns) as column_name
    where after_row -> column_name is distinct from before_row -> column_name
  ) then
    raise exception 'Las columnas de cierre solo cambian con el estado' using errcode = '23514';
  end if;

  archive_only := (after_row - array['archived_at', 'updated_at', 'updated_by'])
    is not distinct from (before_row - array['archived_at', 'updated_at', 'updated_by']);

  if old.status::text = any(closed_statuses) and not archive_only and not coalesce(
    rpc = 'corregir_registro' and old.status::text = 'finalizada'
      and tg_table_name in ('consultations', 'anthropometry_assessments'), false
  ) then
    raise exception 'El registro cerrado es de solo lectura' using errcode = '23514';
  end if;
  return new;
end;
$$;

create function private.guard_finalized_children()
returns trigger language plpgsql set search_path = '' as $$
declare
  parent_status text;
  parent_column text;
  parent_table text;
  previous_parent uuid;
  next_parent uuid;
  parent_id uuid;
begin
  case tg_table_name
    when 'body_measurements', 'bioimpedance_assessments' then
      parent_column := 'consultation_id';
      parent_table := 'consultations';
    when 'anthropometry_measurements', 'anthropometry_results' then
      parent_column := 'assessment_id';
      parent_table := 'anthropometry_assessments';
    else
      raise exception 'Tabla sin control de cierre: %', tg_table_name;
  end case;

  next_parent := (to_jsonb(new) ->> parent_column)::uuid;
  if tg_op = 'UPDATE' then
    previous_parent := (to_jsonb(old) ->> parent_column)::uuid;
  end if;

  -- También protege el registro anterior al desvincular una medición.
  for parent_id in
    select distinct id from unnest(array[previous_parent, next_parent]) as id
    where id is not null order by id
  loop
    execute format(
      'select status::text from public.%I where id = $1 and organization_id = $2 and patient_id = $3 for share',
      parent_table
    ) into parent_status using parent_id, new.organization_id, new.patient_id;
    if parent_status is null or (parent_status = 'finalizada'
      and current_setting('app.via_rpc', true) is distinct from 'corregir_registro') then
      raise exception 'El registro padre no permite cambios' using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.has_org_role(uuid, text[]), private.current_user_org_ids(),
  private.is_org_member(uuid), private.can_access_patient(uuid), private.can_view_profile(uuid)
  to authenticated;
