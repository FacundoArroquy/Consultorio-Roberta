-- Datos descartables del entorno local.
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data)
values (
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'authenticated',
  'authenticated',
  'profesional@example.test',
  now(),
  '{"full_name": "Profesional de prueba"}'
)
on conflict (id) do nothing;

insert into public.profiles (id, full_name, created_by)
values (
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'Profesional de prueba',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'
)
on conflict (id) do nothing;

insert into public.organizations (id, name, created_by)
values (
  '212a2983-fe35-47ff-8cdc-bb7b69200328',
  'Consultorio de prueba',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'
)
on conflict (id) do nothing;

insert into public.organization_members (organization_id, user_id, role, created_by)
values (
  '212a2983-fe35-47ff-8cdc-bb7b69200328',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b',
  'admin',
  'b6d789f5-8684-4e9c-971f-fce3f4a11a1b'
)
on conflict (organization_id, user_id) do nothing;

insert into public.legacy_patients (id, name)
values
  ('sintetico-01', 'Paciente de prueba 01'),
  ('sintetico-02', 'Paciente de prueba 02'),
  ('sintetico-03', 'Paciente de prueba 03')
on conflict (id) do nothing;
