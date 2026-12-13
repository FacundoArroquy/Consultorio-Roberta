-- Documentos del paciente: más tipos, versiones encadenadas y archivado.
-- El archivo sigue el flujo registrar, subir y confirmar sobre el bucket privado patient-files.
alter table public.documents drop constraint documents_document_type_check;
alter table public.documents add constraint documents_document_type_check check (document_type in (
  'adjunto_consulta','estudio','derivacion','plan','intercambios','carnet','informe_evolucion',
  'informe_antropometria','comparativa_estudios','menu','otro'));
alter table public.documents drop constraint documents_parent_check;
alter table public.documents add constraint documents_parent_check check (
  (document_type <> 'adjunto_consulta' or (consultation_id is not null and laboratory_study_id is null))
  and (document_type <> 'estudio' or (laboratory_study_id is not null and consultation_id is null))
  and num_nonnulls(consultation_id, laboratory_study_id) <= 1);

alter table public.documents
  add column observations text,
  add column version_number int not null default 1 check (version_number >= 1),
  add column previous_version_id uuid references public.documents(id);
create unique index documents_previous_version_idx on public.documents(previous_version_id)
  where previous_version_id is not null;
create index documents_patient_date_idx on public.documents(patient_id, document_date desc);

-- Solo se editan título y observaciones, y se archiva. El archivo y sus metadatos no se tocan.
grant update (title, observations, archived_at) on public.documents to authenticated;
create policy documents_update on public.documents for update to authenticated
  using (archived_at is null and private.can_access_patient(patient_id))
  with check (private.can_access_patient(patient_id));

create function public.registrar_version_documento(
  p_id uuid, p_patient_id uuid, p_document_type text, p_title text, p_document_date date,
  p_consultation_id uuid, p_study_id uuid, p_observations text, p_size int, p_mime text,
  p_previous_version_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target public.patients;
  previous public.documents;
  next_version int := 1;
  file_path text;
begin
  if p_document_type is null or p_document_type not in
    ('adjunto_consulta','estudio','derivacion','plan','intercambios','menu','otro') then
    raise exception 'Tipo de documento no permitido' using errcode='23514';
  end if;
  if p_mime is null or p_mime not in ('application/pdf','image/jpeg','image/png') then
    raise exception 'Tipo de archivo no permitido' using errcode='23514';
  end if;
  select * into target from public.patients where id=p_patient_id and archived_at is null
    and private.can_access_patient(id);
  if not found then raise exception 'Paciente inaccesible' using errcode='42501'; end if;
  if p_consultation_id is not null and not exists (select 1 from public.consultations
      where id=p_consultation_id and patient_id=target.id and archived_at is null) then
    raise exception 'Consulta inaccesible' using errcode='42501';
  end if;
  if p_study_id is not null and not exists (select 1 from public.laboratory_studies
      where id=p_study_id and patient_id=target.id and archived_at is null) then
    raise exception 'Estudio inaccesible' using errcode='42501';
  end if;
  if p_previous_version_id is not null then
    select * into previous from public.documents where id=p_previous_version_id and patient_id=target.id
      and archived_at is null and confirmed_at is not null for update;
    if not found or previous.document_type <> p_document_type then
      raise exception 'Versión anterior inaccesible' using errcode='42501';
    end if;
    next_version := previous.version_number + 1;
  end if;
  file_path := target.organization_id::text || '/' || target.id::text || '/' || p_id::text ||
    case p_mime when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end;
  insert into public.documents (id,organization_id,patient_id,consultation_id,laboratory_study_id,document_type,
    title,document_date,observations,storage_path,size_bytes,mime_type,version_number,previous_version_id)
  values (p_id,target.organization_id,target.id,p_consultation_id,p_study_id,p_document_type,btrim(p_title),
    p_document_date,nullif(btrim(p_observations),''),file_path,p_size,p_mime,next_version,p_previous_version_id)
  on conflict (id) do nothing;
  if not exists (select 1 from public.documents where id=p_id and created_by=auth.uid()
      and patient_id=target.id and document_type=p_document_type and storage_path=file_path
      and size_bytes=p_size and title=btrim(p_title) and mime_type=p_mime and archived_at is null) then
    raise exception 'Documento inaccesible' using errcode='42501';
  end if;
  return file_path;
end;
$$;
revoke all on function public.registrar_version_documento(uuid,uuid,text,text,date,uuid,uuid,text,int,text,uuid)
  from public,anon;
grant execute on function public.registrar_version_documento(uuid,uuid,text,text,date,uuid,uuid,text,int,text,uuid)
  to authenticated;
