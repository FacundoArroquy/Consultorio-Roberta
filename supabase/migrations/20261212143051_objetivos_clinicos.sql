create table public.clinical_goals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  patient_id uuid not null,
  consultation_id uuid,
  indicator text not null check (length(btrim(indicator))>0),
  goal_kind text not null check (goal_kind in ('cuantitativo','cualitativo')),
  unit text,
  target_value numeric,
  target_min numeric,
  target_max numeric,
  qualitative_target text,
  defined_on date not null,
  target_on date check (target_on>=defined_on),
  priority text,
  context text,
  status text not null default 'activo' check (status in ('activo','cumplido','no_cumplido','reemplazado')),
  observations text,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz,
  updated_by uuid references public.profiles(id),
  archived_at timestamptz,
  foreign key (organization_id,patient_id) references public.patients(organization_id,id),
  foreign key (patient_id,consultation_id) references public.consultations(patient_id,id),
  check ((goal_kind='cuantitativo' and nullif(btrim(unit),'') is not null and qualitative_target is null
    and ((target_value is not null and target_min is null and target_max is null)
      or (target_value is null and target_min is not null and target_max is not null and target_min<=target_max)))
    or (goal_kind='cualitativo' and nullif(btrim(qualitative_target),'') is not null
      and unit is null and target_value is null and target_min is null and target_max is null)),
  check (goal_kind <> 'cuantitativo' or case indicator
    when 'peso' then unit='kg'
    when 'cintura' then unit='cm'
    when 'imc' then unit='kg/m²'
    when 'grasa_omron_pct' then unit='%'
    when 'musculo_omron_pct' then unit='%'
    when 'masa_grasa_omron' then unit='kg'
    when 'masa_libre_omron' then unit='kg'
    else true end),
  check (target_value between 0 and 'Infinity'::numeric and target_value < 'Infinity'::numeric),
  check (target_min between 0 and 'Infinity'::numeric and target_min < 'Infinity'::numeric),
  check (target_max between 0 and 'Infinity'::numeric and target_max < 'Infinity'::numeric)
);
create index clinical_goals_patient_idx on public.clinical_goals(patient_id,defined_on desc);
alter table public.clinical_goals enable row level security;
alter table public.clinical_goals force row level security;
revoke all on public.clinical_goals from public,anon,authenticated;
grant select on public.clinical_goals to authenticated;
grant insert (organization_id,patient_id,consultation_id,indicator,goal_kind,unit,target_value,target_min,
 target_max,qualitative_target,defined_on,target_on,priority,context,status,observations)
 on public.clinical_goals to authenticated;
grant update (consultation_id,indicator,goal_kind,unit,target_value,target_min,target_max,qualitative_target,
 defined_on,target_on,priority,context,status,observations,archived_at) on public.clinical_goals to authenticated;
create policy clinical_select on public.clinical_goals for select to authenticated
 using (private.can_access_patient(patient_id));
create policy clinical_insert on public.clinical_goals for insert to authenticated
 with check (private.can_access_patient(patient_id));
create policy clinical_update on public.clinical_goals for update to authenticated
 using (private.can_access_patient(patient_id)) with check (private.can_access_patient(patient_id));
create trigger set_audit_columns before insert or update on public.clinical_goals
 for each row execute function private.set_audit_columns();
create trigger audit_row_change after insert or update on public.clinical_goals
 for each row execute function private.audit_row_change();

create view public.v_goal_progress with (security_invoker=true) as
select g.id,g.organization_id,g.patient_id,
 (array_agg(s.value order by s.measured_on,s.created_at,s.id) filter (where s.value is not null))[1] as initial_value,
 (array_agg(s.value order by s.measured_on desc,s.created_at desc,s.id desc) filter (where s.value is not null))[1] as latest_value,
 max(s.measured_on) filter (where s.value is not null) as latest_on,
 case when g.target_value is not null then
   (array_agg(s.value order by s.measured_on desc,s.created_at desc,s.id desc) filter (where s.value is not null))[1] - g.target_value
 end as distance
from public.clinical_goals g
left join lateral (
  with readings as (
    select b.id,b.measured_on,b.created_at,v.value,null::text as model from public.body_measurements b
    cross join lateral (values ('peso','kg',b.weight_kg),('cintura','cm',b.waist_cm),('imc','kg/m²',b.bmi))
      v(indicator,unit,value)
    where b.patient_id=g.patient_id and b.archived_at is null and v.indicator=g.indicator and v.unit=g.unit
    union all
    select o.id,o.measured_on,o.created_at,v.value,o.device_model from public.bioimpedance_assessments o
    cross join lateral (values ('grasa_omron_pct','%',o.body_fat_pct),('musculo_omron_pct','%',o.skeletal_muscle_pct),
      ('masa_grasa_omron','kg',o.fat_mass_kg),('masa_libre_omron','kg',o.fat_free_mass_kg))
      v(indicator,unit,value)
    where o.patient_id=g.patient_id and o.archived_at is null and v.indicator=g.indicator and v.unit=g.unit
  ), latest_model as (
    select model from readings where value is not null order by measured_on desc,created_at desc,id desc limit 1
  )
  select r.id,r.measured_on,r.created_at,r.value from readings r join latest_model m on r.model is not distinct from m.model
) s on g.goal_kind='cuantitativo'
where g.archived_at is null
group by g.id;
revoke all on public.v_goal_progress from public,anon,authenticated;
grant select on public.v_goal_progress to authenticated;
