begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

-- Red de seguridad de T9.4: una tabla nueva sin RLS, con políticas abiertas o con acceso anónimo falla acá.
select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity),
  0::bigint, 'Toda tabla de public tiene RLS activa');

select is((select count(*) from pg_policies where schemaname = 'public'
  and (coalesce(qual, '') in ('true', '(true)') or coalesce(with_check, '') in ('true', '(true)'))),
  0::bigint, 'Ninguna política de public queda abierta con true');

select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v')
  and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert')
    or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))),
  0::bigint, 'El rol anónimo no tiene acceso a ninguna tabla ni vista');

select is((select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname like 'legacy\_%'
  and (has_table_privilege('authenticated', c.oid, 'select') or has_table_privilege('anon', c.oid, 'select'))),
  0::bigint, 'Las tablas legacy_ no son legibles desde la app');

select is((select count(*) from storage.buckets where public), 0::bigint, 'Ningún bucket es público');

select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f' and has_function_privilege('anon', p.oid, 'execute')),
  0::bigint, 'El rol anónimo no puede ejecutar funciones de public');

select * from finish();
rollback;
