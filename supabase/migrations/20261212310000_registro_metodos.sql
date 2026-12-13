-- Registro de métodos de cálculo (§11). Solo un método aprobado es ejecutable.
-- Las filas aprobadas u obsoletas son inmutables: un cambio es una versión nueva.
create table public.calculation_methods (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  code text not null check (code ~ '^[a-z0-9_]{2,60}$'),
  name text not null check (length(btrim(name)) between 1 and 160),
  author text check (length(author) <= 200),
  publication text check (length(publication) <= 400),
  year int check (year between 1800 and 2100),
  version text not null check (length(btrim(version)) between 1 and 20),
  variables jsonb check (jsonb_typeof(variables) in ('object','array')),
  units jsonb check (jsonb_typeof(units) = 'object'),
  coefficients jsonb check (jsonb_typeof(coefficients) in ('object','array')),
  restrictions text check (length(restrictions) <= 2000),
  population text check (length(population) <= 500),
  precision_notes text check (length(precision_notes) <= 1000),
  status text not null default 'pendiente' check (status in ('pendiente','validacion','aprobado','obsoleto')),
  approved_on date,
  approved_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  unique (organization_id, code, version),
  unique (organization_id, id),
  -- Aprobar deja registro de quién y cuándo; los demás estados no lo exigen (un obsoleto lo conserva).
  check ((status = 'aprobado') <= (approved_on is not null and approved_by is not null))
);
create index calculation_methods_org_status_idx on public.calculation_methods(organization_id, status);

alter table public.calculation_methods enable row level security;
alter table public.calculation_methods force row level security;
revoke all on public.calculation_methods from public,anon,authenticated;
grant select on public.calculation_methods to authenticated;
grant insert (id,organization_id,code,name,author,publication,year,version,variables,units,coefficients,
  restrictions,population,precision_notes) on public.calculation_methods to authenticated;
grant update (name,author,publication,year,variables,units,coefficients,restrictions,population,precision_notes)
  on public.calculation_methods to authenticated;
create policy calculation_methods_select on public.calculation_methods for select to authenticated
  using (private.has_org_role(organization_id, array['admin','nutricionista']));
create policy calculation_methods_insert on public.calculation_methods for insert to authenticated
  with check (private.has_org_role(organization_id, array['admin']));
create policy calculation_methods_update on public.calculation_methods for update to authenticated
  using (status in ('pendiente','validacion') and private.has_org_role(organization_id, array['admin']))
  with check (private.has_org_role(organization_id, array['admin']));
create trigger set_audit_columns before insert or update on public.calculation_methods
  for each row execute function private.set_audit_columns();
create trigger enforce_state_transition before insert or update on public.calculation_methods
  for each row execute function private.enforce_state_transition();
create trigger audit_row_change after insert or update on public.calculation_methods
  for each row execute function private.audit_row_change();

create function public.cambiar_estado_metodo(p_method_id uuid, p_status text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.calculation_methods;
begin
  if p_status is null or p_status not in ('pendiente','validacion','obsoleto') then
    raise exception 'Estado destino no permitido' using errcode = '22023';
  end if;
  select * into target from public.calculation_methods
    where id = p_method_id and private.has_org_role(organization_id, array['admin']) for update;
  if not found then raise exception 'Método inaccesible' using errcode = '42501'; end if;
  if target.status = p_status then return target.id; end if;
  perform set_config('app.via_rpc','cambiar_estado_metodo',true);
  update public.calculation_methods set status = p_status where id = target.id;
  perform set_config('app.via_rpc','',true);
  return target.id;
end;
$$;

create function public.aprobar_metodo(p_method_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target public.calculation_methods;
begin
  select * into target from public.calculation_methods
    where id = p_method_id and private.has_org_role(organization_id, array['admin']) for update;
  if not found then raise exception 'Método inaccesible' using errcode = '42501'; end if;
  if target.status not in ('pendiente','validacion') then
    raise exception 'Solo se aprueba un método pendiente o en validación' using errcode = '23514';
  end if;
  perform set_config('app.via_rpc','aprobar_metodo',true);
  update public.calculation_methods set status = 'aprobado',
    approved_on = (now() at time zone 'America/Argentina/Buenos_Aires')::date, approved_by = auth.uid()
  where id = target.id;
  perform set_config('app.via_rpc','',true);
  return target.id;
end;
$$;
revoke all on function public.cambiar_estado_metodo(uuid,text), public.aprobar_metodo(uuid) from public,anon;
grant execute on function public.cambiar_estado_metodo(uuid,text), public.aprobar_metodo(uuid) to authenticated;

-- Cada resultado guarda método y versión: la referencia ahora apunta al registro.
alter table public.anthropometry_results add constraint anthropometry_results_method_fk
  foreign key (calculation_method_id) references public.calculation_methods(id);
alter table public.laboratory_analytes add constraint laboratory_analytes_method_fk
  foreign key (calculation_method_id) references public.calculation_methods(id);

-- Solo un método aprobado de la misma organización puede usarse en un resultado interno.
create function private.require_approved_method()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.calculation_method_id is not null and not exists (
    select 1 from public.calculation_methods
    where id = new.calculation_method_id and organization_id = new.organization_id and status = 'aprobado'
  ) then
    raise exception 'El método de cálculo no está aprobado' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.require_approved_method() from public,anon,authenticated;
create trigger require_approved_method before insert or update of calculation_method_id on public.anthropometry_results
  for each row execute function private.require_approved_method();
