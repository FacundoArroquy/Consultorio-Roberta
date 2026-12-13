-- Biblioteca de material de consulta. Recurso del consultorio: no lleva patient_id y
-- un archivo solo se sube con la confirmación de que no contiene datos de pacientes.
create table public.library_resources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  title text not null check (length(btrim(title)) between 1 and 200),
  author text check (length(author) <= 200),
  year int check (year between 1800 and 2100),
  category text not null check (category in ('clinica','deporte','antropometria','celiaquia','diabetes',
    'lipidos','cardiovascular','suplementacion','educacion','recetas','guias')),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  description text check (length(description) <= 2000),
  reference text check (length(reference) <= 1000),
  storage_path text unique,
  external_url text check (external_url ~ '^https://[^\s]+$' and length(external_url) <= 500),
  license_notes text check (length(license_notes) <= 500),
  no_patient_data_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  check (storage_path is null or storage_path like organization_id::text || '/library/%'),
  check (storage_path is null or no_patient_data_confirmed),
  check (storage_path is not null or external_url is not null or reference is not null)
);
create index library_resources_org_category_idx on public.library_resources(organization_id, category);
create index library_resources_tags_idx on public.library_resources using gin (tags);

alter table public.library_resources enable row level security;
alter table public.library_resources force row level security;
revoke all on public.library_resources from public,anon,authenticated;
grant select on public.library_resources to authenticated;
grant insert (id,organization_id,title,author,year,category,tags,description,reference,storage_path,
  external_url,license_notes,no_patient_data_confirmed) on public.library_resources to authenticated;
grant update (title,author,year,category,tags,description,reference,external_url,license_notes,archived_at)
  on public.library_resources to authenticated;
create policy library_resources_select on public.library_resources for select to authenticated
  using (private.has_org_role(organization_id, array['admin','nutricionista']));
create policy library_resources_insert on public.library_resources for insert to authenticated
  with check (archived_at is null and private.has_org_role(organization_id, array['admin','nutricionista']));
create policy library_resources_update on public.library_resources for update to authenticated
  using (archived_at is null and private.has_org_role(organization_id, array['admin','nutricionista']))
  with check (private.has_org_role(organization_id, array['admin','nutricionista']));
create trigger set_audit_columns before insert or update on public.library_resources
  for each row execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.library_resources
  for each row execute function private.audit_row_change();
