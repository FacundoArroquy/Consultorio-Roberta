-- Menús semanales reutilizables: grilla lunes a domingo por tipo de comida.
create table public.weekly_menus (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  category text check (length(category) <= 80),
  -- true = menú complementario: la vista y el PDF no muestran ingredientes ni cantidades.
  hide_quantities boolean not null default false,
  notes text check (length(notes) <= 2000),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  unique (organization_id, id)
);
create index weekly_menus_org_category_idx on public.weekly_menus(organization_id, category);
create index weekly_menus_tags_idx on public.weekly_menus using gin (tags);

create table public.weekly_menu_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  weekly_menu_id uuid not null,
  day_of_week int not null check (day_of_week between 1 and 7),
  meal_type text not null check (meal_type in ('desayuno','almuerzo','merienda','cena','colacion')),
  preparation text check (length(preparation) <= 2000),
  ingredients text check (length(ingredients) <= 2000),
  notes text check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  foreign key (organization_id, weekly_menu_id) references public.weekly_menus(organization_id, id),
  unique (weekly_menu_id, day_of_week, meal_type)
);

do $$
declare relation_name text;
begin
  foreach relation_name in array array['weekly_menus','weekly_menu_items'] loop
    execute format('alter table public.%I enable row level security',relation_name);
    execute format('alter table public.%I force row level security',relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated',relation_name);
    execute format('grant select on public.%I to authenticated',relation_name);
    execute format('create policy %I on public.%I for select to authenticated using (private.has_org_role(organization_id, array[''admin'',''nutricionista'']))',relation_name||'_select',relation_name);
    execute format('create policy %I on public.%I for insert to authenticated with check (private.has_org_role(organization_id, array[''admin'',''nutricionista'']))',relation_name||'_insert',relation_name);
    execute format('create trigger set_audit_columns before insert or update on public.%I for each row execute function private.set_audit_columns()',relation_name);
  end loop;
end;
$$;
create trigger audit_row_change after insert or update on public.weekly_menus
  for each row execute function private.audit_row_change();

grant insert (id,organization_id,name,category,hide_quantities,notes,tags) on public.weekly_menus to authenticated;
grant update (name,category,hide_quantities,notes,tags,archived_at) on public.weekly_menus to authenticated;
create policy weekly_menus_update on public.weekly_menus for update to authenticated
  using (archived_at is null and private.has_org_role(organization_id, array['admin','nutricionista']))
  with check (private.has_org_role(organization_id, array['admin','nutricionista']));

-- Las celdas se editan solo mientras el menú no está archivado.
create function private.weekly_menu_is_open(menu uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.weekly_menus where id = menu and archived_at is null);
$$;
revoke all on function private.weekly_menu_is_open(uuid) from public,anon;
grant execute on function private.weekly_menu_is_open(uuid) to authenticated;

grant insert (id,organization_id,weekly_menu_id,day_of_week,meal_type,preparation,ingredients,notes)
  on public.weekly_menu_items to authenticated;
grant update (preparation,ingredients,notes) on public.weekly_menu_items to authenticated;
grant delete on public.weekly_menu_items to authenticated;
drop policy weekly_menu_items_insert on public.weekly_menu_items;
create policy weekly_menu_items_insert on public.weekly_menu_items for insert to authenticated
  with check (private.has_org_role(organization_id, array['admin','nutricionista'])
    and private.weekly_menu_is_open(weekly_menu_id));
create policy weekly_menu_items_update on public.weekly_menu_items for update to authenticated
  using (private.has_org_role(organization_id, array['admin','nutricionista']) and private.weekly_menu_is_open(weekly_menu_id))
  with check (private.has_org_role(organization_id, array['admin','nutricionista']));
create policy weekly_menu_items_delete on public.weekly_menu_items for delete to authenticated
  using (private.has_org_role(organization_id, array['admin','nutricionista']) and private.weekly_menu_is_open(weekly_menu_id));

-- Un plan de paciente puede llevar un menú complementario.
alter table public.nutrition_plan_versions add constraint nutrition_plan_versions_weekly_menu_fk
  foreign key (weekly_menu_id) references public.weekly_menus(id);
