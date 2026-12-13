-- Recursos reutilizables del consultorio: bucket privado org-resources y planes base.
-- Son recursos de la organización, no datos de pacientes; el rol administrativo no accede.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('org-resources','org-resources',false,10485760,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

-- Ruta {organización}/{tipo}/{uuid}.{ext}; devuelve la organización o null si el formato no es válido.
create function private.org_resource_org(path text)
returns uuid language sql immutable set search_path = '' as $$
  select case when path ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/(branding|meal_templates|recipes|library)/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(pdf|jpg|png)$'
    then split_part(path,'/',1)::uuid end;
$$;
revoke all on function private.org_resource_org(text) from public,anon;
grant execute on function private.org_resource_org(text) to authenticated;

create policy org_resources_select on storage.objects for select to authenticated
  using (bucket_id='org-resources' and private.org_resource_org(name) is not null
    and private.has_org_role(private.org_resource_org(name), array['admin','nutricionista']));
create policy org_resources_insert on storage.objects for insert to authenticated
  with check (bucket_id='org-resources' and private.org_resource_org(name) is not null
    and private.has_org_role(private.org_resource_org(name), array['admin','nutricionista']));

create table public.meal_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  parent_template_id uuid,
  version_number int not null default 1 check (version_number >= 1),
  name text not null check (length(btrim(name)) between 1 and 120),
  objective text check (length(objective) <= 500),
  energy_kcal_day numeric check (energy_kcal_day >= 0 and energy_kcal_day < 'Infinity'::numeric),
  category text check (length(category) <= 80),
  preferences text check (length(preferences) <= 2000),
  restrictions text check (length(restrictions) <= 2000),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  storage_path text unique,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  unique (organization_id, id),
  foreign key (organization_id, parent_template_id) references public.meal_templates(organization_id, id),
  check (storage_path is null or storage_path like organization_id::text || '/meal_templates/%')
);
create index meal_templates_org_category_idx on public.meal_templates(organization_id, category);
create index meal_templates_tags_idx on public.meal_templates using gin (tags);

create function private.assign_template_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.parent_template_id is null then new.version_number := 1;
  else
    select version_number + 1 into new.version_number from public.meal_templates
      where id = new.parent_template_id and organization_id = new.organization_id;
  end if;
  return new;
end;
$$;
revoke execute on function private.assign_template_version() from public,anon,authenticated;
create trigger assign_version before insert on public.meal_templates
  for each row execute function private.assign_template_version();

alter table public.meal_templates enable row level security;
alter table public.meal_templates force row level security;
revoke all on public.meal_templates from public,anon,authenticated;
grant select on public.meal_templates to authenticated;
grant insert (id,organization_id,parent_template_id,name,objective,energy_kcal_day,category,preferences,
  restrictions,tags,storage_path) on public.meal_templates to authenticated;
grant update (name,objective,energy_kcal_day,category,preferences,restrictions,tags,storage_path,archived_at)
  on public.meal_templates to authenticated;
create policy meal_templates_select on public.meal_templates for select to authenticated
  using (private.has_org_role(organization_id, array['admin','nutricionista']));
create policy meal_templates_insert on public.meal_templates for insert to authenticated
  with check (archived_at is null and private.has_org_role(organization_id, array['admin','nutricionista']));
create policy meal_templates_update on public.meal_templates for update to authenticated
  using (archived_at is null and private.has_org_role(organization_id, array['admin','nutricionista']))
  with check (private.has_org_role(organization_id, array['admin','nutricionista']));
create trigger set_audit_columns before insert or update on public.meal_templates
  for each row execute function private.set_audit_columns();

-- Un plan de paciente puede partir de un plan base.
alter table public.nutrition_plan_versions add constraint nutrition_plan_versions_template_fk
  foreign key (meal_template_id) references public.meal_templates(id);
create trigger audit_row_change after insert or update on public.meal_templates
  for each row execute function private.audit_row_change();
