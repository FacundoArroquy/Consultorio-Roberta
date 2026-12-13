-- Estudios de laboratorio: estudio, catálogo de analitos por organización y resultados informados.
-- Los derivados (no HDL, HOMA-IR) quedan bloqueados hasta resolver el pendiente profesional #6 (T6.4).
create table public.laboratory_studies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid,
  extracted_on date not null,
  reported_on date,
  laboratory_name text,
  study_type text,
  requesting_professional text,
  observations text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  check (reported_on is null or reported_on >= extracted_on),
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, consultation_id) references public.consultations(patient_id,id),
  unique (patient_id, id)
);

create table public.laboratory_analytes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  code text not null check (length(btrim(code)) > 0),
  name text not null check (length(btrim(name)) > 0),
  category text,
  result_kind text not null check (result_kind in ('numerico','cualitativo')),
  default_unit text,
  is_custom boolean not null default false,
  is_derived boolean not null default false,
  -- La FK a calculation_methods se agrega cuando exista esa tabla (T5.1).
  calculation_method_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  check (is_derived = (calculation_method_id is not null)),
  unique (organization_id, code),
  unique (organization_id, id)
);

create table public.laboratory_results (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  study_id uuid not null,
  analyte_id uuid not null,
  comparator text check (comparator in ('<','>')),
  numeric_value numeric check (numeric_value >= 0 and numeric_value < 'Infinity'::numeric),
  qualitative_value text check (length(btrim(qualitative_value)) > 0),
  unit text check (length(btrim(unit)) > 0),
  reference_low numeric check (reference_low < 'Infinity'::numeric),
  reference_high numeric check (reference_high < 'Infinity'::numeric),
  reference_text text,
  analytical_method text,
  observations text,
  origin text not null default 'informado' check (origin in ('informado','calculado')),
  calculation_method_id uuid,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  -- Un resultado es numérico o cualitativo, nunca ambos.
  check ((numeric_value is not null) <> (qualitative_value is not null)),
  check (numeric_value is null or unit is not null),
  check (comparator is null or numeric_value is not null),
  check (reference_low is null or reference_high is null or reference_low <= reference_high),
  check ((origin = 'calculado') = (calculation_method_id is not null)),
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, study_id) references public.laboratory_studies(patient_id,id),
  foreign key (organization_id, analyte_id) references public.laboratory_analytes(organization_id,id),
  unique (study_id, analyte_id)
);

create index laboratory_studies_patient_date_idx on public.laboratory_studies(patient_id, extracted_on desc);
create index laboratory_results_patient_analyte_idx on public.laboratory_results(patient_id, analyte_id);
create index laboratory_results_study_idx on public.laboratory_results(study_id);

-- El resultado debe coincidir con el tipo del analito.
create function private.validate_laboratory_result()
returns trigger language plpgsql security definer set search_path = '' as $$
declare kind text;
begin
  select result_kind into kind from public.laboratory_analytes
    where id = new.analyte_id and organization_id = new.organization_id and archived_at is null;
  if kind is null then
    raise exception 'Analito inaccesible' using errcode = '23503';
  end if;
  if kind = 'numerico' and new.numeric_value is null then
    raise exception 'El analito es numérico: falta el valor' using errcode = '23514';
  end if;
  if kind = 'cualitativo' and new.qualitative_value is null then
    raise exception 'El analito es cualitativo: falta el valor' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.validate_laboratory_result() from public, anon, authenticated;
create trigger validate_laboratory_result before insert or update of analyte_id, numeric_value, qualitative_value
  on public.laboratory_results for each row execute function private.validate_laboratory_result();

do $$
declare relation_name text;
begin
  foreach relation_name in array array['laboratory_studies','laboratory_analytes','laboratory_results'] loop
    execute format('alter table public.%I enable row level security',relation_name);
    execute format('alter table public.%I force row level security',relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated',relation_name);
    execute format('grant select on public.%I to authenticated',relation_name);
  end loop;
end;
$$;

create policy clinical_select on public.laboratory_studies for select to authenticated
  using (private.can_access_patient(patient_id));
create policy clinical_select on public.laboratory_results for select to authenticated
  using (private.can_access_patient(patient_id));
create policy catalog_select on public.laboratory_analytes for select to authenticated
  using (private.has_org_role(organization_id, array['admin','nutricionista']));

grant insert (id,organization_id,patient_id,consultation_id,extracted_on,reported_on,laboratory_name,study_type,
  requesting_professional,observations) on public.laboratory_studies to authenticated;
grant update (consultation_id,extracted_on,reported_on,laboratory_name,study_type,requesting_professional,
  observations,archived_at) on public.laboratory_studies to authenticated;
create policy clinical_insert on public.laboratory_studies for insert to authenticated
  with check (private.can_access_patient(patient_id));
create policy clinical_update on public.laboratory_studies for update to authenticated
  using (archived_at is null and private.can_access_patient(patient_id))
  with check (private.can_access_patient(patient_id));

-- Hasta T6.4 solo se cargan resultados informados por el laboratorio.
grant insert (id,organization_id,patient_id,study_id,analyte_id,comparator,numeric_value,qualitative_value,unit,
  reference_low,reference_high,reference_text,analytical_method,observations) on public.laboratory_results to authenticated;
grant update (analyte_id,comparator,numeric_value,qualitative_value,unit,reference_low,reference_high,
  reference_text,analytical_method,observations,archived_at) on public.laboratory_results to authenticated;
create policy clinical_insert on public.laboratory_results for insert to authenticated
  with check (private.can_access_patient(patient_id) and origin = 'informado');
create policy clinical_update on public.laboratory_results for update to authenticated
  using (archived_at is null and private.can_access_patient(patient_id))
  with check (private.can_access_patient(patient_id) and origin = 'informado');

-- Analitos personalizados: la organización amplía el catálogo; los del catálogo base no se tocan.
grant insert (id,organization_id,code,name,category,result_kind,default_unit,is_custom)
  on public.laboratory_analytes to authenticated;
create policy catalog_insert on public.laboratory_analytes for insert to authenticated
  with check (private.has_org_role(organization_id, array['admin','nutricionista'])
    and is_custom and not is_derived);

do $$
declare relation_name text;
begin
  foreach relation_name in array array['laboratory_studies','laboratory_results'] loop
    execute format('create trigger set_audit_columns before insert or update on public.%I for each row execute function private.set_audit_columns()',relation_name);
    execute format('create trigger audit_row_change after insert or update on public.%I for each row execute function private.audit_row_change()',relation_name);
  end loop;
end;
$$;
create trigger set_audit_columns before insert or update on public.laboratory_analytes
  for each row when (new.is_custom) execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.laboratory_analytes
  for each row when (new.is_custom) execute function private.audit_row_change();

-- Catálogo inicial, sembrado al crear la organización.
create function private.seed_laboratory_analytes(org uuid)
returns void language sql security definer set search_path = '' as $$
  insert into public.laboratory_analytes (organization_id, code, name, category, result_kind, default_unit)
  select org, code, name, category, kind, unit from (values
    ('glucemia','Glucemia','Glucídico','numerico','mg/dL'),
    ('insulina','Insulina','Glucídico','numerico','µUI/mL'),
    ('hba1c','HbA1c','Glucídico','numerico','%'),
    ('colesterol_total','Colesterol total','Lipídico','numerico','mg/dL'),
    ('hdl','HDL','Lipídico','numerico','mg/dL'),
    ('ldl','LDL','Lipídico','numerico','mg/dL'),
    ('trigliceridos','Triglicéridos','Lipídico','numerico','mg/dL'),
    ('ast','AST/GOT','Hepático','numerico','U/L'),
    ('alt','ALT/GPT','Hepático','numerico','U/L'),
    ('ggt','GGT','Hepático','numerico','U/L'),
    ('fosfatasa_alcalina','Fosfatasa alcalina','Hepático','numerico','U/L'),
    ('bilirrubina_total','Bilirrubina total','Hepático','numerico','mg/dL'),
    ('bilirrubina_directa','Bilirrubina directa','Hepático','numerico','mg/dL'),
    ('bilirrubina_indirecta','Bilirrubina indirecta','Hepático','numerico','mg/dL'),
    ('albumina','Albúmina','Hepático','numerico','g/dL'),
    ('creatinina','Creatinina','Renal','numerico','mg/dL'),
    ('urea','Urea','Renal','numerico','mg/dL'),
    ('filtrado_glomerular','Filtrado glomerular informado','Renal','numerico','mL/min/1,73 m²'),
    ('acido_urico','Ácido úrico','Renal','numerico','mg/dL'),
    ('sodio','Sodio','Ionograma','numerico','mEq/L'),
    ('potasio','Potasio','Ionograma','numerico','mEq/L'),
    ('hemoglobina','Hemoglobina','Hemograma','numerico','g/dL'),
    ('hematocrito','Hematocrito','Hemograma','numerico','%'),
    ('eritrocitos','Eritrocitos (GR)','Hemograma','numerico','millones/µL'),
    ('leucocitos','Leucocitos (GB)','Hemograma','numerico','/µL'),
    ('plaquetas','Plaquetas','Hemograma','numerico','/µL'),
    ('vcm','VCM','Hemograma','numerico','fL'),
    ('hcm','HCM','Hemograma','numerico','pg'),
    ('chcm','CHCM','Hemograma','numerico','g/dL'),
    ('hierro','Hierro','Hierro','numerico','µg/dL'),
    ('ferritina','Ferritina','Hierro','numerico','ng/mL'),
    ('transferrina','Transferrina','Hierro','numerico','mg/dL'),
    ('saturacion_transferrina','Saturación de transferrina','Hierro','numerico','%'),
    ('capacidad_fijacion_hierro','Capacidad de fijación de hierro','Hierro','numerico','µg/dL'),
    ('tsh','TSH','Tiroides','numerico','µUI/mL'),
    ('t4_libre','T4 libre','Tiroides','numerico','ng/dL'),
    ('t3_libre','T3 libre','Tiroides','numerico','pg/mL'),
    ('anticuerpos_tiroideos','Anticuerpos tiroideos','Tiroides','numerico','UI/mL'),
    ('vitamina_d','Vitamina D (25-OH)','Vitaminas y minerales','numerico','ng/mL'),
    ('vitamina_b12','Vitamina B12','Vitaminas y minerales','numerico','pg/mL'),
    ('folato','Folato','Vitaminas y minerales','numerico','ng/mL'),
    ('calcio','Calcio','Vitaminas y minerales','numerico','mg/dL'),
    ('magnesio','Magnesio','Vitaminas y minerales','numerico','mg/dL'),
    ('fosforo','Fósforo','Vitaminas y minerales','numerico','mg/dL'),
    ('zinc','Zinc','Vitaminas y minerales','numerico','µg/dL'),
    ('pcr','PCR','Inflamación','numerico','mg/L'),
    ('vsg','Eritrosedimentación (VSG)','Inflamación','numerico','mm/h'),
    ('anti_ttg_iga','Antitransglutaminasa IgA','Celiaquía','numerico','U/mL'),
    ('anti_ttg_igg','Antitransglutaminasa IgG','Celiaquía','numerico','U/mL'),
    ('antiendomisio_iga','Antiendomisio IgA','Celiaquía','cualitativo',null),
    ('antiendomisio_igg','Antiendomisio IgG','Celiaquía','cualitativo',null),
    ('iga_total','IgA total','Celiaquía','numerico','mg/dL'),
    ('gliadina_deamidada','Péptidos de gliadina deamidada','Celiaquía','numerico','U/mL')
  ) as catalog(code, name, category, kind, unit)
  on conflict (organization_id, code) do nothing;
$$;
revoke execute on function private.seed_laboratory_analytes(uuid) from public, anon, authenticated;

create function private.seed_laboratory_analytes_on_organization()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.seed_laboratory_analytes(new.id);
  return new;
end;
$$;
revoke execute on function private.seed_laboratory_analytes_on_organization() from public, anon, authenticated;
create trigger seed_laboratory_analytes after insert on public.organizations
  for each row execute function private.seed_laboratory_analytes_on_organization();

select private.seed_laboratory_analytes(id) from public.organizations;
