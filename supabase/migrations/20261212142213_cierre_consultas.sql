create function public.finalizar_consulta(p_consultation_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.consultations;
begin
  select * into target from public.consultations
    where id=p_consultation_id and archived_at is null and private.can_access_patient(patient_id)
    for update;
  if not found then raise exception 'Consulta inaccesible' using errcode='42501'; end if;
  if target.status = 'finalizada' then return target.id; end if;
  perform set_config('app.via_rpc','finalizar_consulta',true);
  update public.consultations set status='finalizada',finalized_at=now(),finalized_by=auth.uid()
    where id=target.id;
  perform set_config('app.via_rpc','',true);
  return target.id;
end;
$$;
revoke all on function public.finalizar_consulta(uuid) from public,anon;
grant execute on function public.finalizar_consulta(uuid) to authenticated;

create function public.corregir_registro(p_table text, p_record_id uuid, p_changes jsonb, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  consultation public.consultations;
  body public.body_measurements;
  omron public.bioimpedance_assessments;
  allowed text[];
begin
  if length(btrim(coalesce(p_reason,''))) < 10 then
    raise exception 'Ingresá un motivo de al menos 10 caracteres' using errcode='22023';
  end if;
  if p_changes is null or jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb then
    raise exception 'Ingresá campos para corregir' using errcode='22023';
  end if;
  case p_table
    when 'consultations' then allowed := array['consultation_at','consultation_type','reason','clinical_evolution','symptoms','adherence','difficulties','changes','indications','next_control_on','observations','energy_kcal_day','protein_g_day','carbs_g_day','fat_g_day','fiber_g_day','hydration','requirements_notes','reference_weight_kg'];
    when 'body_measurements' then allowed := array['measured_on','weight_kg','height_cm','waist_cm','hip_cm','systolic_mmhg','diastolic_mmhg','heart_rate_bpm','observations'];
    when 'bioimpedance_assessments' then allowed := array['measured_on','device_model','weight_kg','body_fat_pct','skeletal_muscle_pct','visceral_fat_level','measurement_conditions','observations'];
    else raise exception 'Tabla fuera del alcance de esta corrección' using errcode='22023';
  end case;
  if exists (select 1 from jsonb_object_keys(p_changes) as key where not key = any(allowed)) then
    raise exception 'Campo fuera del alcance de esta corrección' using errcode='22023';
  end if;
  perform set_config('app.change_reason',btrim(p_reason),true);
  perform set_config('app.via_rpc','corregir_registro',true);
  case p_table
    when 'consultations' then
      select * into consultation from public.consultations
        where id=p_record_id and archived_at is null and private.can_access_patient(patient_id) and status='finalizada'
        for update;
      if not found then raise exception 'Registro cerrado inaccesible' using errcode='42501'; end if;
      consultation := jsonb_populate_record(consultation,p_changes);
      update public.consultations set
        consultation_at=consultation.consultation_at,
        consultation_type=consultation.consultation_type,
        reason=consultation.reason,
        clinical_evolution=consultation.clinical_evolution,
        symptoms=consultation.symptoms,
        adherence=consultation.adherence,
        difficulties=consultation.difficulties,
        changes=consultation.changes,
        indications=consultation.indications,
        next_control_on=consultation.next_control_on,
        observations=consultation.observations,
        energy_kcal_day=consultation.energy_kcal_day,
        protein_g_day=consultation.protein_g_day,
        carbs_g_day=consultation.carbs_g_day,
        fat_g_day=consultation.fat_g_day,
        fiber_g_day=consultation.fiber_g_day,
        hydration=consultation.hydration,
        requirements_notes=consultation.requirements_notes,
        reference_weight_kg=consultation.reference_weight_kg
        where id=p_record_id;
    when 'body_measurements' then
      select * into body from public.body_measurements
        where id=p_record_id and archived_at is null and private.can_access_patient(patient_id) and exists (select 1 from public.consultations parent where parent.id=body_measurements.consultation_id and parent.status='finalizada' and parent.archived_at is null)
        for update;
      if not found then raise exception 'Registro cerrado inaccesible' using errcode='42501'; end if;
      body := jsonb_populate_record(body,p_changes);
      update public.body_measurements set
        measured_on=body.measured_on,
        weight_kg=body.weight_kg,
        height_cm=body.height_cm,
        waist_cm=body.waist_cm,
        hip_cm=body.hip_cm,
        systolic_mmhg=body.systolic_mmhg,
        diastolic_mmhg=body.diastolic_mmhg,
        heart_rate_bpm=body.heart_rate_bpm,
        observations=body.observations
        where id=p_record_id;
    when 'bioimpedance_assessments' then
      select * into omron from public.bioimpedance_assessments
        where id=p_record_id and archived_at is null and private.can_access_patient(patient_id) and exists (select 1 from public.consultations parent where parent.id=bioimpedance_assessments.consultation_id and parent.status='finalizada' and parent.archived_at is null)
        for update;
      if not found then raise exception 'Registro cerrado inaccesible' using errcode='42501'; end if;
      omron := jsonb_populate_record(omron,p_changes);
      update public.bioimpedance_assessments set
        measured_on=omron.measured_on,
        device_model=omron.device_model,
        weight_kg=omron.weight_kg,
        body_fat_pct=omron.body_fat_pct,
        skeletal_muscle_pct=omron.skeletal_muscle_pct,
        visceral_fat_level=omron.visceral_fat_level,
        measurement_conditions=omron.measurement_conditions,
        observations=omron.observations
        where id=p_record_id;
  end case;
  perform set_config('app.via_rpc','',true);
  perform set_config('app.change_reason','',true);
  return p_record_id;
end;
$$;
revoke all on function public.corregir_registro(text,uuid,jsonb,text) from public,anon;
grant execute on function public.corregir_registro(text,uuid,jsonb,text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('patient-files','patient-files',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid not null,
  document_type text not null default 'adjunto_consulta' check (document_type='adjunto_consulta'),
  title text not null check (length(btrim(title))>0),
  document_date date not null,
  storage_bucket text not null default 'patient-files' check (storage_bucket='patient-files'),
  storage_path text not null unique,
  size_bytes int not null check (size_bytes between 1 and 10485760),
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  foreign key (organization_id,patient_id) references public.patients(organization_id,id),
  foreign key (patient_id,consultation_id) references public.consultations(patient_id,id),
  check (storage_path=organization_id::text || '/' || patient_id::text || '/' || id::text ||
    case mime_type when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' else '.png' end)
);
create index documents_consultation_idx on public.documents(consultation_id);
alter table public.documents enable row level security;
alter table public.documents force row level security;
revoke all on public.documents from public,anon,authenticated;
grant select on public.documents to authenticated;
create policy clinical_select on public.documents for select to authenticated
  using (private.can_access_patient(patient_id));
create trigger set_audit_columns before insert or update on public.documents
  for each row execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.documents
  for each row execute function private.audit_row_change();

create policy consultation_file_upload on storage.objects for insert to authenticated
  with check (bucket_id='patient-files' and exists (
    select 1 from public.documents d where d.storage_path=name and d.storage_bucket=bucket_id
      and d.created_by=auth.uid() and d.archived_at is null and d.confirmed_at is null
      and private.can_access_patient(d.patient_id)
  ));
create policy consultation_file_read on storage.objects for select to authenticated
  using (bucket_id='patient-files' and exists (
    select 1 from public.documents d where d.storage_path=name and d.storage_bucket=bucket_id
      and d.archived_at is null and (d.confirmed_at is not null or d.created_by=auth.uid())
      and private.can_access_patient(d.patient_id)
  ));

create function public.registrar_adjunto_consulta(p_id uuid,p_consultation_id uuid,p_title text,p_size int,p_mime text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  associated public.consultations;
  file_path text;
begin
  select * into associated from public.consultations where id=p_consultation_id
    and archived_at is null and private.can_access_patient(patient_id);
  if not found then raise exception 'Consulta inaccesible' using errcode='42501'; end if;
  file_path := associated.organization_id::text || '/' || associated.patient_id::text || '/' || p_id::text ||
    case p_mime when 'application/pdf' then '.pdf' when 'image/jpeg' then '.jpg' when 'image/png' then '.png' end;
  insert into public.documents (id,organization_id,patient_id,consultation_id,title,document_date,storage_path,size_bytes,mime_type)
  values (p_id,associated.organization_id,associated.patient_id,associated.id,btrim(p_title),
    (associated.consultation_at at time zone 'America/Argentina/Buenos_Aires')::date,file_path,p_size,p_mime)
  on conflict (id) do nothing;
  if not exists (select 1 from public.documents where id=p_id and created_by=auth.uid()
      and consultation_id=p_consultation_id and storage_path=file_path and size_bytes=p_size
      and title=btrim(p_title) and mime_type=p_mime and archived_at is null) then
    raise exception 'Adjunto inaccesible' using errcode='42501';
  end if;
  return file_path;
end;
$$;

create function public.confirmar_adjunto_consulta(p_document_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.documents;
begin
  select * into target from public.documents where id=p_document_id and created_by=auth.uid()
    and archived_at is null and private.can_access_patient(patient_id) for update;
  if not found then raise exception 'Adjunto inaccesible' using errcode='42501'; end if;
  if target.confirmed_at is not null then return target.id; end if;
  if not exists (
    select 1 from storage.objects where bucket_id=target.storage_bucket and name=target.storage_path
      and metadata->>'mimetype'=target.mime_type and metadata->>'size'=target.size_bytes::text
  ) then raise exception 'Falta el archivo o sus metadatos no coinciden' using errcode='23514'; end if;
  update public.documents set confirmed_at=now() where id=target.id;
  return target.id;
end;
$$;
revoke all on function public.registrar_adjunto_consulta(uuid,uuid,text,int,text),
  public.confirmar_adjunto_consulta(uuid) from public,anon;
grant execute on function public.registrar_adjunto_consulta(uuid,uuid,text,int,text),
  public.confirmar_adjunto_consulta(uuid) to authenticated;
