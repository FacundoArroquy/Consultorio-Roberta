-- El archivo original de un estudio de laboratorio se guarda en `documents` (bucket privado patient-files),
-- con el mismo flujo de dos pasos que los adjuntos de consulta: registrar, subir y confirmar.
alter table public.documents alter column consultation_id drop not null;
alter table public.documents add column laboratory_study_id uuid;
alter table public.documents drop constraint documents_document_type_check;
alter table public.documents add constraint documents_document_type_check
  check (document_type in ('adjunto_consulta','estudio'));
alter table public.documents add constraint documents_parent_check check (
  (document_type = 'adjunto_consulta' and consultation_id is not null and laboratory_study_id is null)
  or (document_type = 'estudio' and laboratory_study_id is not null and consultation_id is null));
alter table public.documents add constraint documents_laboratory_study_fkey
  foreign key (patient_id, laboratory_study_id) references public.laboratory_studies(patient_id,id);
create index documents_laboratory_study_idx on public.documents(laboratory_study_id)
  where laboratory_study_id is not null;

create function public.registrar_adjunto_estudio(p_id uuid,p_study_id uuid,p_title text,p_size int,p_mime text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  associated public.laboratory_studies;
  file_path text;
begin
  if p_mime is null or p_mime not in ('application/pdf','image/jpeg','image/png') then
    raise exception 'Tipo de archivo no permitido' using errcode='23514';
  end if;
  select * into associated from public.laboratory_studies where id=p_study_id
    and archived_at is null and private.can_access_patient(patient_id);
  if not found then raise exception 'Estudio inaccesible' using errcode='42501'; end if;
  file_path := associated.organization_id::text || '/' || associated.patient_id::text || '/' || p_id::text ||
    case p_mime when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end;
  insert into public.documents (id,organization_id,patient_id,laboratory_study_id,document_type,title,document_date,
    storage_path,size_bytes,mime_type)
  values (p_id,associated.organization_id,associated.patient_id,associated.id,'estudio',btrim(p_title),
    associated.extracted_on,file_path,p_size,p_mime)
  on conflict (id) do nothing;
  if not exists (select 1 from public.documents where id=p_id and created_by=auth.uid()
      and laboratory_study_id=p_study_id and document_type='estudio' and storage_path=file_path
      and size_bytes=p_size and title=btrim(p_title) and mime_type=p_mime and archived_at is null) then
    raise exception 'Adjunto inaccesible' using errcode='42501';
  end if;
  return file_path;
end;
$$;
revoke all on function public.registrar_adjunto_estudio(uuid,uuid,text,int,text) from public,anon;
grant execute on function public.registrar_adjunto_estudio(uuid,uuid,text,int,text) to authenticated;
