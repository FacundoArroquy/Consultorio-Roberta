-- La organización nunca puede quedarse sin una administradora activa.
create function private.keep_one_admin()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.role = 'admin' and old.archived_at is null
     and (new.role <> 'admin' or new.archived_at is not null)
     and not exists (
       select 1 from public.organization_members as other
       where other.organization_id = old.organization_id and other.id <> old.id
         and other.role = 'admin' and other.archived_at is null
     ) then
    raise exception 'La organización necesita al menos una administradora activa' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.keep_one_admin() from public,anon,authenticated;
create trigger keep_one_admin before update on public.organization_members
  for each row execute function private.keep_one_admin();
