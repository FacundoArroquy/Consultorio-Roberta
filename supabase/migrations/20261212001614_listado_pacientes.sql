create index patients_active_status_idx
  on public.patients (organization_id, status) where archived_at is null;
create index patients_name_idx on public.patients (organization_id, last_name, first_name, id);
create index patients_national_id_idx
  on public.patients (organization_id, national_id) where national_id is not null;
create index patients_birth_date_idx on public.patients (organization_id, birth_date);

-- T3.2 y T8.1 conectan las consultas y agenda nuevas conservando el contrato de la vista.
create view public.v_patient_list with (security_invoker = true) as
select p.id, p.organization_id, p.first_name, p.last_name,
  private.edad_en_fecha(p.birth_date, (now() at time zone 'America/Argentina/Buenos_Aires')::date) as age_years,
  case when p.archived_at is not null then 'archivado' else p.status end as status,
  p.archived_at, p.responsible_professional_id, profile.full_name as responsible_name,
  null::date as first_consultation_on, null::date as last_consultation_on,
  null::timestamptz as next_appointment_at
from public.patients as p
left join public.profiles as profile on profile.id = p.responsible_professional_id;

revoke all on public.v_patient_list from public, anon, authenticated;
grant select on public.v_patient_list to authenticated;

create function private.normalize_patient_name(value text)
returns text language sql immutable strict set search_path = '' as $$
  select lower(regexp_replace(btrim(value), '[[:space:]]+', ' ', 'g'));
$$;
revoke all on function private.normalize_patient_name(text) from public, anon;
grant execute on function private.normalize_patient_name(text) to authenticated;

-- POST permite enviar el término de búsqueda sin incluir nombres o DNI en la URL.
create function public.listar_pacientes(
  p_organization_id uuid, p_status text default 'activo', p_professional_id uuid default null,
  p_search text default null
) returns setof public.v_patient_list
language sql stable security invoker set search_path = '' as $$
  with term as (
    select private.normalize_patient_name(p_search) as name,
      case when p_search ~ '^[0-9.[:space:]-]+$' then regexp_replace(p_search, '[^0-9]', '', 'g') end as dni
  )
  select listing.*
  from public.v_patient_list as listing
  join public.patients as p on p.organization_id = listing.organization_id and p.id = listing.id
  cross join term
  where listing.organization_id = p_organization_id and listing.status = p_status
    and (p_professional_id is null or listing.responsible_professional_id = p_professional_id)
    and (term.name is null or term.name = '' or (
      length(term.name) between 2 and 160 and (
        strpos(private.normalize_patient_name(p.first_name || ' ' || p.last_name), term.name) > 0
        or strpos(private.normalize_patient_name(p.last_name || ' ' || p.first_name), term.name) > 0
        or (length(term.dni) >= 2 and strpos(p.national_id, term.dni) > 0)
      )
    ));
$$;

create function public.buscar_duplicados_paciente(
  p_organization_id uuid, p_first_name text, p_last_name text, p_birth_date date,
  p_national_id text default null, p_patient_id uuid default null
) returns table (id uuid, first_name text, last_name text, birth_date date)
language sql stable security invoker set search_path = '' as $$
  select p.id, p.first_name, p.last_name, p.birth_date
  from public.patients as p
  where p.organization_id = p_organization_id and p.id is distinct from p_patient_id
    and (
      (nullif(btrim(p_national_id), '') is not null and p.national_id = btrim(p_national_id))
      or (
        p.birth_date = p_birth_date
        and private.normalize_patient_name(p.first_name) = private.normalize_patient_name(p_first_name)
        and private.normalize_patient_name(p.last_name) = private.normalize_patient_name(p_last_name)
      )
    )
  order by p.last_name, p.first_name, p.id
  limit 5;
$$;

create function public.cambiar_archivo_paciente(
  p_organization_id uuid, p_patient_id uuid, p_archive boolean, p_expected_archived_at timestamptz default null
) returns timestamptz
language plpgsql security invoker set search_path = '' as $$
declare
  archived timestamptz;
begin
  if not private.has_org_role(p_organization_id, array['admin', 'nutricionista']) then
    raise exception 'El rol no puede archivar ni restaurar pacientes' using errcode = '42501';
  end if;

  update public.patients
  set archived_at = case when p_archive then coalesce(archived_at, now()) else null end,
    status = case when not p_archive and status = 'archivado' then 'activo' else status end
  where organization_id = p_organization_id and id = p_patient_id
    and (p_expected_archived_at is null or archived_at = p_expected_archived_at)
  returning archived_at into archived;

  if not found then
    raise exception 'No encontramos este paciente o su estado ya cambió' using errcode = 'P0002';
  end if;
  return archived;
end;
$$;

revoke all on function public.listar_pacientes(uuid, text, uuid, text),
  public.buscar_duplicados_paciente(uuid, text, text, date, text, uuid),
  public.cambiar_archivo_paciente(uuid, uuid, boolean, timestamptz) from public, anon;
grant execute on function public.listar_pacientes(uuid, text, uuid, text),
  public.buscar_duplicados_paciente(uuid, text, text, date, text, uuid),
  public.cambiar_archivo_paciente(uuid, uuid, boolean, timestamptz) to authenticated;
