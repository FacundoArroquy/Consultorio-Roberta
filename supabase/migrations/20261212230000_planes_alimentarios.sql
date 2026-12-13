-- Planes alimentarios versionados (elaborados fuera del sistema, en el Excel Garavaglia).
-- El estado solo cambia con las RPC cambiar_estado_plan y marcar_plan_entregado.
alter table public.documents add column delivered_at timestamptz;
alter table public.documents add constraint documents_patient_id_key unique (patient_id, id);
drop policy documents_update on public.documents;
-- Un documento entregado es inmutable: no se edita ni se archiva.
create policy documents_update on public.documents for update to authenticated
  using (archived_at is null and delivered_at is null and private.can_access_patient(patient_id))
  with check (private.can_access_patient(patient_id));

create table public.nutrition_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid,
  title text not null check (length(btrim(title)) > 0),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, consultation_id) references public.consultations(patient_id,id),
  unique (patient_id, id)
);

create table public.nutrition_plan_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  plan_id uuid not null,
  -- Lo asigna el trigger assign_version_number; el valor por defecto solo sirve a los tipos generados.
  version_number int not null default 1 check (version_number >= 1),
  status text not null default 'borrador' check (status in
    ('borrador','pendiente_revision','aprobado','entregado','reemplazado','archivado')),
  plan_date date not null,
  objective text,
  energy_kcal_day numeric check (energy_kcal_day >= 0 and energy_kcal_day < 'Infinity'::numeric),
  protein_g_day numeric check (protein_g_day >= 0 and protein_g_day < 'Infinity'::numeric),
  carbs_g_day numeric check (carbs_g_day >= 0 and carbs_g_day < 'Infinity'::numeric),
  fat_g_day numeric check (fat_g_day >= 0 and fat_g_day < 'Infinity'::numeric),
  exchanges_distribution text,
  exchanges_document_id uuid,
  indications text,
  food_guide text,
  complementary_menu text,
  -- Las FK a menús semanales y planes base se agregan con la Fase 8.
  weekly_menu_id uuid,
  meal_template_id uuid,
  external_pdf_document_id uuid,
  delivered_document_id uuid,
  approved_at timestamptz,
  approved_by uuid references public.profiles(id),
  delivered_at timestamptz,
  delivered_by uuid references public.profiles(id),
  replaced_by_version_id uuid references public.nutrition_plan_versions(id),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  check ((status in ('aprobado','entregado','reemplazado')) = (approved_at is not null) or status = 'archivado'),
  check ((status in ('entregado','reemplazado')) = (delivered_document_id is not null and delivered_at is not null)
    or status = 'archivado'),
  foreign key (organization_id, patient_id) references public.patients(organization_id,id),
  foreign key (patient_id, plan_id) references public.nutrition_plans(patient_id,id),
  foreign key (patient_id, exchanges_document_id) references public.documents(patient_id,id),
  foreign key (patient_id, external_pdf_document_id) references public.documents(patient_id,id),
  foreign key (patient_id, delivered_document_id) references public.documents(patient_id,id),
  unique (plan_id, version_number),
  unique (patient_id, id)
);
-- Como máximo una versión entregada vigente por plan.
create unique index nutrition_plan_versions_delivered_idx on public.nutrition_plan_versions(plan_id)
  where status = 'entregado';
create index nutrition_plans_patient_idx on public.nutrition_plans(patient_id);
create index nutrition_plan_versions_patient_status_idx on public.nutrition_plan_versions(patient_id, status);
create index nutrition_plan_versions_org_status_idx on public.nutrition_plan_versions(organization_id, status);

create function private.assign_plan_version_number()
returns trigger language plpgsql set search_path = '' as $$
begin
  select coalesce(max(version_number),0) + 1 into new.version_number
    from public.nutrition_plan_versions where plan_id = new.plan_id;
  return new;
end;
$$;
revoke execute on function private.assign_plan_version_number() from public, anon, authenticated;
create trigger assign_version_number before insert on public.nutrition_plan_versions
  for each row execute function private.assign_plan_version_number();

-- Los archivos asociados deben ser del tipo esperado, estar confirmados y no archivados.
create function private.validate_plan_documents()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.external_pdf_document_id is not null and not exists (
    select 1 from public.documents where id = new.external_pdf_document_id and document_type = 'plan'
      and confirmed_at is not null and archived_at is null) then
    raise exception 'El PDF externo debe ser un documento de tipo plan' using errcode = '23514';
  end if;
  if new.exchanges_document_id is not null and not exists (
    select 1 from public.documents where id = new.exchanges_document_id and document_type = 'intercambios'
      and confirmed_at is not null and archived_at is null) then
    raise exception 'El archivo de intercambios debe ser un documento de tipo intercambios' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.validate_plan_documents() from public, anon, authenticated;
create trigger validate_plan_documents before insert or update of external_pdf_document_id, exchanges_document_id
  on public.nutrition_plan_versions for each row execute function private.validate_plan_documents();

do $$
declare relation_name text;
begin
  foreach relation_name in array array['nutrition_plans','nutrition_plan_versions'] loop
    execute format('alter table public.%I enable row level security',relation_name);
    execute format('alter table public.%I force row level security',relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated',relation_name);
    execute format('grant select on public.%I to authenticated',relation_name);
    execute format('create policy clinical_select on public.%I for select to authenticated using (private.can_access_patient(patient_id))',relation_name);
    execute format('create policy clinical_insert on public.%I for insert to authenticated with check (private.can_access_patient(patient_id))',relation_name);
    execute format('create trigger set_audit_columns before insert or update on public.%I for each row execute function private.set_audit_columns()',relation_name);
    execute format('create trigger audit_row_change after insert or update on public.%I for each row execute function private.audit_row_change()',relation_name);
  end loop;
end;
$$;

grant insert (id,organization_id,patient_id,consultation_id,title) on public.nutrition_plans to authenticated;
grant update (consultation_id,title,archived_at) on public.nutrition_plans to authenticated;
create policy plan_update on public.nutrition_plans for update to authenticated
  using (archived_at is null and private.can_access_patient(patient_id))
  with check (private.can_access_patient(patient_id));

-- Sin UPDATE a nivel tabla: el estado y las columnas de cierre no se escriben desde el cliente.
grant insert (id,organization_id,patient_id,plan_id,plan_date,objective,energy_kcal_day,protein_g_day,
  carbs_g_day,fat_g_day,exchanges_distribution,exchanges_document_id,indications,food_guide,complementary_menu,
  weekly_menu_id,meal_template_id,external_pdf_document_id) on public.nutrition_plan_versions to authenticated;
grant update (plan_date,objective,energy_kcal_day,protein_g_day,carbs_g_day,fat_g_day,exchanges_distribution,
  exchanges_document_id,indications,food_guide,complementary_menu,weekly_menu_id,meal_template_id,
  external_pdf_document_id,archived_at) on public.nutrition_plan_versions to authenticated;
create policy content_update on public.nutrition_plan_versions for update to authenticated
  using (status in ('borrador','pendiente_revision','aprobado') and archived_at is null
    and private.can_access_patient(patient_id))
  with check (private.can_access_patient(patient_id));

create trigger enforce_state_transition before insert or update on public.nutrition_plan_versions
  for each row execute function private.enforce_state_transition();

create function public.cambiar_estado_plan(p_version_id uuid, p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.nutrition_plan_versions;
begin
  if p_status is null or p_status not in ('borrador','pendiente_revision','aprobado','archivado') then
    raise exception 'Estado destino no permitido' using errcode = '22023';
  end if;
  select * into target from public.nutrition_plan_versions
    where id = p_version_id and archived_at is null and private.can_access_patient(patient_id) for update;
  if not found then raise exception 'Versión inaccesible' using errcode = '42501'; end if;
  if target.status = p_status then return target.id; end if;
  perform set_config('app.via_rpc','cambiar_estado_plan',true);
  update public.nutrition_plan_versions set
    status = p_status,
    approved_at = case when p_status = 'aprobado' then now() else approved_at end,
    approved_by = case when p_status = 'aprobado' then auth.uid() else approved_by end
  where id = target.id;
  perform set_config('app.via_rpc','',true);
  return target.id;
end;
$$;

create function public.marcar_plan_entregado(p_version_id uuid, p_document_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target public.nutrition_plan_versions;
  delivered public.documents;
  previous_id uuid;
begin
  select * into target from public.nutrition_plan_versions
    where id = p_version_id and archived_at is null and private.can_access_patient(patient_id) for update;
  if not found then raise exception 'Versión inaccesible' using errcode = '42501'; end if;
  if target.status <> 'aprobado' then
    raise exception 'Solo se entrega una versión aprobada' using errcode = '23514';
  end if;
  select * into delivered from public.documents
    where id = p_document_id and patient_id = target.patient_id and archived_at is null
      and confirmed_at is not null and delivered_at is null and mime_type = 'application/pdf'
      and document_type = 'plan' for update;
  if not found then
    raise exception 'El PDF entregado debe ser un documento de tipo plan, en PDF y sin entregar' using errcode = '23514';
  end if;
  perform set_config('app.via_rpc','marcar_plan_entregado',true);
  select id into previous_id from public.nutrition_plan_versions
    where plan_id = target.plan_id and status = 'entregado' for update;
  if previous_id is not null then
    update public.nutrition_plan_versions set status = 'reemplazado', replaced_by_version_id = target.id
      where id = previous_id;
  end if;
  update public.nutrition_plan_versions set status = 'entregado', delivered_at = now(),
    delivered_by = auth.uid(), delivered_document_id = delivered.id
    where id = target.id;
  update public.documents set delivered_at = now() where id = delivered.id;
  perform set_config('app.via_rpc','',true);
  return target.id;
end;
$$;
revoke all on function public.cambiar_estado_plan(uuid,text), public.marcar_plan_entregado(uuid,uuid) from public, anon;
grant execute on function public.cambiar_estado_plan(uuid,text), public.marcar_plan_entregado(uuid,uuid) to authenticated;
