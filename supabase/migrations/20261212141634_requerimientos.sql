alter table public.consultations
  add column energy_kcal_day numeric check (energy_kcal_day > 0 and energy_kcal_day < 'Infinity'::numeric),
  add column protein_g_day numeric check (protein_g_day >= 0 and protein_g_day < 'Infinity'::numeric),
  add column carbs_g_day numeric check (carbs_g_day >= 0 and carbs_g_day < 'Infinity'::numeric),
  add column fat_g_day numeric check (fat_g_day >= 0 and fat_g_day < 'Infinity'::numeric),
  add column fiber_g_day numeric check (fiber_g_day >= 0 and fiber_g_day < 'Infinity'::numeric),
  add column hydration text,
  add column requirements_notes text,
  add column reference_weight_kg numeric check (reference_weight_kg > 0 and reference_weight_kg < 'Infinity'::numeric),
  add column protein_g_per_kg numeric,
  add column carbs_g_per_kg numeric,
  add column fat_g_per_kg numeric,
  add column protein_pct_energy numeric,
  add column carbs_pct_energy numeric,
  add column fat_pct_energy numeric;

create function private.set_requirement_calculations()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.protein_g_per_kg := new.protein_g_day / nullif(new.reference_weight_kg,0);
  new.carbs_g_per_kg := new.carbs_g_day / nullif(new.reference_weight_kg,0);
  new.fat_g_per_kg := new.fat_g_day / nullif(new.reference_weight_kg,0);
  new.protein_pct_energy := new.protein_g_day * 400 / nullif(new.energy_kcal_day,0);
  new.carbs_pct_energy := new.carbs_g_day * 400 / nullif(new.energy_kcal_day,0);
  new.fat_pct_energy := new.fat_g_day * 900 / nullif(new.energy_kcal_day,0);
  return new;
end;
$$;
revoke execute on function private.set_requirement_calculations() from public,anon,authenticated;
create trigger set_requirement_calculations before insert or update of
  protein_g_day,carbs_g_day,fat_g_day,reference_weight_kg,energy_kcal_day on public.consultations
  for each row execute function private.set_requirement_calculations();

grant update (energy_kcal_day,protein_g_day,carbs_g_day,fat_g_day,fiber_g_day,hydration,
  requirements_notes,reference_weight_kg) on public.consultations to authenticated;
