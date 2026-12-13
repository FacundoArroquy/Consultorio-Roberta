-- Recetas del consultorio. El recetario clínico se separa de la producción comercial.
-- No se inventa composición: los datos nutricionales exigen fuente y validación.
create function private.all_paths_under(paths text[], prefix text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(bool_and(path like prefix || '%'), true) from unnest(paths) as path;
$$;
revoke all on function private.all_paths_under(text[],text) from public,anon;
grant execute on function private.all_paths_under(text[],text) to authenticated;

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  name text not null check (length(btrim(name)) between 1 and 120),
  recipe_scope text not null default 'clinico' check (recipe_scope in ('clinico','comercial')),
  yield_quantity numeric check (yield_quantity > 0 and yield_quantity < 'Infinity'::numeric),
  yield_unit text check (length(yield_unit) <= 20),
  servings numeric check (servings > 0 and servings < 'Infinity'::numeric),
  procedure text check (length(procedure) <= 5000),
  storage_instructions text check (length(storage_instructions) <= 1000),
  allergens text[] not null default '{}' check (cardinality(allergens) <= 20),
  restrictions text[] not null default '{}' check (cardinality(restrictions) <= 20),
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 3),
  energy_kcal_per_serving numeric check (energy_kcal_per_serving >= 0 and energy_kcal_per_serving < 'Infinity'::numeric),
  protein_g_per_serving numeric check (protein_g_per_serving >= 0 and protein_g_per_serving < 'Infinity'::numeric),
  carbs_g_per_serving numeric check (carbs_g_per_serving >= 0 and carbs_g_per_serving < 'Infinity'::numeric),
  fat_g_per_serving numeric check (fat_g_per_serving >= 0 and fat_g_per_serving < 'Infinity'::numeric),
  fiber_g_per_serving numeric check (fiber_g_per_serving >= 0 and fiber_g_per_serving < 'Infinity'::numeric),
  nutrition_source text check (length(nutrition_source) <= 300),
  nutrition_validated boolean not null default false,
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  unique (organization_id, id),
  -- Con datos nutricionales hace falta fuente y validación; sin ellos no hay validación que declarar.
  check (
    (energy_kcal_per_serving is null and protein_g_per_serving is null and carbs_g_per_serving is null
      and fat_g_per_serving is null and fiber_g_per_serving is null and not nutrition_validated)
    or (length(btrim(coalesce(nutrition_source,''))) > 0 and nutrition_validated
      and num_nonnulls(energy_kcal_per_serving, protein_g_per_serving, carbs_g_per_serving,
        fat_g_per_serving, fiber_g_per_serving) > 0)
  ),
  check (private.all_paths_under(photo_paths, organization_id::text || '/recipes/'))
);
create index recipes_org_scope_idx on public.recipes(organization_id, recipe_scope);
create index recipes_tags_idx on public.recipes using gin (tags);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  recipe_id uuid not null,
  position int not null check (position >= 1),
  ingredient_name text not null check (length(btrim(ingredient_name)) between 1 and 120),
  quantity numeric check (quantity >= 0 and quantity < 'Infinity'::numeric),
  unit text check (unit in ('g','ml','unidad','cda','cdta','taza')),
  notes text check (length(notes) <= 300),
  foreign key (organization_id, recipe_id) references public.recipes(organization_id, id),
  unique (recipe_id, position),
  check (quantity is null or unit is not null)
);

do $$
declare relation_name text;
begin
  foreach relation_name in array array['recipes','recipe_ingredients'] loop
    execute format('alter table public.%I enable row level security',relation_name);
    execute format('alter table public.%I force row level security',relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated',relation_name);
    execute format('grant select on public.%I to authenticated',relation_name);
    execute format('create policy %I on public.%I for select to authenticated using (private.has_org_role(organization_id, array[''admin'',''nutricionista'']))',relation_name||'_select',relation_name);
  end loop;
end;
$$;
create policy recipes_insert on public.recipes for insert to authenticated
  with check (archived_at is null and private.has_org_role(organization_id, array['admin','nutricionista']));
create policy recipes_update on public.recipes for update to authenticated
  using (archived_at is null and private.has_org_role(organization_id, array['admin','nutricionista']))
  with check (private.has_org_role(organization_id, array['admin','nutricionista']));
create trigger set_audit_columns before insert or update on public.recipes
  for each row execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.recipes
  for each row execute function private.audit_row_change();

grant insert (id,organization_id,name,recipe_scope,yield_quantity,yield_unit,servings,procedure,
  storage_instructions,allergens,restrictions,photo_paths,energy_kcal_per_serving,protein_g_per_serving,
  carbs_g_per_serving,fat_g_per_serving,fiber_g_per_serving,nutrition_source,nutrition_validated,tags)
  on public.recipes to authenticated;
grant update (name,recipe_scope,yield_quantity,yield_unit,servings,procedure,storage_instructions,allergens,
  restrictions,photo_paths,energy_kcal_per_serving,protein_g_per_serving,carbs_g_per_serving,fat_g_per_serving,
  fiber_g_per_serving,nutrition_source,nutrition_validated,tags,archived_at)
  on public.recipes to authenticated;

-- Los ingredientes se reemplazan de una sola vez junto con la receta (sin escritura directa).
create function public.guardar_ingredientes_receta(p_recipe_id uuid, p_items jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  target public.recipes;
  total int;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 60 then
    raise exception 'Lista de ingredientes inválida' using errcode = '22023';
  end if;
  select * into target from public.recipes
    where id = p_recipe_id and archived_at is null
      and private.has_org_role(organization_id, array['admin','nutricionista']) for update;
  if not found then raise exception 'Receta inaccesible' using errcode = '42501'; end if;
  delete from public.recipe_ingredients where recipe_id = target.id;
  insert into public.recipe_ingredients (organization_id,recipe_id,position,ingredient_name,quantity,unit,notes)
  select target.organization_id, target.id, item.ordinality::int, item.value->>'name',
    nullif(item.value->>'quantity','')::numeric, nullif(item.value->>'unit',''), nullif(item.value->>'notes','')
  from jsonb_array_elements(p_items) with ordinality as item(value, ordinality);
  get diagnostics total = row_count;
  return total;
end;
$$;
revoke all on function public.guardar_ingredientes_receta(uuid,jsonb) from public,anon;
grant execute on function public.guardar_ingredientes_receta(uuid,jsonb) to authenticated;
