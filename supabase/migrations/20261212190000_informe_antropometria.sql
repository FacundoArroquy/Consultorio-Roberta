-- Informe A4 antropométrico: cada PDF entregado es una versión inmutable en Storage privado.
-- Una corrección se registra como una versión nueva; nunca se reemplaza el archivo anterior.
create table public.anthropometry_report_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  assessment_id uuid not null,
  version_number int not null check (version_number >= 1),
  storage_bucket text not null default 'patient-files' check (storage_bucket='patient-files'),
  storage_path text not null unique,
  size_bytes int not null check (size_bytes between 1 and 10485760),
  checksum_sha256 text not null check (checksum_sha256 ~ '^[0-9a-f]{64}$'),
  snapshot jsonb not null check (jsonb_typeof(snapshot)='object'),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  foreign key (organization_id,patient_id) references public.patients(organization_id,id),
  foreign key (patient_id,assessment_id) references public.anthropometry_assessments(patient_id,id),
  unique (patient_id,version_number),
  check (storage_path=organization_id::text || '/' || patient_id::text || '/antropometria-' || id::text || '.pdf')
);
create index anthropometry_report_versions_assessment_idx on public.anthropometry_report_versions(assessment_id);
alter table public.anthropometry_report_versions enable row level security;
alter table public.anthropometry_report_versions force row level security;
revoke all on public.anthropometry_report_versions from public,anon,authenticated;
grant select on public.anthropometry_report_versions to authenticated;
create policy clinical_select on public.anthropometry_report_versions for select to authenticated
  using (private.can_access_patient(patient_id));
create trigger audit_row_change after insert on public.anthropometry_report_versions
  for each row execute function private.audit_row_change();
create trigger prevent_version_mutation before update or delete on public.anthropometry_report_versions
  for each row execute function private.prevent_version_mutation();
create trigger prevent_version_truncate before truncate on public.anthropometry_report_versions
  for each statement execute function private.prevent_version_mutation();

create function private.anthropometry_report_path_patient(path text)
returns uuid language sql immutable set search_path = '' as $$
  select case when path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/antropometria-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.pdf$'
    then split_part(path,'/',2)::uuid end;
$$;

create function private.can_upload_anthropometry_report(path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.patients p
    where p.id=private.anthropometry_report_path_patient(path) and p.organization_id::text=split_part(path,'/',1)
      and private.can_access_patient(p.id)
  );
$$;
revoke all on function private.can_upload_anthropometry_report(text) from public,anon;
grant execute on function private.can_upload_anthropometry_report(text) to authenticated;

create policy anthropometry_report_upload on storage.objects for insert to authenticated
  with check (bucket_id='patient-files' and private.can_upload_anthropometry_report(name));
create policy anthropometry_report_read on storage.objects for select to authenticated
  using (bucket_id='patient-files' and exists (
    select 1 from public.anthropometry_report_versions v where v.storage_path=name and v.storage_bucket=bucket_id
      and private.can_access_patient(v.patient_id)
  ));

create function public.registrar_informe_antropometria(
  p_id uuid,p_patient_id uuid,p_assessment_id uuid,p_size int,p_checksum text,p_snapshot jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  target public.patients;
  assessment public.anthropometry_assessments;
  file_path text;
  existing public.anthropometry_report_versions;
  next_version int;
begin
  select * into target from public.patients where id=p_patient_id and archived_at is null
    and private.can_access_patient(id) for update;
  if not found then raise exception 'Paciente inaccesible' using errcode='42501'; end if;
  select * into assessment from public.anthropometry_assessments
    where id=p_assessment_id and patient_id=target.id and archived_at is null;
  if not found then raise exception 'Evaluación inaccesible' using errcode='42501'; end if;
  if assessment.status <> 'finalizada' then
    raise exception 'Solo se entrega el informe de una evaluación finalizada' using errcode='23514';
  end if;
  file_path := target.organization_id::text || '/' || target.id::text || '/antropometria-' || p_id::text || '.pdf';
  select * into existing from public.anthropometry_report_versions where id=p_id;
  if found then
    if existing.patient_id=target.id and existing.created_by=auth.uid() and existing.storage_path=file_path then
      return existing.version_number;
    end if;
    raise exception 'Versión inaccesible' using errcode='42501';
  end if;
  if not exists (
    select 1 from storage.objects where bucket_id='patient-files' and name=file_path
      and metadata->>'mimetype'='application/pdf' and metadata->>'size'=p_size::text
  ) then raise exception 'Falta el archivo o sus metadatos no coinciden' using errcode='23514'; end if;
  select coalesce(max(version_number),0)+1 into next_version
    from public.anthropometry_report_versions where patient_id=target.id;
  insert into public.anthropometry_report_versions
    (id,organization_id,patient_id,assessment_id,version_number,storage_path,size_bytes,checksum_sha256,snapshot)
  values (p_id,target.organization_id,target.id,assessment.id,next_version,file_path,p_size,p_checksum,p_snapshot);
  return next_version;
end;
$$;
revoke all on function public.registrar_informe_antropometria(uuid,uuid,uuid,int,text,jsonb) from public,anon;
grant execute on function public.registrar_informe_antropometria(uuid,uuid,uuid,int,text,jsonb) to authenticated;
