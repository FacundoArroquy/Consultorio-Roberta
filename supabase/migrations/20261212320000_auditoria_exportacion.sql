-- T9.3: vista restringida de auditoría (sin valores clínicos) y exportación auditada de la historia clínica.

-- La vista no incluye old_values / new_values: esos campos tienen datos clínicos y siguen
-- disponibles solo para admin sobre la tabla. security_invoker aplica la RLS de audit_logs (solo admin).
create view public.audit_log_summary with (security_invoker = true) as
select id, organization_id, patient_id, actor_id, occurred_at, action, table_name, record_id,
  changed_columns, reason
from public.audit_logs;
revoke all on public.audit_log_summary from public, anon;
grant select on public.audit_log_summary to authenticated;

create function public.exportar_historia_clinica(p_patient_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  patient public.patients;
  result jsonb;
  rows_json jsonb;
  source_table text;
begin
  select * into patient from public.patients where id = p_patient_id;
  if not found
     or not private.has_org_role(patient.organization_id, array['admin', 'nutricionista'])
     or not private.can_access_patient(p_patient_id) then
    raise exception 'Paciente inaccesible' using errcode = '42501';
  end if;

  result := jsonb_build_object(
    'format', 'historia-clinica', 'version', 1, 'exported_at', now(), 'patient', to_jsonb(patient));
  -- Todas las tablas base con patient_id (salvo la auditoría): una tabla nueva queda incluida sola.
  for source_table in
    select c.table_name from information_schema.columns c
    join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'patient_id'
      and c.data_type = 'uuid' and t.table_type = 'BASE TABLE'
      and c.table_name <> 'audit_logs' and c.table_name not like 'legacy\_%'
    order by c.table_name
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x where x.patient_id = $1', source_table)
      into rows_json using p_patient_id;
    result := result || jsonb_build_object(source_table, rows_json);
  end loop;

  insert into public.audit_logs (organization_id, patient_id, actor_id, action, table_name, record_id, reason)
  values (patient.organization_id, p_patient_id, (select auth.uid()), 'export', 'patients', p_patient_id,
    'Exportación de historia clínica');
  return result;
end $$;
revoke execute on function public.exportar_historia_clinica(uuid) from public, anon;
grant execute on function public.exportar_historia_clinica(uuid) to authenticated;
